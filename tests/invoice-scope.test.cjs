const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, database } = require("./helpers.cjs");

const plain = value => JSON.parse(JSON.stringify(value));
function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

function fixture(options = {}) {
  const h = harness({ AbortSignal, fetch: (url, init) => send(url, init) });
  const products = h.load("src/lib/alinflow/products.ts");
  const billing = h.load("src/lib/alinflow/billing.ts");
  const appointments = h.load("src/lib/alinflow/appointments.ts");
  const reports = h.load("src/lib/alinflow/work-report.ts");
  const documents = h.load("src/lib/alinflow/documents.ts");
  const { EMPTY_WORK_CHECKLIST } = h.load("src/lib/alinflow/constants.ts");
  const workspaceSettings = h.load("src/lib/alinflow/workspace-settings.ts").defaultWorkspaceSettings(null);
  const customer = {
    id: "synthetic-customer", activeAppointmentId: "synthetic-appointment", appointmentType: "installation",
    email: "synthetic@example.invalid", quoteItems: [{ customName: "Synthetic climate", quantity: 1, customPrice: 250000 }],
  };
  const refs = {
    activeWorkspaceIdRef: { current: "workspace-A" }, authUserIdRef: { current: "user-A" },
    authLoadGenerationRef: { current: 1 }, pendingActionsRef: { current: new Set() },
    invoiceReceiptsRef: { current: new Map() },
    selectedWorkKeyRef: { current: `${customer.id}:${customer.activeAppointmentId}` },
  };
  const initialChecklist = { ...plain(EMPTY_WORK_CHECKLIST), revision: 0, updatedAt: "", nkvh: true, completedAt: { nkvh: "2026-01-01T00:00:00Z" } };
  const state = {
    customer, checklist: initialChecklist, cache: { [`${customer.id}:${customer.activeAppointmentId}`]: initialChecklist },
    writes: [], requests: [], messages: [], busy: [], uiCalls: [], queued: [], confirmations: 0,
  };
  const writeStarted = deferred(), requestStarted = deferred(), sessionStarted = deferred();
  function apply(field, value) {
    state[field] = typeof value === "function" ? value(state[field]) : value;
    if (field === "cache") state.checklist = state.cache[refs.selectedWorkKeyRef.current] || state.checklist;
  }
  function setUi(field, value) {
    state.uiCalls.push(field);
    if (options.queueUi) state.queued.push(() => apply(field, value));
    else apply(field, value);
  }
  async function send(url, init, expectedWorkspaceId) {
    const request = { url, body: JSON.parse(init.body), expectedWorkspaceId, headers: new Headers(init.headers) };
    state.requests.push(request);
    requestStarted.resolve();
    return options.send ? options.send(request) : Response.json({ ok: true, invoiceNumber: "SYNTHETIC-INVOICE", emailSent: false });
  }
  const rows = new Map();
  const supabase = { rpc: async (name, args) => {
    assert.equal(name, "patch_work_checklist");
    const op = { name, args };
    state.writes.push(plain(op));
    const count = state.writes.length;
    const key = `${args.p_workspace_id}:${args.p_customer_id}:${args.p_appointment_id}`;
    const row = rows.get(key) || {
      workspace_id: args.p_workspace_id, customer_id: args.p_customer_id, appointment_id: args.p_appointment_id,
      nkvh: true, completed_at: { nkvh: "2026-01-01T00:00:00Z" }, checklist_revision: 0,
    };
    const next = { ...row, completed_at: { ...row.completed_at }, checklist_revision: row.checklist_revision + 1 };
    for (const [field, value] of Object.entries(args.p_patch)) {
      next[field.replace(/[A-Z]/g, c => "_" + c.toLowerCase())] = value;
      if (value) next.completed_at[field] ||= "2026-12-12T10:00:00Z";
      else delete next.completed_at[field];
    }
    writeStarted.resolve();
    const outcome = await options.write?.(op, count);
    if (outcome?.error) return outcome;
    rows.set(key, next);
    const reply = { error: null, data: plain(next) };
    await options.afterCommit?.(op, count);
    return reply;
  } };
  supabase.auth = { getSession: async () => {
    sessionStarted.resolve();
    return options.session ? options.session() : {
      data: { session: { access_token: "synthetic-token", user: { id: refs.authUserIdRef.current } } }, error: null,
    };
  } };
  function render() {
    return h.functions([
      "markManualInvoice", "createInvoice", "toggleChecklist", "setChecklistItem", "updateChecklistForCustomer",
      "persistWorkChecklist", "workScopeKey", "beginAction", "endAction", "currentWorkspaceId",
      "workChecklistFromRow", "checklistCompletedAtFromRow", "isNewerChecklist", "effectiveChecklistFor", "documentsForCustomerScope",
      ...(options.realAuthenticatedFetch ? ["authenticatedFetch"] : []),
    ], {
      ...products, ...billing, ...appointments, ...reports, ...documents, ...refs,
      workspaceSettings, EMPTY_WORK_CHECKLIST, EMPTY_QUOTE_ITEMS: [], selected: state.customer,
      quoteItems: state.customer.quoteItems, user: { id: refs.authUserIdRef.current },
      workChecklist: state.checklist, workChecklistsByCustomer: state.cache,
      workReportsByCustomer: {}, documentsByCustomer: {}, supabase,
      navigator: { onLine: true }, window: { confirm: () => { state.confirmations++; return true; } },
      ft: value => `${value} Ft`,
      setPendingActions() {}, setInvoiceBusy: value => state.busy.push(value),
      setWorkChecklist: value => setUi("checklist", value),
      setWorkChecklistsByCustomer: value => setUi("cache", value),
      setMessage: (message, tone) => state.messages.push({ message, tone }),
      ...(options.realAuthenticatedFetch ? {} : { authenticatedFetch: send }),
    });
  }
  function run(mode, kind = "labor") {
    const f = render();
    return mode === "manual" ? f.markManualInvoice(kind)
      : mode === "toggle" ? f.toggleChecklist("alinInvoice") : f.createInvoice(kind, "10000", "cash");
  }
  function changeScope(change) {
    change(refs);
    state.customer = { ...customer, id: "current-customer", activeAppointmentId: "current-appointment" };
    refs.selectedWorkKeyRef.current = "current-customer:current-appointment";
    state.checklist = { ...plain(EMPTY_WORK_CHECKLIST), revision: 0, updatedAt: "" };
    state.cache = { "current-customer:current-appointment": state.checklist };
    state.messages = [];
    state.uiCalls = [];
    refs.invoiceReceiptsRef.current.clear();
    // A replacement session may already hold its own receipt under the same key.
    const key = `${refs.activeWorkspaceIdRef.current}:${customer.id}:${customer.activeAppointmentId}:labor`;
    refs.invoiceReceiptsRef.current.set(key, { invoiceNumber: "CURRENT-SESSION-INVOICE" });
    return { checklist: state.checklist, cache: state.cache, receipts: plain([...refs.invoiceReceiptsRef.current]) };
  }
  async function waitFor(started, action) {
    await Promise.race([started.promise, action.then(() => {
      throw Error(`Action finished before the expected boundary: ${JSON.stringify(state.messages)}`);
    })]);
  }
  return { state, refs, customer, run, render, changeScope,
    waitForWrite: action => waitFor(writeStarted, action),
    waitForRequest: action => waitFor(requestStarted, action),
    waitForSession: action => waitFor(sessionStarted, action),
    flushUi: () => { while (state.queued.length) state.queued.shift()(); },
  };
}

const scopeChanges = [
  ["workspace change", refs => { refs.activeWorkspaceIdRef.current = "workspace-B"; }],
  ["user change in the same workspace", refs => { refs.authUserIdRef.current = "user-B"; }],
  ["new session with the same user and workspace", refs => { refs.authLoadGenerationRef.current += 2; }],
];

test("legacy single-workspace saves retry a concurrent edit and preserve its timestamp", async () => {
  const h = harness();
  const target = { id: "customer", activeAppointmentId: "work" };
  let version = "2026-12-01T10:00:00Z";
  const sentAt = "2026-12-02T10:00:00Z";
  let saved = { customer_id: target.id, appointment_id: target.activeAppointmentId, nkvh: true,
    updated_at: version, completed_at: { nkvh: version } };
  let attempts = 0;
  const db = database(op => {
    assert.equal(op.table, "work_checklists");
    assert.equal(op.filters.customer_id, target.id);
    assert.equal(op.filters.appointment_id, target.activeAppointmentId);
    if (op.method === "select") return { data: plain(saved), error: null };
    assert.equal(op.method, "update");
    if (++attempts === 1) {
      saved = { ...saved, docs_sent: true, completed_at: { ...saved.completed_at, docsSent: sentAt }, updated_at: sentAt };
      return { data: null, error: null };
    }
    assert.equal(op.filters.updated_at, sentAt);
    assert.equal(Object.hasOwn(op.value, "docs_sent"), false);
    saved = { ...saved, ...op.value, updated_at: "2026-12-03T10:00:00Z" };
    return { data: plain(saved), error: null };
  });
  const action = h.functions(["persistWorkChecklist", "persistLegacyChecklist", "checklistCompletedAtFromRow", "workChecklistFromRow"], {
    user: { id: "user" }, authUserIdRef: { current: "user" }, currentWorkspaceId: () => null,
    workspaceSchemaAvailable: false, initialDataReadyRef: { current: true }, supabase: db,
  });
  const result = await action.persistWorkChecklist(target, { nkvh: false, amovaInvoice: true }, () => true);
  assert.equal(attempts, 2);
  assert.equal(result.docsSent, true);
  assert.equal(result.completedAt.docsSent, sentAt);
  assert.equal(result.amovaInvoice, true);
  assert.equal(result.nkvh, false);
  assert.equal(result.completedAt.nkvh, undefined);
});

test("a missing workspace in a scoped installation cannot fall back to legacy writes", async () => {
  const action = harness().functions(["persistWorkChecklist"], {
    user: { id: "user" }, authUserIdRef: { current: "user" }, currentWorkspaceId: () => null,
    workspaceSchemaAvailable: true, initialDataReadyRef: { current: true },
    persistLegacyChecklist() { assert.fail("unexpected legacy write"); },
  });
  await assert.rejects(() => action.persistWorkChecklist({ id: "customer", activeAppointmentId: "work" }, { nkvh: true }, () => true), /munkaterületet/);
});

test("distinct concurrent changes survive when the older committed row arrives last", async () => {
  const committed = deferred(), release = deferred();
  const f = fixture({ afterCommit: async (_op, count) => {
    if (count === 1) { committed.resolve(); await release.promise; }
  } });
  const actions = f.render();
  const first = actions.toggleChecklist("nkvh");
  await committed.promise;
  await actions.markManualInvoice("combined");
  const latest = f.state.checklist;
  assert.equal(latest.nkvh, false);
  assert.equal(latest.completedAt.nkvh, undefined);
  assert.equal(latest.amovaInvoice, true);
  assert.equal(latest.alinInvoice, true);
  assert.equal(latest.revision, 2);
  release.resolve();
  await first;
  assert.equal(f.state.checklist, latest);
  assert.deepEqual(f.state.writes.map(op => op.args.p_patch), [{ nkvh: false }, { amovaInvoice: true, alinInvoice: true }]);
});

for (const mode of ["manual", "automatic"]) {
  test(`${mode} completion updates only the original appointment after selecting a different work of the same customer`, async () => {
    const gate = deferred();
    const f = fixture({ afterCommit: () => gate.promise });
    const first = f.run(mode);
    await f.waitForWrite(first);
    f.refs.selectedWorkKeyRef.current = `${f.customer.id}:other-appointment`;
    const other = { ...f.state.checklist, amovaInvoice: true };
    f.state.checklist = other;
    f.state.cache = { ...f.state.cache, [f.refs.selectedWorkKeyRef.current]: other };
    f.state.messages = [];
    gate.resolve();
    await first;
    assert.equal(f.state.checklist, other);
    assert.equal(f.state.cache[`${f.customer.id}:${f.customer.activeAppointmentId}`].alinInvoice, true);
    assert.deepEqual(f.state.messages, []);
  });
}

function assertUnchangedScope(f, expected) {
  assert.equal(f.state.checklist, expected.checklist);
  assert.equal(f.state.cache, expected.cache);
  assert.deepEqual(f.state.messages, []);
  assert.deepEqual(plain([...f.refs.invoiceReceiptsRef.current]), expected.receipts);
  assert.equal(f.refs.pendingActionsRef.current.size, 0);
}

for (const mode of ["manual", "automatic"]) {
  for (const [label, change] of scopeChanges) {
    for (const result of ["success", "error"]) {
      test(`${mode} checklist ${result} after ${label} cannot publish stale state or alter current receipts`, async () => {
        const gate = deferred();
        const f = fixture({ write: async () => {
          await gate.promise;
          return { error: result === "error" ? { message: "OLD-SESSION-DATABASE-ERROR" } : null };
        } });
        const action = f.run(mode);
        await f.waitForWrite(action);
        assert.equal(f.refs.pendingActionsRef.current.has("invoice"), true);
        const expected = f.changeScope(change);
        gate.resolve();
        await action;
        assert.equal(f.state.writes.length, 1);
        const write = f.state.writes[0];
        assert.equal(write.name, "patch_work_checklist");
        assert.equal(write.args.p_workspace_id, "workspace-A");
        assert.equal(write.args.p_customer_id, f.customer.id);
        assert.equal(write.args.p_appointment_id, f.customer.activeAppointmentId);
        assert.deepEqual(write.args.p_patch, { alinInvoice: true });
        assert.equal(f.state.requests.length, mode === "manual" ? 0 : 1);
        assert.deepEqual(f.state.uiCalls, []);
        assertUnchangedScope(f, expected);
      });
    }
  }
}

for (const [label, change] of scopeChanges) {
  for (const result of ["success", "error"]) {
    test(`automatic provider ${result} after ${label} cannot create receipts or write a checklist`, async () => {
      const gate = deferred();
      const f = fixture({ send: async () => {
        await gate.promise;
        return result === "success" ? Response.json({ ok: true, invoiceNumber: "OLD-SESSION-INVOICE" })
          : Response.json({ error: "OLD-SESSION-PROVIDER-ERROR" }, { status: 502 });
      } });
      const action = f.run("automatic");
      await f.waitForRequest(action);
      const expected = f.changeScope(change);
      gate.resolve();
      await action;
      assert.equal(f.state.writes.length, 0);
      assert.deepEqual(f.state.uiCalls, []);
      assertUnchangedScope(f, expected);
    });
  }
}

for (const mode of ["manual", "automatic"]) {
  test(`${mode} completion persists the right invoice fields and timestamps through the real checklist chain`, async () => {
    for (const kind of ["device", "labor", "maintenance", "combined"]) {
      const f = fixture();
      await f.run(mode, kind);
      const device = kind === "device" || kind === "combined";
      const labor = kind !== "device";
      assert.equal(f.state.writes.length, 1);
      assert.equal(f.state.checklist.amovaInvoice, device);
      assert.equal(f.state.checklist.alinInvoice, labor);
      assert.equal(Boolean(f.state.checklist.completedAt.amovaInvoice), device);
      assert.equal(Boolean(f.state.checklist.completedAt.alinInvoice), labor);
      assert.equal(f.state.checklist.nkvh, true);
      assert.equal(f.state.checklist.completedAt.nkvh, "2026-01-01T00:00:00Z");
      assert.equal(f.state.cache[`${f.customer.id}:${f.customer.activeAppointmentId}`], f.state.checklist);
      assert.equal(f.state.requests.length, mode === "manual" ? 0 : 1);
      assert.equal(f.refs.invoiceReceiptsRef.current.size, 0);
      assert.equal(f.refs.pendingActionsRef.current.size, 0);
      assert.deepEqual(f.state.busy, [kind, null]);
      assert.match(f.state.messages.at(-1).message, mode === "manual" ? /Kézi számlázás készre jelölve/ : /SYNTHETIC-INVOICE/);
    }
  });

  test(`${mode} database failure leaves UI unchanged and a retry succeeds without duplicate issuance`, async () => {
    const f = fixture({ write: async (_op, count) => {
      if (count === 1) throw new TypeError("SYNTHETIC-DATABASE-FAILURE");
      return { error: null };
    } });
    const initial = f.state.checklist;
    await f.run(mode);
    assert.equal(f.state.checklist, initial);
    assert.deepEqual(f.state.uiCalls, []);
    assert.match(f.state.messages.at(-1).message, /SYNTHETIC-DATABASE-FAILURE/);
    assert.equal(f.state.messages.at(-1).tone, mode === "manual" ? "error" : "warning");
    assert.equal(f.refs.pendingActionsRef.current.size, 0);
    await f.run(mode);
    assert.equal(f.state.checklist.alinInvoice, true);
    assert.equal(f.state.writes.length, 2);
    assert.equal(f.state.requests.length, mode === "manual" ? 0 : 1);
    assert.equal(f.refs.invoiceReceiptsRef.current.size, 0);
    assert.equal(f.refs.pendingActionsRef.current.size, 0);
  });

  test(`${mode} queued React checklist updaters cannot overwrite a newer session`, async () => {
    const f = fixture({ queueUi: true });
    await f.run(mode);
    assert.equal(f.state.queued.length, 1);
    const expected = f.changeScope(scopeChanges[2][1]);
    f.flushUi();
    assertUnchangedScope(f, expected);
  });

  test(`${mode} pending completion stays locked across a session change and a new action works after release`, async () => {
    const gate = deferred();
    const f = fixture({ write: async (_op, count) => {
      if (count === 1) await gate.promise;
      return { error: null };
    } });
    const oldAction = f.run(mode);
    await f.waitForWrite(oldAction);
    f.changeScope(scopeChanges[2][1]);
    await f.run(mode);
    assert.equal(f.state.writes.length, 1);
    assert.equal(f.state.confirmations, 1);
    gate.resolve();
    await oldAction;
    assert.equal(f.refs.pendingActionsRef.current.size, 0);
    await f.run(mode);
    assert.equal(f.state.writes.length, 2);
    assert.equal(f.state.writes[1].args.p_customer_id, "current-customer");
    assert.equal(f.state.checklist.alinInvoice, true);
    assert.equal(f.refs.pendingActionsRef.current.size, 0);
  });
}

for (const result of ["success", "error"]) {
  test(`checklist toggle ${result} after a new session cannot publish old state or feedback`, async () => {
    const gate = deferred();
    const f = fixture({ write: async () => {
      await gate.promise;
      return { error: result === "error" ? { message: "OLD-TOGGLE-ERROR" } : null };
    } });
    const action = f.run("toggle");
    await f.waitForWrite(action);
    const expected = f.changeScope(scopeChanges[2][1]);
    gate.resolve();
    await action;
    assert.deepEqual(f.state.uiCalls, []);
    assertUnchangedScope(f, expected);
  });
}

test("automatic invoice waits for the real authenticatedFetch session lookup and stops after auth changes", async () => {
  const gate = deferred();
  const f = fixture({ realAuthenticatedFetch: true, session: async () => {
    await gate.promise;
    return { data: { session: { access_token: "synthetic-new-token", user: { id: "user-A" } } }, error: null };
  } });
  const action = f.run("automatic");
  await f.waitForSession(action);
  const expected = f.changeScope(scopeChanges[2][1]);
  gate.resolve();
  await action;
  assert.equal(f.state.requests.length, 0);
  assert.equal(f.state.writes.length, 0);
  assertUnchangedScope(f, expected);
});

test("a mismatched session user stops invoice fetch even before auth refs receive the change", async () => {
  const f = fixture({ realAuthenticatedFetch: true, session: async () => ({
    data: { session: { access_token: "synthetic-other-token", user: { id: "user-B" } } }, error: null,
  }) });
  await f.run("automatic");
  assert.equal(f.refs.authUserIdRef.current, "user-A");
  assert.equal(f.state.requests.length, 0);
  assert.equal(f.state.writes.length, 0);
  assert.deepEqual(f.state.uiCalls, []);
  assert.equal(f.refs.invoiceReceiptsRef.current.size, 0);
  assert.equal(f.refs.pendingActionsRef.current.size, 0);
  assert.equal(f.state.messages.at(-1).tone, "error");
});

test("same-session automatic invoice uses authenticatedFetch and persists the returned receipt", async () => {
  const f = fixture({ realAuthenticatedFetch: true });
  await f.run("automatic");
  assert.equal(f.state.requests.length, 1);
  assert.equal(f.state.requests[0].headers.get("Authorization"), "Bearer synthetic-token");
  assert.equal(f.state.requests[0].body.workspaceId, "workspace-A");
  assert.equal(f.state.writes.length, 1);
  assert.equal(f.state.checklist.alinInvoice, true);
  assert.equal(f.refs.pendingActionsRef.current.size, 0);
});
