const { test } = require("node:test");
const assert = require("node:assert/strict");
const { harness } = require("./helpers.cjs");

const id = "00112233-0000-4000-8000-000000000001";
const provider = "00112233-0000-4000-8000-000000000002";
const to = "minta@example.invalid";
const stamp = "2026-12-19T10:00:00Z";
const archive = { id, customer_id: "c1", sent_at: stamp, recipient: to, total_amount: 235000,
  quote_id: null, appointment_id: null, pricing_mode: "bundle", items: [{ name: "Teszt", quantity: 1, unitPrice: 235000 }] };

function quoteFixture(read) {
  const calls = [];
  const supabase = { from(table) {
    const call = { table, filters: {}, order: [] };
    calls.push(call);
    return {
      select(fields, options) { Object.assign(call, { fields, options }); return this; },
      eq(key, value) { call.filters[key] = value; return this; },
      in(key, value) { call.filters[key] = value; return this; },
      not(...args) { call.not = args; return this; },
      order(field) { call.order.push(field); return this; },
      range(from, end) { call.range = [from, end]; return read(call); },
      maybeSingle() { return read(call); },
    };
  } };
  const h = harness({}, { react: {}, "react/jsx-runtime": require("react/jsx-runtime"), "@/lib/supabase": { supabase } });
  return { calls, ...h.load("src/lib/alinflow/quote-documents.ts"), ...h.load("src/components/alinflow/QuoteHistory.tsx"),
    ...h.load("src/components/alinflow/QuoteDeliveryStatus.tsx") };
}

test("ten visible customers use two scoped queries and documents do not cross customers", async () => {
  const ids = Array.from({ length: 10 }, (_, n) => "c" + n);
  const f = quoteFixture(({ table }) => {
    const data = [...ids, "outside"].map(customer_id => table === "quotes"
      ? { id: "q" + customer_id, customer_id, total_amount: 1, quote_items: [] }
      : { ...archive, id: "d" + customer_id, customer_id });
    return { data, count: data.length };
  });
  const result = await f.loadQuoteDocumentPage("ws", ids);
  assert.equal(result.size, 10);
  assert.equal(f.calls.length, 2);
  for (const call of f.calls) {
    assert.equal(call.filters.workspace_id, "ws");
    assert.deepEqual([...call.filters.customer_id], ids);
    assert.equal(call.options.count, "exact");
    assert.doesNotMatch(call.fields, /email_payload|provider_/);
  }
  assert.equal(f.calls[1].filters["quote_items.workspace_id"], "ws");
  for (const customerId of ids) {
    const data = result.get(customerId);
    assert.deepEqual(Array.from(data.sent, s => s.id), ["d" + customerId]);
    assert.deepEqual(Array.from(data.saved, s => s.id), ["q" + customerId]);
  }
  await f.loadQuoteDocumentPage("ws", []);
  assert.equal(f.calls.length, 2);
});

test("global send history includes independent versions for a customer with a survey, regardless of lead status", async () => {
  const rows = [1, 2, 3].map(n => ({ ...archive, id: "send-" + n }));
  const f = quoteFixture(call => {
    if (!call.range) return { data: archive };
    return { data: rows.slice(call.range[0], call.range[0] + 2) };
  });
  const deliveries = await f.loadOutgoingQuotes("ws");
  assert.doesNotMatch(f.calls[0].fields, /items|email_payload|provider_/);
  assert.equal(f.calls[0].filters.workspace_id, "ws");
  assert.deepEqual(f.calls[0].not, ["sent_at", "is", null]);
  const customers = [{ id: "c1", name: "Minta József", appointmentType: "survey", status: "Lezárva" }];
  assert.equal(f.filterOutgoingQuotes(deliveries, customers, "jozsef").length, 3);
  assert.equal(f.filterOutgoingQuotes(deliveries, customers, to).length, 3);
  assert.equal(f.filterOutgoingQuotes(deliveries, [], "").length, 0);
  const version = await f.loadArchivedVersion("ws", "c1", id);
  assert.equal(version.total, 235000);
  assert.deepEqual(f.calls.at(-1).filters, { workspace_id: "ws", customer_id: "c1", id });
  await assert.rejects(() => f.loadArchivedVersion("ws", "c2", id));
  await assert.rejects(() => f.loadArchivedVersion("ws", "c1", provider));
});

test("provider acceptance, delayed mail, bounces and delivery have distinct labels", () => {
  const f = quoteFixture(() => assert.fail());
  assert.equal(f.deliveryStatus("sent").label, "Átadva a levélküldőnek");
  assert.equal(f.deliveryStatus("unverified").label, f.deliveryStatus().label);
  assert.equal(f.deliveryStatus("bounced").label, "Visszapattant");
  assert.equal(f.deliveryStatus("delivered").label, "Kézbesítve");
  assert.equal(f.deliveryStatus("delivery_delayed").label, "Késik a kézbesítés");
  assert.equal(f.deliveryStatus("failed").problem, true);
});

function providerFixture({ visible = true, found = true, result = { id: provider, to: [to], last_event: "delivered" } } = {}) {
  const reads = [], requests = [];
  function client(privileged) {
    return { from(table) {
      const row = { filters: {}, table, privileged };
      reads.push(row);
      return {
        select(fields) { row.fields = fields; return this; },
        eq(key, value) { row.filters[key] = value; return this; },
        not(...args) { row.not = args; return this; },
        maybeSingle() { return { data: privileged ? found ? { provider_id: provider, recipient: to } : null : visible ? { id } : null }; },
      };
    } };
  }
  class ApiError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
  const route = harness({
    AbortSignal, process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_ROLE_KEY: "test-server", RESEND_API_KEY: "test-provider" } },
    fetch: async (url, opts) => { requests.push({ url, opts }); return Response.json({ ...result, html: "raw content" }); },
  }, {
    "@supabase/supabase-js": { createClient: () => client(true) },
    "@/lib/alinflow/server-auth": {
      ApiError, apiErrorResponse: error => Response.json({ error: error.message }, { status: error.status }),
      authorizeCustomerRequest: async request => {
        if (!request.headers.get("authorization")) throw new ApiError("no access", 401);
        return { workspaceId: "authorized", client: client(false) };
      },
    },
  }).load("src/app/api/quote-delivery-status/route.ts");
  function run(authorized = true) {
    return route.POST(new Request("https://example.invalid/api/quote-delivery-status", {
      method: "POST", headers: authorized ? { authorization: "Bearer mock" } : {},
      body: JSON.stringify({ deliveryId: id, customer: { id: "c1" }, providerId: "ignored", workspaceId: "untrusted" }),
    }));
  }
  return { reads, requests, run };
}

test("delivery status verifies RLS before the server-only lookup and never accepts a caller's provider id or returns the message", async () => {
  const f = providerFixture();
  const response = await f.run();
  assert.deepEqual(await response.json(), { ok: true, event: "delivered" });
  assert.equal(f.reads.length, 2);
  for (const read of f.reads) {
    assert.equal(read.table, "quote_delivery_history");
    assert.deepEqual(read.filters, { workspace_id: "authorized", customer_id: "c1", id });
    assert.deepEqual(read.not, ["sent_at", "is", null]);
  }
  assert.equal(f.reads[0].privileged, false);
  assert.equal(f.reads[0].fields, "id");
  assert.equal(f.reads[1].privileged, true);
  assert.equal(f.requests.length, 1);
  assert.equal(f.requests[0].url, "https://api.resend.com/emails/" + provider);
  assert.equal(f.requests[0].opts.method, "GET");
  assert.equal(f.requests[0].opts.redirect, "error");
});

test("unauthorized, mismatched and unavailable delivery states do not return a false confirmation", async () => {
  const unauth = providerFixture();
  assert.equal((await unauth.run(false)).status, 401);
  assert.equal(unauth.reads.length, 0);
  const denied = providerFixture({ visible: false });
  assert.equal((await denied.run()).status, 403);
  assert.equal(denied.reads.length, 1);
  assert.equal(denied.requests.length, 0);
  const missing = providerFixture({ found: false });
  assert.equal((await missing.run()).status, 409);
  assert.equal(missing.requests.length, 0);
  for (const result of [{ id, to: [to], last_event: "delivered" }, { id: provider, to: ["other"], last_event: "delivered" },
    { id: provider, to: [to], last_event: "unknown" }]) {
    const response = await providerFixture({ result }).run();
    assert.equal(response.status, 502);
    assert.equal((await response.json()).event, undefined);
  }
});
