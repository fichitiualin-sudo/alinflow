const test = require("node:test");
const assert = require("node:assert/strict");
const { harness, noop } = require("./helpers.cjs");
const stamp = "2026-12-19T10:20:00Z";
const own = { workspace_id: "workspace", id: "customer", name: "Synthetic", last_phone_call_at: stamp };
const offer = { customer_id: own.id, workspace_id: "workspace", issued_at: stamp, sent_at: stamp, recipient: "test@example.invalid",
  pricing_mode: "bundle", total_amount: 250000, items: [{ name: "Synthetic A & B", quantity: 1, unitPrice: 250000, hidden: "ignore-this" }],
  provider_key: "ignore-this", provider_id: "ignore-this", email_payload: "ignore-this" };
const calls = [{ id: "call", kind: "initiated", occurredAt: stamp, recordedAt: stamp, actorName: "Synthetic team" }];
function fixture(rows, phone = calls) {
  const ops = [];
  const supabase = {
    from(table) {
      const op = { table, filters: {} };
      ops.push(op);
      return {
        select(fields) { op.fields = fields; return this; },
        eq(key, value) { op.filters[key] = value; return this; },
        not(key, operator, value) { op.not = [key, operator, value]; return this; },
        order() { return this; },
        range(from) { return rows instanceof Error ? Promise.resolve({ error: rows }) : Promise.resolve({ data: rows.slice(from, from + 2) }); },
      };
    },
    async rpc(name, args) {
      ops.push({ name, args });
      return phone instanceof Error ? { error: phone } : { data: phone };
    },
  };
  const h = harness({}, { "@/lib/supabase": { supabase } });
  return { h, ops, ...h.load("src/lib/alinflow/document-history-export.ts"), ...h.load("src/lib/alinflow/spreadsheet-export.ts") };
}
test("history export pages all three sends into distinct rows, preserves zero and separates alternatives without exposing provider secrets", async () => {
  const f = fixture([{ ...offer, id: "first" }, { ...offer, id: "second", pricing_mode: "alternatives", total_amount: 1900000 }, { ...offer, id: "third", total_amount: 0 }]);
  const history = await f.exportHistorySheets("workspace", [own, { ...own, id: "other", last_phone_call_at: null }], { quotes: true, calls: true }, noop);
  assert.equal(history.length, 2);
  assert.deepEqual(Array.from(history[0].rows, row => row.gross), [250000, null, 0]);
  assert.equal(history[1].rows.length, 1);
  assert.equal(history[1].rows[0].kind, "Hívásindítás");
  assert.equal(f.ops.filter(op => op.name === "list_customer_phone_calls").length, 1);
  for (const op of f.ops.filter(op => op.table)) {
    assert.equal(op.table, "quote_delivery_history");
    assert.equal(op.filters.workspace_id, "workspace");
    assert.deepEqual(op.not, ["sent_at", "is", null]);
    assert.doesNotMatch(op.fields, /\*|provider|payload/);
  }
  const sheets = [{ name: "Összefoglaló", columns: [{ key: "count", label: "Darabszám" }], rows: [{ name: "Previous", count: 7 }] }];
  f.appendHistorySheets(sheets, history);
  assert.deepEqual(sheets[0].rows.map(row => row.count), [7, 3, 1]);
  const xml = f.buildSpreadsheetWorkbook(sheets);
  assert.match(xml, /Synthetic A &amp; B/);
  assert.doesNotMatch(xml, /ignore-this|1900000|provider_key|email_payload/);
});
test("history sheets are opt-in and unavailable scopes and failures never silently produce a false empty worksheet", async () => {
  const f = fixture([]);
  assert.equal((await f.exportHistorySheets("workspace", [own], { calls: false, quotes: false }, noop)).length, 0);
  assert.equal(f.ops.length, 0);
  const history = { calls: true, quotes: true };
  await assert.rejects(() => f.exportHistorySheets("other", [own], history, noop), /munkaterület/);
  assert.equal(f.ops.length, 0);
  await assert.rejects(() => fixture([{ ...offer, id: "one", workspace_id: "other" }]).exportHistorySheets("workspace", [own], history, noop));
  await assert.rejects(() => fixture(Error("unavailable")).exportHistorySheets("workspace", [own], history, noop), /nem érhető el/);
  await assert.rejects(() => fixture([], Error("unavailable")).exportHistorySheets("workspace", [own], history, noop));
  let counter = 0;
  await assert.rejects(() => f.exportHistorySheets("workspace", [own], history, () => {
    if (++counter === 3) throw Error("changed session");
  }), /changed session/);
  assert.equal(f.ops.some(op => op.name === "list_customer_phone_calls"), false);
});
test("default export retains the ten original sheets and switching workspace cancels the download", async () => {
  for (const switchScope of [false, true]) {
    const f = fixture([]);
    let workspace = "workspace";
    const downloads = [];
    const exports = f.h.functions(["exportAllDocumentData"], {
      user: { id: "user" }, documentExportBusy: false, setDocumentExportBusy: noop, setMessage: noop,
      currentWorkspaceId: () => workspace, authUserIdRef: { current: "user" }, authLoadGenerationRef: { current: 1 },
      documentExportScope: { current: 0 }, todayIso: () => "2026-12-19", compatibleAppointmentRows: () => [],
      fetchAllExportRows: async () => [], fetchOptionalExportRows: async () => [], appendHistorySheets: f.appendHistorySheets,
      downloadSpreadsheetWorkbook: (filename, sheets) => downloads.push({ filename, sheets }),
    });
    const running = exports.exportAllDocumentData();
    if (switchScope) workspace = "other";
    await running;
    assert.equal(downloads.length, switchScope ? 0 : 1);
    if (!switchScope) {
      assert.equal(downloads[0].sheets.length, 10);
      assert.equal(downloads[0].sheets[0].rows.length, 9);
      assert.equal(downloads[0].filename, "alinflow_teljes_export_2026-12-19.xls");
    }
  }
});
