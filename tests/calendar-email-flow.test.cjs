const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, noop } = require("./helpers.cjs");

const workspaceId = "10000000-1111-4000-8000-000000000001";
const customerId = "20000000-1111-4000-8000-000000000001";
const appointmentId = "30000000-1111-4000-8000-000000000001";
const quoteId = "40000000-1111-4000-8000-000000000001";
const oldAppointmentId = "30000000-1111-4000-8000-000000000002";
const plain = value => JSON.parse(JSON.stringify(value));
const deferred = () => {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
};

function fixture(options = {}) {
  const h = harness();
  const products = h.load("src/lib/alinflow/products.ts");
  const appointments = h.load("src/lib/alinflow/appointments.ts");
  const documents = h.load("src/lib/alinflow/documents.ts");
  const delivery = h.load("src/lib/alinflow/calendar-email-delivery.ts");
  products.setActiveProducts([{ id: "synthetic-ac", name: "Synthetic AC", price: 320000, installPrice: 80000 }]);
  const settings = h.load("src/lib/alinflow/workspace-settings.ts").defaultWorkspaceSettings(null);
  const existing = options.existing;
  const draft = {
    date: "2026-11-10", time: "10:30", appointmentType: "installation",
    customerMode: existing ? "existing" : "new", name: "Synthetic calendar customer", phone: "",
    email: "calendar@example.invalid", city: "Synthetic city", postalCode: "0000", address: "Synthetic street",
    notes: "Synthetic appointment note", quoteItems: [{productId: "synthetic-ac", quantity: 2, customPrice: 310000}],
    sendQuoteEmail: true, sendAppointmentEmail: true,
    maintenanceInstallationIds: existing ? [oldAppointmentId] : [], ...options.draft,
  };
  const unrelated = {
    id: "20000000-1111-4000-8000-000000000009", activeAppointmentId: oldAppointmentId,
    name: "Unrelated selected customer", email: "unrelated@example.invalid", status: "Ajánlat elküldve",
    quoteItems: [{ customName: "Unrelated AC", quantity: 1, customPrice: 999999 }],
  };
  const state = {
    workspaceId, persist: [], requests: [], logs: [], warnings: [], messages: [],
    selected: [], promoted: [], dialogs: [], saving: [], prompts: [], links: [], tones: [], appointmentBusy: [], pending: [],
  };
  const savingRef = { current: false };
  const deliveryRef = { current: null };
  const pendingActionsRef = { current: new Set() };
  const appointmentReceiptsRef = { current: new Map() };
  const context = {
    ...products, ...appointments, ...documents, ...delivery,
    ...h.load("src/lib/alinflow/maintenance-selection.ts"),
    ...h.load("src/lib/alinflow/maintenance-devices.ts"),
    appointmentAliasesRef: { current: { workspaceId, ids: options.aliases || new Map() } },
    quickAppointment: draft, quickAppointmentSavingRef: savingRef, quickAppointmentDeliveryRef: deliveryRef,
    pendingActionsRef, appointmentReceiptsRef,
    selected: unrelated, quoteItems: unrelated.quoteItems, quoteIssuedAt: "", workspaceSettings: settings,
    allWorkCustomers: [], EMPTY_QUOTE_ITEMS: [], currentWorkspaceId: () => state.workspaceId,
    quickAppointmentSelectedCustomer: () => existing,
    customerInstallationWorks: () => options.installations || (existing ? [existing] : []),
    appointmentTimeAvailable: () => true,
    persistCustomerToDb: async customer => {
      state.persist.push(plain(customer));
      return options.persist ? options.persist(customer) : { appointmentId, quoteId };
    },
    logDocument: async (...args) => {
      state.logs.push(args);
      if (options.log) await options.log(...args);
    },
    authenticatedFetch: async (url, init, expectedWorkspaceId) => {
      const request = { url, body: JSON.parse(init.body), expectedWorkspaceId };
      state.requests.push(request);
      return options.send ? options.send(request, state) : Response.json({ ok: true, id: "synthetic-only" });
    },
    saveMaintenanceAppointmentLinks: async (customer, ids) => {
      state.links.push({ customer, ids });
      if (options.link) await options.link(customer, ids);
      if (options.linkError) throw Error(options.linkError);
    },
    setQuickAppointment: value => state.dialogs.push(value),
    setQuickAppointmentSaving: value => state.saving.push(value),
    setQuickAppointmentSaveWarning: value => state.warnings.push(value),
    setQuickAppointmentEmailPrompt: value => state.prompts.push(value),
    setMessage: (value, tone) => { state.messages.push(value); state.tones.push(tone); },
    setPendingActions: value => state.pending.push(value),
    setSelected: value => state.selected.push(value),
    promoteCustomerWork: value => state.promoted.push(value),
    setQuoteItems: noop, setScheduleDate: noop, setScheduleTime: noop, setScheduleAppointmentType: noop,
    loadCustomerDetailData: async () => {}, setAppointmentEmailBusy: value => state.appointmentBusy.push(value),
  };
  const f = h.functions([
    "saveQuickAppointment", "quickAppointmentQuoteItems", "sendQuickAppointmentEmail",
    "skipQuickAppointmentEmail", "quotePayload", "brandedAppointmentDocumentTitle", "sendAppointmentEmailFor",
    "beginAction", "endAction",
    "currentAppointmentAliases", "canonicalMaintenanceIds", "maintenanceSelectionIsAvailable", "maintenanceInstallationSummariesForIds",
  ], context);
  return { ...f, h, products, appointments, documents, delivery, state, draft, unrelated, settings, savingRef, deliveryRef,
    pendingActionsRef, appointmentReceiptsRef };
}

function existingCustomer(overrides = {}) {
  return {
    id: customerId, activeAppointmentId: oldAppointmentId, activeQuoteId: "old-quote", activeWorkReportId: "old-report",
    name: "Synthetic existing customer", email: "existing@example.invalid", city: "Synthetic city",
    phone: "", address: "Synthetic address", source: "Test", status: "Lezárva", need: "",
    date: "2025-01-01", time: "08:00", appointmentType: "installation", stockDeducted: true,
    quoteItems: [{ customName: "Previously installed AC", quantity: 1, customPrice: 250000 }], ...overrides,
  };
}

test("calendar maintenance aliases save a single real installation and a single climate", async () => {
  const f = fixture({ existing: existingCustomer(), aliases: new Map([["synthetic-mirror-job", oldAppointmentId]]),
    draft: { appointmentType: "maintenance", maintenanceInstallationIds: [oldAppointmentId, "synthetic-mirror-job"],
      sendQuoteEmail: false, sendAppointmentEmail: false } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.deepEqual(f.state.persist[0].maintenanceInstallationIds, [oldAppointmentId]);
  assert.equal(f.state.persist[0].maintenanceInstallations.length, 1);
  assert.equal(f.state.persist[0].quoteItems.reduce((sum, item) => sum + item.quantity, 0), 1);
  assert.equal(f.state.links.length, 1);
  assert.equal(f.state.requests.length, 0);
});

test("calendar maintenance saves one selected device out of four and preserves other installations", async () => {
  const source = existingCustomer({ quoteItems: [{ customName: "Previously installed AC", quantity: 4, customPrice: 250000 }] });
  const second = existingCustomer({ activeAppointmentId: "second-installation", quoteItems: [{ customName: "Other AC", quantity: 2 }] });
  const before = plain([source, second]);
  const selectedDevices = [{ productName: "Previously installed AC", unitNumber: 3 }];
  const f = fixture({ existing: source, installations: [source, second], draft: { appointmentType: "maintenance",
    maintenanceInstallationIds: [oldAppointmentId], maintenanceDeviceSelections: { [oldAppointmentId]: selectedDevices },
    sendQuoteEmail: false, sendAppointmentEmail: false } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1, f.state.messages.join("; "));
  const saved = f.state.persist[0];
  assert.equal(saved.quoteItems.reduce((sum, item) => sum + item.quantity, 0), 1);
  assert.deepEqual(saved.maintenanceInstallationIds, [oldAppointmentId]);
  assert.deepEqual(saved.maintenanceInstallations[0].selectedDevices, selectedDevices);
  assert.equal(saved.maintenanceInstallations[0].quoteItems[0].quantity, 1);
  assert.deepEqual(plain(f.state.links[0].customer.maintenanceDeviceSelections), { [oldAppointmentId]: selectedDevices });
  assert.equal(f.state.requests.length, 0);
  assert.deepEqual([source, second], before);
});

for (const selectedDevices of [[], [{ productName: "Previously installed AC", unitNumber: 5 }]]) test(`calendar rejects cleared or stale device selection ${JSON.stringify(selectedDevices)}`, async () => {
  const source = existingCustomer({ quoteItems: [{ customName: "Previously installed AC", quantity: 4, customPrice: 250000 }] });
  const f = fixture({ existing: source, draft: { appointmentType: "maintenance", maintenanceInstallationIds: [oldAppointmentId],
    maintenanceDeviceSelections: { [oldAppointmentId]: selectedDevices }, sendQuoteEmail: false, sendAppointmentEmail: false } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 0);
  assert.equal(f.state.links.length, 0);
  assert.equal(f.state.requests.length, 0);
  assert.equal(f.state.messages.length, 1);
});

for (const ids of [["unknown-installation"], []]) {
  test(`calendar rejects invalid maintenance selection ${JSON.stringify(ids)} before saving`, async () => {
    const f = fixture({ existing: existingCustomer(), draft: { appointmentType: "maintenance", maintenanceInstallationIds: ids } });
    await f.saveQuickAppointment();
    assert.equal(f.state.persist.length, 0);
    assert.equal(f.state.links.length, 0);
    assert.equal(f.state.requests.length, 0);
    assert.equal(f.state.messages.length, 1);
  });
}

test("calendar link failure closes creation but retains the saved work for correction", async () => {
  const f = fixture({ existing: existingCustomer(), linkError: "Synthetic link failure",
    draft: { appointmentType: "maintenance", sendQuoteEmail: false, sendAppointmentEmail: false } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.selected.at(-1).activeAppointmentId, appointmentId);
  assert.equal(f.state.promoted.length, 0, "failed links cannot mark a telepítés scheduled on the map");
  assert.deepEqual(f.state.dialogs, [null]);
  assert.match(f.state.messages.at(-1), /időpont mentve.*kapcsolódó telepítések mentése.*nem sikerült/i);
  assert.equal(f.state.requests.length, 0);
  assert.equal(f.savingRef.current, false);
});

test("new quick maintenance clears an inherited cancellation and reaches the map only after saved links", async () => {
  const gate = deferred(), started = deferred();
  const existing = existingCustomer({ appointmentCancelledAt: "2026-11-01T08:00:00Z" });
  const before = plain(existing);
  const f = fixture({ existing, link: () => { started.resolve(); return gate.promise; },
    draft: { appointmentType: "maintenance", sendQuoteEmail: false, sendAppointmentEmail: false } });
  const saving = f.saveQuickAppointment();
  await started.promise;
  assert.equal(f.state.links.length, 1);
  assert.equal(f.state.selected.at(-1).activeAppointmentId, appointmentId);
  assert.equal(f.state.selected.at(-1).appointmentCancelledAt, undefined);
  assert.equal(f.state.persist[0].appointmentCancelledAt, undefined);
  assert.equal(f.state.promoted.length, 0);
  assert.deepEqual(f.state.dialogs, [null]);
  gate.resolve();
  await saving;
  assert.equal(f.state.promoted.length, 1);
  assert.equal(f.state.promoted[0].activeAppointmentId, appointmentId);
  assert.equal(f.state.promoted[0].appointmentCancelledAt, undefined);
  assert.deepEqual(existing, before);
});

test("calendar installation saves once and automatically sends two emails for the saved work", async () => {
  const f = fixture({ send: async (request, state) => {
    assert.deepEqual(state.dialogs, [null], "creation is closed before any email starts");
    return Response.json({ ok: true });
  } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.deepEqual(f.state.requests.map(r => r.url), ["/api/send-quote", "/api/send-appointment"]);
  for (const request of f.state.requests) {
    assert.equal(request.body.customer.id, f.state.persist[0].id);
    assert.equal(request.body.customer.activeAppointmentId, appointmentId);
    assert.equal(request.body.customer.email, "calendar@example.invalid");
    assert.equal(request.body.customer.date, f.draft.date);
    assert.equal(request.body.customer.time, f.draft.time);
    assert.equal(request.body.items[0].name, "Synthetic AC");
    assert.equal(request.body.totalAmount, 620000);
    assert.equal(request.expectedWorkspaceId, workspaceId);
  }
  assert.equal(f.deliveryRef.current.customer.status, "Időpont foglalva");
  assert.equal(f.deliveryRef.current.customer.activeQuoteId, quoteId);
  assert.equal(f.state.selected.length, 1, "sending never replaces or downgrades selected work");
  assert.ok(f.state.logs.every(([customer]) => customer.activeAppointmentId === appointmentId));
  assert.deepEqual(f.state.logs.map(([, type]) => type), [
    f.documents.appointmentBookedDocumentType("installation"), "quote_email",
    f.documents.appointmentEmailDocumentType("installation"),
  ]);
  assert.ok(f.deliveryRef.current.steps.every(step => step.sentAt && step.logged));
  assert.equal(f.savingRef.current, false);
});

test("same-tick calendar save calls create only one work while persistence is pending", async () => {
  const gate = deferred();
  const f = fixture({ persist: async () => { await gate.promise; return { appointmentId, quoteId }; } });
  const first = f.saveQuickAppointment();
  const second = f.saveQuickAppointment();
  assert.equal(f.savingRef.current, true);
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.requests.length, 0);
  gate.resolve();
  await Promise.all([first, second]);
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.requests.length, 2);
  assert.deepEqual(f.state.saving, [true, false]);
});

test("booking-log failure preserves the saved work, closes creation, and still sends both emails", async () => {
  const f = fixture({ log: async (_customer, _type, _title, status) => {
    if (status === "Rögzítve") throw Error("Synthetic booking log failure");
  } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.deepEqual(f.state.dialogs, [null]);
  assert.equal(f.state.promoted[0].activeAppointmentId, appointmentId);
  assert.equal(f.state.requests.length, 2);
  assert.match(f.state.warnings[0], /időpont mentve.*Synthetic booking log failure/);
  assert.ok(f.deliveryRef.current.steps.every(step => step.sentAt && step.logged));
});

for (const type of ["survey", "maintenance"]) {
  test(`calendar ${type} with old climate items sends only its appointment email and preserves earlier work`, async () => {
    const existing = existingCustomer();
    const before = plain(existing);
    const f = fixture({ existing, draft: { appointmentType: type } });
    await f.saveQuickAppointment();
    assert.deepEqual(existing, before);
    assert.equal(f.state.persist.length, 1);
    assert.equal(f.state.persist[0].id, existing.id);
    assert.equal(f.state.persist[0].activeAppointmentId, undefined);
    assert.equal(f.state.persist[0].activeQuoteId, undefined);
    assert.equal(f.state.persist[0].activeWorkReportId, undefined);
    assert.deepEqual(f.state.requests.map(r => r.url), ["/api/send-appointment"]);
    assert.equal(f.state.requests[0].body.customer.activeAppointmentId, appointmentId);
    assert.equal(f.state.requests[0].body.customer.appointmentType, type);
    assert.ok(f.state.logs.every(([, documentType]) => documentType !== "quote_email"));
    if (type === "maintenance") {
      assert.equal(f.state.logs.length, 0, "maintenance confirmation is not a permanent document");
      assert.equal(f.state.links[0].customer.activeAppointmentId, appointmentId);
      assert.deepEqual(f.state.links[0].ids, [oldAppointmentId]);
    }
  });
}

test("a calendar work without an email is saved without invoking either email endpoint", async () => {
  const f = fixture({ draft: { email: "" } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.deepEqual(f.state.dialogs, [null]);
  assert.equal(f.state.requests.length, 0);
  assert.ok(f.deliveryRef.current.steps.every(step => !step.sentAt && /email címét/.test(step.error)));
});

test("calendar retry preserves a confirmed new contact only for the same identity and workspace", async () => {
  const failed = fixture({ persist:async c=>{throw Object.assign(Error("Customer saved, occupied slot"),{confirmedCustomerId:c.id});} });
  await failed.saveQuickAppointment();
  const first = failed.state.persist[0];
  assert.equal(failed.state.requests.length,0);
  const captured = failed.state.dialogs[0](failed.draft);
  assert.equal(captured.confirmedCustomer.id,first.id);
  const retry = fixture({ draft:{...captured,time:"14:00"} });
  await retry.saveQuickAppointment();
  assert.equal(retry.state.persist[0].id,first.id);
  assert.equal(retry.state.persist[0].createdAt,first.createdAt);
  for (const patch of [{name:"Someone else"},{confirmedCustomer:{...captured.confirmedCustomer,workspaceId:"different"}}]) {
    const changed = fixture({ draft:{...captured,...patch} });
    await changed.saveQuickAppointment();
    assert.notEqual(changed.state.persist[0].id,first.id);
  }
});

test("failed persistence or missing saved appointment identity never starts email delivery", async () => {
  for (const persist of [async () => { throw Error("Synthetic save failure"); }, async () => ({ quoteId })]) {
    const f = fixture({ persist });
    await f.saveQuickAppointment();
    assert.equal(f.state.requests.length, 0);
    assert.equal(f.state.logs.length, 0);
    assert.equal(f.state.dialogs.length, 0);
    assert.equal(f.deliveryRef.current, null);
    assert.equal(f.savingRef.current, false);
    assert.match(f.state.messages.at(-1), /Mentési hiba/);
  }
});

test("partial delivery retries only the failed endpoint with its original payload and no appointment writes", async () => {
  let rejectAppointment = true;
  const f = fixture({ send: async request => request.url === "/api/send-appointment" && rejectAppointment
    ? Response.json({ error: "Synthetic appointment failure" }, { status: 502 }) : Response.json({ ok: true }) });
  await f.saveQuickAppointment();
  const job = f.deliveryRef.current;
  const originalCustomer = plain(job.customer);
  const originalPayload = plain(job.payload);
  assert.ok(job.steps[0].sentAt && job.steps[0].logged);
  assert.equal(job.steps[1].sentAt, undefined);
  assert.equal(job.steps[1].error, "Synthetic appointment failure");
  f.unrelated.email = "changed-global@example.invalid";
  f.draft.email = "changed-draft@example.invalid";
  f.settings.companyProfile.displayName = "Changed company";
  rejectAppointment = false;
  await f.sendQuickAppointmentEmail();
  assert.deepEqual(f.state.requests.map(r => r.url), ["/api/send-quote", "/api/send-appointment", "/api/send-appointment"]);
  assert.deepEqual(f.state.requests[2].body, f.state.requests[1].body);
  assert.deepEqual(plain(job.customer), originalCustomer);
  assert.deepEqual(plain(job.payload), originalPayload);
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.selected.length, 1);
  assert.ok(job.steps.every(step => step.sentAt && step.logged && !step.error));
});

test("a failed sent-document write retries logging without resending an accepted email", async () => {
  let fail = true;
  const f = fixture({ log: async (_customer, type) => {
    if (type === "quote_email" && fail) throw Error("Synthetic sent-log failure");
  } });
  await f.saveQuickAppointment();
  const job = f.deliveryRef.current;
  const sentAt = job.steps[0].sentAt;
  assert.ok(sentAt);
  assert.equal(job.steps[0].logged, false);
  assert.ok(job.steps[1].logged);
  fail = false;
  const beforeLogs = f.state.logs.length;
  await f.sendQuickAppointmentEmail();
  assert.equal(f.state.requests.length, 2);
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.logs.length, beforeLogs + 1);
  assert.equal(f.state.logs.at(-1)[1], "quote_email");
  assert.equal(f.state.logs.at(-1)[4], sentAt);
  assert.ok(job.steps[0].logged);
});

test("concurrent retry and close calls cannot duplicate or detach a delivery in progress", async () => {
  const gate = deferred();
  const f = fixture({ send: async request => {
    if (request.url === "/api/send-quote") await gate.promise;
    return Response.json({ ok: true });
  } });
  const customer = existingCustomer({ activeAppointmentId: appointmentId, status: "Időpont foglalva" });
  const job = f.delivery.createCalendarEmailDelivery(customer, f.quotePayload(customer, customer.quoteItems), workspaceId);
  f.deliveryRef.current = job;
  const first = f.sendQuickAppointmentEmail();
  const second = f.sendQuickAppointmentEmail();
  f.skipQuickAppointmentEmail();
  assert.equal(f.deliveryRef.current, job);
  assert.equal(f.state.requests.length, 1);
  gate.resolve();
  await Promise.all([first, second]);
  assert.equal(f.state.requests.length, 2);
  f.skipQuickAppointmentEmail();
  assert.equal(f.deliveryRef.current, null);
  assert.equal(f.state.prompts.at(-1), null);
});

test("a delivery cannot send or log under a different current workspace", async () => {
  const f = fixture();
  const customer = existingCustomer({ activeAppointmentId: appointmentId });
  const job = f.delivery.createCalendarEmailDelivery(customer, f.quotePayload(customer, customer.quoteItems), workspaceId);
  f.deliveryRef.current = job;
  f.state.workspaceId = "10000000-1111-4000-8000-000000000002";
  await f.sendQuickAppointmentEmail();
  assert.equal(f.state.requests.length, 0);
  assert.equal(f.state.logs.length, 0);
  assert.ok(job.steps.every(step => !step.sentAt && /munkaterület megváltozott/.test(step.error)));
});

for (const type of ["installation", "survey", "maintenance"]) {
  test(`manual ${type} appointment email does not log a quote as sent`, async () => {
    const f = fixture();
    const result = await f.sendAppointmentEmailFor(existingCustomer({ appointmentType: type }));
    assert.equal(result, true);
    assert.deepEqual(f.state.requests.map(r => r.url), ["/api/send-appointment"]);
    assert.deepEqual(f.state.logs.map(([, documentType]) => documentType), type === "maintenance" ? []
      : [f.documents.appointmentEmailDocumentType(type)]);
  });
}

for (const type of ["installation", "survey"]) {
  test(`accepted manual ${type} email retries only its failed log with the original timestamp`, async () => {
    let rejectLog = true;
    const f = fixture({ log: async () => { if (rejectLog) throw Error("Synthetic appointment log detail"); } });
    const customer = existingCustomer({ appointmentType: type, date: "2026-12-11", time: "14:30" });
    const snapshot = plain(customer);
    assert.equal(await f.sendAppointmentEmailFor(customer, "Az időpont mentve. "), false);
    assert.equal(f.state.requests.length, 1);
    assert.equal(f.state.requests[0].expectedWorkspaceId, workspaceId);
    assert.equal(f.state.requests[0].body.customer.email, customer.email);
    assert.equal(f.state.requests[0].body.customer.date, "2026-12-11");
    assert.equal(f.state.requests[0].body.customer.time, "14:30");
    assert.equal(f.state.requests[0].body.customer.appointmentType, type);
    assert.equal(f.state.logs.length, 1);
    const sentAt = f.state.logs[0][4];
    assert.ok(sentAt);
    assert.match(f.state.messages.at(-1), /Az időpont mentve.*email elküldve.*Synthetic appointment log detail/);
    assert.equal(f.state.tones.at(-1), "warning");
    assert.equal(f.appointmentReceiptsRef.current.size, 1);
    assert.equal(f.pendingActionsRef.current.size, 0);

    rejectLog = false;
    f.unrelated.email = "another-selected@example.invalid";
    assert.equal(await f.sendAppointmentEmailFor(customer), true);
    assert.equal(f.state.requests.length, 1, "known accepted email must not be resent after logging fails");
    assert.equal(f.state.logs.length, 2);
    assert.equal(f.state.logs[1][1], f.documents.appointmentEmailDocumentType(type));
    assert.equal(f.state.logs[1][4], sentAt, "retry records original acceptance time");
    assert.deepEqual(plain(f.state.logs[1][0]), snapshot);
    assert.deepEqual(customer, snapshot, "manual sending must not alter booked customer details");
    assert.equal(f.state.persist.length, 0);
    assert.equal(f.appointmentReceiptsRef.current.size, 0);
    assert.equal(f.pendingActionsRef.current.size, 0);
    assert.deepEqual(f.state.appointmentBusy, [true, false, true, false]);
  });
}

test("manual appointment send failure preserves provider details and the already-saved notice", async () => {
  const f = fixture({ send: async () => Response.json({ error: "Synthetic provider rejection detail" }, { status: 502 }) });
  assert.equal(await f.sendAppointmentEmailFor(existingCustomer(), "Az időpont mentve. "), false);
  assert.match(f.state.messages.at(-1), /Az időpont mentve.*Synthetic provider rejection detail/);
  assert.equal(f.state.tones.at(-1), "warning");
  assert.equal(f.state.logs.length, 0);
  assert.equal(f.appointmentReceiptsRef.current.size, 0);
  assert.equal(f.pendingActionsRef.current.size, 0);
  assert.deepEqual(f.state.appointmentBusy, [true, false]);
});

for (const sendQuoteEmail of [false, true]) for (const sendAppointmentEmail of [false, true]) {
  test(`calendar installation honors quote=${sendQuoteEmail}, appointment=${sendAppointmentEmail} without false sent documents`, async () => {
    const f = fixture({ draft: { sendQuoteEmail, sendAppointmentEmail } });
    await f.saveQuickAppointment();
    assert.equal(f.state.persist.length, 1);
    const expected = [...(sendQuoteEmail ? ["quote"] : []), ...(sendAppointmentEmail ? ["appointment"] : [])];
    assert.deepEqual(f.state.requests.map(request => request.url), expected.map(kind => `/api/send-${kind}`));
    assert.deepEqual(f.state.logs.filter(([, , , status]) => status === "Elküldve").map(([, type]) => type), [
      ...(sendQuoteEmail ? ["quote_email"] : []),
      ...(sendAppointmentEmail ? [f.documents.appointmentEmailDocumentType("installation")] : []),
    ]);
    if (!expected.length) {
      assert.equal(f.deliveryRef.current, null);
      assert.deepEqual(f.state.prompts, [null]);
      assert.match(f.state.messages.at(-1), /emailküldés nélkül/);
      assert.doesNotMatch(f.state.messages.at(-1), /elküldve/);
    } else if (sendQuoteEmail && !sendAppointmentEmail) {
      assert.match(f.state.messages.at(-1), /az ajánlat elküldve/);
      assert.doesNotMatch(f.state.messages.at(-1), /időpont-visszaigazolás/);
    } else if (!sendQuoteEmail && sendAppointmentEmail) {
      assert.match(f.state.messages.at(-1), /az időpont-visszaigazolás elküldve/);
      assert.doesNotMatch(f.state.messages.at(-1), /ajánlat/);
    }
  });
}

for (const appointmentType of ["survey", "maintenance"]) {
  test(`calendar ${appointmentType} with emails turned off saves without hidden quote delivery`, async () => {
    const f = fixture({ existing: existingCustomer(), draft: { appointmentType, sendAppointmentEmail: false } });
    await f.saveQuickAppointment();
    assert.equal(f.state.persist.length, 1);
    assert.equal(f.state.requests.length, 0);
    assert.equal(f.deliveryRef.current, null);
    assert.equal(f.state.logs.filter(([, , , status]) => status === "Elküldve").length, 0);
    assert.match(f.state.messages.at(-1), /emailküldés nélkül/);
  });
}

test("turning off calendar emails does not require an email address or hide a booking log failure", async () => {
  const f = fixture({ draft: { email: "", sendQuoteEmail: false, sendAppointmentEmail: false },
    log: async () => { throw Error("Synthetic booking log failure"); } });
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.requests.length, 0);
  assert.equal(f.deliveryRef.current, null);
  assert.match(f.state.messages.at(-1), /időpont mentve.*Synthetic booking log failure/);
  assert.equal(f.state.tones.at(-1), "warning");
});

test("calendar email choice is captured before persistence and cannot change during save or retry", async () => {
  const gate = deferred();
  let rejectQuote = true;
  const f = fixture({ draft: { sendQuoteEmail: true, sendAppointmentEmail: false },
    persist: async () => { await gate.promise; return { appointmentId, quoteId }; },
    send: async () => rejectQuote ? Response.json({ error: "Synthetic send failure" }, { status: 502 }) : Response.json({ ok: true }),
  });
  const save = f.saveQuickAppointment();
  f.draft.sendQuoteEmail = false;
  f.draft.sendAppointmentEmail = true;
  gate.resolve();
  await save;
  assert.deepEqual(f.state.requests.map(request => request.url), ["/api/send-quote"]);
  rejectQuote = false;
  await f.sendQuickAppointmentEmail();
  assert.deepEqual(f.state.requests.map(request => request.url), ["/api/send-quote", "/api/send-quote"]);
  assert.deepEqual(plain(f.deliveryRef.current.selection), { quote: true, appointment: false });
  assert.equal(f.state.persist.length, 1);
});

test("manual appointment logging retry preserves the accepted customer snapshot after later edits", async () => {
  let rejectLog = true;
  const f = fixture({ log: async () => { if (rejectLog) throw Error("Synthetic log failure"); } });
  const customer = existingCustomer();
  const original = plain(customer);
  assert.equal(await f.sendAppointmentEmailFor(customer), false);
  customer.name = "Changed after sending";
  customer.address = "Edited address after sending";
  customer.quoteItems[0].customName = "Edited climate after sending";
  rejectLog = false;
  assert.equal(await f.sendAppointmentEmailFor(customer), true);
  assert.equal(f.state.requests.length, 1);
  assert.deepEqual(plain(f.state.logs.at(-1)[0]), original, "a sent-document log describes the accepted email snapshot");
  assert.equal(customer.address, "Edited address after sending", "receipt logging must not undo newer customer edits");
  assert.equal(f.appointmentReceiptsRef.current.size, 0);
});

for (const [field, value] of [["date", "2026-12-12"], ["email", "updated-recipient@example.invalid"]]) {
  test(`manual appointment with changed ${field} cannot reuse the previous email acceptance`, async () => {
    let rejectLog = true;
    const f = fixture({ log: async () => { if (rejectLog) throw Error("Synthetic log failure"); } });
    const original = existingCustomer();
    assert.equal(await f.sendAppointmentEmailFor(original), false);
    const firstSentAt = f.state.logs[0][4];
    rejectLog = false;
    const changed = { ...original, [field]: value };
    assert.equal(await f.sendAppointmentEmailFor(changed), true);
    assert.equal(f.state.requests.length, 2, "the old receipt cannot confirm a different date or recipient");
    assert.equal(f.state.requests[1].body.customer[field], value);
    assert.equal(f.state.logs[1][0][field], value);
    assert.equal(f.appointmentReceiptsRef.current.size, 1, "the earlier failed log remains separately recoverable");

    assert.equal(await f.sendAppointmentEmailFor(original), true);
    assert.equal(f.state.requests.length, 2, "the original accepted message is still protected from resending");
    assert.deepEqual(plain(f.state.logs.at(-1)[0]), original);
    assert.equal(f.state.logs.at(-1)[4], firstSentAt);
    assert.equal(f.appointmentReceiptsRef.current.size, 0);
  });
}

test("manual appointment response without explicit acceptance cannot create a receipt or sent log", async () => {
  const f = fixture({ send: async () => Response.json({ id: "unconfirmed" }) });
  assert.equal(await f.sendAppointmentEmailFor(existingCustomer()), false);
  assert.equal(f.state.logs.length, 0);
  assert.equal(f.appointmentReceiptsRef.current.size, 0);
  assert.equal(f.pendingActionsRef.current.size, 0);
  assert.equal(f.state.tones.at(-1), "error");
});

test("manual appointment double click sends and logs only once while provider response is pending", async () => {
  const gate = deferred();
  const f = fixture({ send: async () => { await gate.promise; return Response.json({ ok: true }); } });
  const customer = existingCustomer();
  const first = f.sendAppointmentEmailFor(customer);
  assert.equal(await f.sendAppointmentEmailFor(customer), false);
  assert.equal(f.state.requests.length, 1);
  assert.equal(f.state.logs.length, 0);
  gate.resolve();
  assert.equal(await first, true);
  assert.equal(f.state.requests.length, 1);
  assert.equal(f.state.logs.length, 1);
  assert.equal(f.pendingActionsRef.current.size, 0);
  assert.deepEqual(f.state.appointmentBusy, [true, false]);
});

for (const rejected of [false, true]) {
  test(`late manual appointment ${rejected ? "rejection" : "acceptance"} stays out of the new workspace`, async () => {
    const f = fixture({ send: async () => {
      f.state.workspaceId = "different-workspace";
      f.appointmentReceiptsRef.current.clear();
      return rejected
        ? Response.json({ error: "Previous workspace provider detail" }, { status: 502 })
        : Response.json({ ok: true });
    } });
    assert.equal(await f.sendAppointmentEmailFor(existingCustomer()), false);
    assert.equal(f.appointmentReceiptsRef.current.size, 0);
    assert.equal(f.state.logs.length, 0);
    assert.equal(f.state.messages.length, 1, "a previous workspace result cannot add success or error feedback");
    assert.equal(f.pendingActionsRef.current.size, 0);
  });
}

for (const rejected of [false, true]) {
  test(`manual appointment log ${rejected ? "failure" : "completion"} cannot publish feedback after workspace change`, async () => {
    const f = fixture({ log: async () => {
      f.state.workspaceId = "different-workspace";
      f.appointmentReceiptsRef.current.clear();
      if (rejected) throw Error("Previous workspace log detail");
    } });
    assert.equal(await f.sendAppointmentEmailFor(existingCustomer()), false);
    assert.equal(f.state.requests.length, 1);
    assert.equal(f.state.logs.length, 1);
    assert.equal(f.appointmentReceiptsRef.current.size, 0);
    assert.equal(f.state.messages.length, 1);
    assert.equal(f.pendingActionsRef.current.size, 0);
  });
}

test("quote sent markers require a real quote log or quote status, not an appointment confirmation", () => {
  const h = harness();
  const documents = h.load("src/lib/alinflow/documents.ts");
  let quoteDoc;
  const f = h.functions(["quoteSentAtFor", "customerHasSentQuote", "sentDocumentTimestamp"], {
    statusMeansSent: documents.statusMeansSent, normalizeStatus: value => value,
    quoteDocumentFor: () => quoteDoc,
  });
  const customer = existingCustomer({ status: "Időpont foglalva", quoteSentAt: "2020-01-01T10:00:00.000Z" });
  assert.equal(f.quoteSentAtFor(customer), undefined);
  assert.equal(f.customerHasSentQuote(customer), false);
  quoteDoc = { status: "Elküldve", sentAt: "2026-10-07T10:00:00.000Z" };
  assert.equal(f.quoteSentAtFor(customer), quoteDoc.sentAt);
  assert.equal(f.customerHasSentQuote(customer), true);
  quoteDoc = undefined;
  customer.status = "Ajánlat elküldve";
  assert.equal(f.customerHasSentQuote(customer), true);
  assert.equal(f.quoteSentAtFor(customer), customer.quoteSentAt);
});


test("calendar keeps multiple ACs and a separate extra in the saved quote and both emails", async () => {
  const quoteItems = [
    {productId: "synthetic-ac", quantity: 2, customPrice: 310000},
    {productId: "", customName: "Synthetic second AC", isManual: true, quantity: 1, customPrice: 200000},
    {productId: "", customName: "Synthetic extra pipe", isManual: true, itemType: "extra", quantity: 3, customPrice: 10000, customInstallPrice: 0},
  ];
  const f = fixture({draft: {quoteItems}});
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length, 1);
  assert.equal(f.state.persist[0].quoteItems.length, 3);
  assert.equal(f.products.qty(f.state.persist[0].quoteItems), 3);
  for (const request of f.state.requests) {
    assert.equal(request.body.items.length, 3);
    assert.equal(request.body.totalAmount, 850000);
  }
});

for (const quoteItems of [[], [{productId:"",quantity:1}], [{customName:"Incomplete",quantity:"",customPrice:100}], [{customName:"Incomplete",quantity:1,customPrice:""}], [{customName:"Invalid",quantity:1,customPrice:-100}]]) {
  test("calendar rejects incomplete or negative-priced service rows before any save", async () => {
    const f=fixture({draft:{appointmentType:"other",quoteItems}});
    await f.saveQuickAppointment();
    assert.equal(f.state.persist.length,0);
    assert.equal(f.state.requests.length,0);
  });
}

test("an extra by itself cannot create an installation", async () => {
  const f=fixture({draft:{quoteItems:[{customName:"Extra pipe",itemType:"extra",quantity:1,customPrice:1000}]}});
  await f.saveQuickAppointment();
  assert.equal(f.state.persist.length,0);
});

for (const sendAppointmentEmail of [false,true]) {
  test("customer service job keeps older installations and sends only its selected confirmation: " + sendAppointmentEmail, async () => {
    const existing=existingCustomer({quotePricingMode:"alternatives"});const before=plain(existing);
    const f=fixture({existing,draft:{appointmentType:"other",sendAppointmentEmail,sendQuoteEmail:true,
      quoteItems:[{productId:"",customName:"Klíma leszerelése",itemType:"extra",isManual:true,quantity:2,customPrice:20000,customInstallPrice:0}]}});
    await f.saveQuickAppointment();
    assert.deepEqual(existing,before);
    const saved=f.state.persist[0];
    assert.equal(saved.appointmentType,"other");
    assert.equal(saved.activeAppointmentId,undefined);
    assert.equal(saved.activeQuoteId,undefined);
    assert.equal(saved.activeWorkReportId,undefined);
    assert.equal(saved.stockDeducted,false);
    assert.equal(saved.materialUsage,undefined);
    assert.equal(saved.quotePricingMode,"bundle");
    assert.equal(f.products.qty(saved.quoteItems),0);
    assert.equal(f.products.total(saved.quoteItems),40000);
    assert.deepEqual(f.state.requests.map(r=>r.url),sendAppointmentEmail ? ["/api/send-appointment"] : []);
    assert.ok(f.state.logs.every(([,kind])=>kind!=="quote_email"));
  });
}
