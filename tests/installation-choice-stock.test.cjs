const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, database, identity, noop } = require("./helpers.cjs");
const h = harness({}, { "@/lib/supabase": { supabase: {} } });
const products = h.load("src/lib/alinflow/products.ts");
const appointments = h.load("src/lib/alinflow/appointments.ts");
const schedule = h.load("src/lib/alinflow/schedule.ts");
const { summarizeReservedClimateSales } = h.load("src/lib/alinflow/warehouse-value.ts");
const catalog = [
  { id: "ac-a", name: "Synthetic A", price: 250000, installPrice: 60000 },
  { id: "ac-b", name: "Synthetic B", price: 330000, installPrice: 70000 },
  { id: "ac-c", name: "Synthetic C", price: 440000, installPrice: 80000 },
];
products.setActiveProducts(catalog);
const lines = catalog.map(({ id }, i) => ({ productId: id, quantity: i === 1 ? 2 : 1 }));
const selected = { id: "client-A", name: "Synthetic", address: "Test", city: "Test", phone: "", notes: "",
  quoteItems: lines, quotePricingMode: "alternatives", activeQuoteId: "source", appointmentType: "installation", status: "Ajánlat elküldve" };
const plain = value => JSON.parse(JSON.stringify(value));
function flow(source = selected, { denySource = false, missingRpc = false, newContact = false } = {}) {
  const ops = [], messages = [];
  let saved;
  const db = database(op => {
    ops.push(op);
    if (op.table === "customers" && op.method === "select") return { data: newContact ? null : { id: "client-A", address: "Test", city: "Test" } };
    if (op.table === "quotes") return { data: { appointment_id: null, notes: "quote_pricing_mode:alternatives" } };
    if (op.table === "appointments") return { data: { id: "appointment", quote_id: "source", appointment_type: "installation", status: "Időpont foglalva" } };
    return { data: null, error: null };
  });
  db.rpc = async (name, args) => {
    ops.push({ name, args });
    assert.equal(name, "save_scheduled_work");
    if (missingRpc) return { error:{code:"PGRST202",message:"missing RPC"} };
    if (args.p_original_items && denySource) return { error: Error("synthetic original save error") };
    return { data: { appointment_id: "appointment", quote_id: "chosen" } };
  };
  const ctx = { ...products, ...appointments, ...schedule,
    user: { id: "user" }, authUserIdRef: { current: "user" }, authLoadGenerationRef: { current: 1 },
    currentWorkspaceId: () => "workspace", workspaceQuery: identity, withWorkspace: identity, normalizeStatus: identity,
    customerLocationFromData: h.load("src/lib/alinflow/customers.ts").customerLocationFromData, isMissingPostalCodeColumnError: () => false,
    selected: source, quoteItems: source.quoteItems, allWorkCustomers: [], supabase: db, scheduleTime: "08:00", scheduleDate: "2026-12-19",
    normalizedScheduleAppointmentType: "installation", EMPTY_QUOTE_ITEMS: [], pendingActionsRef: { current: new Set() },
    beginAction: () => true, endAction: noop, setMessage: message => messages.push(message),
    setSelected: value => { saved = value; }, setQuoteItems: noop, promoteCustomerWork: noop,
    notifyGoogleCalendarAppointmentsChanged: (workspace, id) => { ops.push({ appointment: id }); },
    logDocument: noop, appointmentBookedDocumentType: () => "installation_booked", maintenanceReturnRef: { current: null },
    sendAppointmentNotice: false, clearCustomerDraft: noop, readCustomerDraft: noop, setDraftNotice: noop, replaceView: noop,
  };
  return { ...h.functions(["saveSchedule", "persistCustomerToDb", "ensureAppointmentDurationAvailable", "saveAppointmentWithJobMirror"], ctx),
    ops, messages, saved: () => saved };
}
test("a choice is mandatory before any writes, even for an invalid index or an extra line", async () => {
  for (const index of [undefined, -1, 23, 3]) {
    const f = flow({ ...selected, quoteItems: [...lines, { itemType: "extra", customName: "Extra", quantity: 1, customPrice: 12000 }] });
    await f.saveSchedule(index);
    assert.deepEqual(f.ops, []);
    assert.match(f.messages[0], /elfogadott/);
  }
});
test("the work uses a separate quote and only its accepted quantity, installation share and price, preserving the original variants", async () => {
  const before = JSON.stringify(selected);
  const f = flow();
  await f.saveSchedule(1);
  const writes = f.ops.filter(op => op.name === "save_scheduled_work");
  assert.equal(writes.length, 1, f.messages.join(" "));
  assert.equal(writes[0].args.p_quote_id, "source");
  assert.equal(writes[0].args.p_accept_alternative, true);
  assert.equal(writes[0].args.p_original_items, null);
  assert.equal(writes[0].args.p_items.length, 1);
  assert.equal(writes[0].args.p_items[0].total_price, 660000);
  assert.equal(writes[0].args.p_items[0].description, "ac-b|install_price=70000");
  assert.equal(f.ops.at(-1).appointment, "appointment");
  assert.equal(f.saved().activeQuoteId, "chosen");
  assert.equal(f.saved().quotePricingMode, "bundle");
  assert.equal(JSON.stringify(selected), before);
  const changed = catalog.map(product => ({ ...product, price: product.price + 100000 }));
  assert.equal(summarizeReservedClimateSales([f.saved()], changed).total, 660000);
  const reservations = h.functions(["reservedForProduct", "materialReserved", "shouldExcludeReservedWork"], {
    ...products, ...appointments, allWorkCustomers: [f.saved(), { ...selected, date: "2026-12-10" }],
    materialAmountForWork: (name, lines) => products.qty(lines), workScopeKey: work => work.id, selected: { id: "other" },
  });
  assert.deepEqual(catalog.map(p => reservations.reservedForProduct(p.id)), [0, 2, 0]);
  assert.equal(reservations.materialReserved("Synthetic"), 2);
});
test("an unsaved alternative document is retained first and a failure never books a partial order", async () => {
  for (const denySource of [true, false]) {
    const f = flow({ ...selected, activeQuoteId: undefined }, { denySource });
    await f.saveSchedule(0);
    const writes = f.ops.filter(op => op.name === "save_scheduled_work");
    assert.equal(writes[0].args.p_original_items.length, 3);
    assert.equal(writes[0].args.p_items.length, 1);
    assert.equal(writes[0].args.p_appointment_id, null);
    assert.equal(writes[0].args.p_quote_id, null);
    assert.equal(writes.length, 1);
    assert.equal(Boolean(f.saved()), !denySource);
    assert.equal(f.ops.some(op => op.appointment), !denySource);
  }
});
test("missing scheduling SQL stops safely without a legacy replacement call or redirect", async () => {
  const snapshot = JSON.stringify(selected);
  const f = flow(selected,{missingRpc:true});
  await f.saveSchedule(0);
  assert.equal(f.saved(),undefined);
  assert.deepEqual(f.ops.filter(op=>op.name).map(op=>op.name),["save_scheduled_work"]);
  assert.ok(f.ops.every(op=>op.table!=="customers" || op.method==="select"));
  assert.match(f.messages.at(-1),/meglévő ügyfél adatain nem változtattam.*nincs telepítve.*űrlap megmaradt/);
  assert.equal(JSON.stringify(selected),snapshot);
});
test("booking inserts only a new contact as an unbooked lead and never upserts an existing profile", async () => {
  for (const newContact of [true,false]) {
    const f = flow({...selected,activeQuoteId:undefined},{newContact, missingRpc:true});
    await f.saveSchedule(0);
    const writes = f.ops.filter(op=>op.table==="customers" && op.method!=="select");
    assert.equal(writes.length,newContact?1:0);
    if (newContact) {
      assert.equal(writes[0].method,"insert");
      assert.equal(writes[0].value.status,"Visszahívandó");
      assert.match(f.messages.at(-1),/új ügyfél mentve/);
    }
    assert.equal(f.saved(),undefined);
  }
});
test("an unresolved historic job cannot deduct stock, and no completion can start on a failed inventory read", async () => {
  for (const phase of ["ready", "stale", "loading"]) {
    const work = phase === "ready" ? selected : { ...selected, quotePricingMode: "bundle" };
    const f = h.functions(["stockErrorMessage", "completeInstallation"], { selected: work, quoteItems: lines, inventoryRead: { phase } });
    assert.match(f.stockErrorMessage(), /készletadat|elfogadott/i);
    await assert.rejects(() => f.completeInstallation("Lezárva"), /készletadat|elfogadott/i);
  }
});
test("missing legacy prices remain estimates over an unrelated save and reload, zero is a confirmed price", () => {
  const old = products.quoteItemFromRow({ product_name: "Synthetic A", description: "ac-a", quantity: 2, unit_price: null });
  const reloaded = products.quoteItemFromRow(products.quoteItemToRow(products.cleanQuoteItems([old])[0], "legacy"));
  const work = { ...selected, date: "2026-12-10", quotePricingMode: "bundle", quoteItems: [reloaded] };
  assert.deepEqual(plain(summarizeReservedClimateSales([work], catalog)), { total: 0, estimatedTotal: 500000, estimatedWorkCount: 1, incompleteWorkCount: 0 });
  const zero = products.quoteItemFromRow({ product_name: "Synthetic A", description: "ac-a", quantity: 1, unit_price: 0 });
  assert.deepEqual(plain(summarizeReservedClimateSales([{ ...work, quoteItems: [zero] }], catalog)), { total: 0, incompleteWorkCount: 0 });
});
function inventoryFixture(read) {
  const state = { workspace: "workspace-a", read: { phase: "ready", lastSuccessAt: "2026-12-01" }, stock: 4, material: 10 };
  const request = { current: 0 };
  const { loadInventoryFromDb } = h.functions(["loadInventoryFromDb"], {
    currentWorkspaceId: () => state.workspace, inventoryRequest: request, readWorkspaceRows: read, console: { warn: noop },
    climateInventoryFromRows: rows => rows[0]?.stock || 0, materialInventoryFromRows: rows => rows[0]?.stock || 0,
    setInventoryRead: value => { state.read = typeof value === "function" ? value(state.read) : value; },
    setInventory: value => { state.stock = value; }, setMaterialInventory: value => { state.material = value; },
  });
  return { state, request, refresh: () => loadInventoryFromDb(catalog) };
}
test("a partial or failed fetch preserves both quantities and timestamp, then a confirmed zero replaces them", async () => {
  let failing = true;
  const f = inventoryFixture(async table => failing && table === "material_inventory" ? { error: Error("test") } : { data: [] });
  await f.refresh();
  assert.equal(f.state.stock, 4);
  assert.equal(f.state.material, 10);
  assert.equal(f.state.read.phase, "stale");
  assert.equal(f.state.read.lastSuccessAt, "2026-12-01");
  failing = false;
  await f.refresh();
  assert.equal(f.state.read.phase, "ready");
  assert.equal(f.state.stock, 0);
  assert.equal(f.state.material, 0);
});
test("an earlier request cannot inject data after a workspace switch or a newer refresh", async () => {
  let finish;
  const hold = new Promise(resolve => { finish = resolve; });
  let calls = 0;
  const f = inventoryFixture(async () => ++calls <= 2 ? hold : { data: [{ stock: 8 }] });
  const old = f.refresh();
  await f.refresh();
  finish({ data: [{ stock: 99 }] });
  await old;
  assert.equal(f.state.stock, 8);
  assert.equal(f.state.material, 8);
  const other = inventoryFixture(async () => ({ data: [{ stock: 99 }] }));
  const pending = other.refresh();
  other.state.workspace = "workspace-b";
  await pending;
  assert.equal(other.state.stock, 4);
  assert.equal(other.state.material, 10);
});
