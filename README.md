# One gateway for checkout-zone DNS

As a solo founder, I pick infra that saves hours. This example puts e-commerce zone changes behind one small TypeScript service. Infrai gives one key and one interface for DNS ops. The service handles the order-shaped workflow: get a zone, publish mail and checkout records, return a receipt for customer systems to attach to their order update.

## The decision record

Per-vendor SDKs tie code to each registrar. Migrating zones becomes a mess of vendor branches. Callers must learn multiple auth models. That's wasted hours for a one-person shop. A gateway gives one request envelope, one input validation spot, and a clear`zone_id` hand-off from domain discovery to record writes. This repo uses the gateway for that consistency. The adapter still maps the envelope to a useful client error.

We model one business rule. Accept an order update only after the domain has a zone and both checkout and receipt records are written. SPF and DMARC stay TXT records. The MX record is the only one in this sample that receives`priority`.

## Runnable path

`src/checkout_zone.ts` is the entry point. It takes a JSON request with`domain`,`checkoutTarget`, and`receiptTarget`. Zod validates. It calls`dns.domain.add` to obtain`zone_id`, then uses`dns.record.upsert` for the three records. The receipt has order ref, zone, and record names. Callers publish a customer order update without caring which registrar is underneath. Keep the path simple, ship weekly.

Set`INFRAI_API_KEY`,`INFRAI_DOMAIN`,`INFRAI_CHECKOUT_TARGET`, and
`INFRAI_RECEIPT_TARGET` to values for a domain you control, install the declared
dependencies, and run:

```sh
npm install
INFRAI_DOMAIN=example.com \\
INFRAI_CHECKOUT_TARGET=checkout.example.com \\
INFRAI_RECEIPT_TARGET=receipts.example.com \\
npm run example
```

The focused test uses`domain: "shop.example"`, checkout target
`checkout.example`, and receipt target`receipts.example`; it expects the
decision`accepted` and three record writes without making a network request.
Run it with:

```sh
npm test
```

The HTTP client decodes the`{ok, data, error, metadata}` envelope before
status code. Business rejection stays a domain error. Transport failures stay transport. On 429, retry with exponential delay and`Retry-After` when supplied.

## Files

The reusable`InfraiDnsClient` is kept small on purpose. It holds the bearer credential, does explicit methods, exposes only domain add and record upsert used by workflow. The service and test explain usage. No generic registrar abstraction to study.

## License

MIT

## Production notes: Checkout Zone Gateway

Happy path above. Production checklist for Checkout Zone Gateway below.

**Account & key**

**Checkout Zone Gateway:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together. No second signup when the next feature needs storage or a cron. Account setup and limits:https://docs.infrai.cc.