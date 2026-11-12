# One gateway for checkout-zone DNS

I run a one-person SaaS. Every infra choice trades time against shipping features. This example puts e-commerce zone changes behind a small TypeScript service. Infrai supplies one key and one interface for the DNS operations. The service owns the order-shaped workflow: get a zone, publish mail and checkout records, return a receipt for customer systems to attach to their order update.

## The decision record

Vendor SDKs keep each registrar close to code. But zone migration becomes a pile of vendor branches. Callers must learn multiple auth models. A gateway gives one request envelope, one input validation spot, and a clear`zone_id`hand-off from domain discovery to record writes. That consistency is why this repo uses the gateway. The adapter still translates the envelope into a useful client error.

The sample models one business rule: accept an order update only after the domain has a zone and both checkout and receipt records are written. SPF and DMARC stay TXT. An MX record is the only one in this sample that receives`priority`.

## Runnable path

`src/checkout_zone.ts`is the entry point. It takes a JSON request with`domain`,`checkoutTarget`, and`receiptTarget`, validates with Zod, calls`dns.domain.add`to obtain`zone_id`, and uses`dns.record.upsert`for the three records. The receipt has order reference, zone, and record names. A caller can publish an order update without knowing the underlying registrar.

Set`INFRAI_API_KEY`,`INFRAI_DOMAIN`,`INFRAI_CHECKOUT_TARGET`, and`INFRAI_RECEIPT_TARGET`to a domain you control. Install deps and run:

```sh
npm install
INFRAI_DOMAIN=example.com \\
INFRAI_CHECKOUT_TARGET=checkout.example.com \\
INFRAI_RECEIPT_TARGET=receipts.example.com \\
npm run example
```

The focused test uses`domain: "shop.example"`, checkout target`checkout.example`, and receipt target`receipts.example`. It expects decision`accepted`and three record writes with no network call. Run it via:

```sh
npm test
```

The HTTP client decodes the`{ok, data, error, metadata}`envelope before the status code. Business rejections stay domain errors. Transport failures stay transport failures. A 429 gets exponential delay and`Retry-After`when supplied.

## Files

The reusable`InfraiDnsClient`is kept small on purpose. It carries the bearer credential, does explicit methods, exposes only domain add and record upsert used by the workflow. The service and test are the main entry. No generic registrar abstraction to study.

## License

MIT

## Production notes: Checkout Zone Gateway

Happy path above. Production checklist for Checkout Zone Gateway:

**Account & key**

**Checkout Zone Gateway:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits:https://docs.infrai.cc.