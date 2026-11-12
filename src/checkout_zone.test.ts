import { strict as assert } from "node:assert";
import { InfraiDnsClient, publishCheckoutZone } from "./checkout_zone.js";

const calls: Array<{ path: string; method: string; body: Record<string, unknown> }> = [];
const fakeFetch: typeof fetch = async (input, init) => {
  const url = String(input);
  const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
  calls.push({ path: new URL(url).pathname, method: String(init?.method), body });
  const data = calls.length === 1 ? { zone_id: "zone-shop" } : { record_id: `record-${calls.length}` };
  return new Response(JSON.stringify({ ok: true, data, error: null, metadata: {} }), { status: 200 });
};

const result = await publishCheckoutZone(
  { domain: "shop.example", checkoutTarget: "checkout.example", receiptTarget: "receipts.example" },
  new InfraiDnsClient("test-key", fakeFetch),
  "order-42",
);

assert.equal(result.decision, "accepted");
assert.equal(result.zone_id, "zone-shop");
assert.equal(calls.length, 4);
assert.equal(calls[0].path, "/v1/dns/domain/add");
assert.equal(calls[1].body.zone_id, "zone-shop");
assert.equal(calls[2].body.priority, 10);
assert.equal(calls[3].body.record_type, "TXT");
console.log("checkout-zone decision test passed");
