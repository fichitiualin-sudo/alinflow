const { test } = require("node:test");
const assert = require("node:assert/strict");
const { harness } = require("./helpers.cjs");

const { lastIntegrationSuccess } = harness().load("src/lib/alinflow/integration-health.ts");

for (const table of ["google_contacts_links", "google_calendar_sync_queue"]) {
  test(table + " returns the most recent successful timestamp in the authorized workspace, never the latest attempt", async () => {
    const when = "2026-12-17T10:00:00Z";
    let result = { data: { last_synced_at: when, last_error: "Not returned" } };
    const client = {
      from(source) { assert.equal(source, table); return this; },
      select(field) { assert.equal(field, "last_synced_at"); return this; },
      eq(key, value) { assert.equal(key, "workspace_id"); assert.equal(value, "ws"); return this; },
      order(field, options) { assert.equal(field, "last_synced_at"); assert.deepEqual({ ...options }, { ascending: false, nullsFirst: false }); return this; },
      limit(size) { assert.equal(size, 1); return this; },
      maybeSingle() { return result; },
    };
    assert.equal(await lastIntegrationSuccess(client, "ws", table), when);
    result = { data: null, error: null };
    assert.equal(await lastIntegrationSuccess(client, "ws", table), null);
    result = { data: null, error: Error("offline") };
    assert.equal(await lastIntegrationSuccess(client, "ws", table), undefined);
    result = { data: { last_synced_at: "invalid" } };
    assert.equal(await lastIntegrationSuccess(client, "ws", table), undefined);
  });
}
