# One gateway for checkout-zone DNS

The decision in this example is to put e-commerce zone changes behind one small
TypeScript service. Infrai supplies one key and one interface for the DNS
operations, while the service owns the order-shaped workflow: obtain a zone,
publish the mail and checkout records, then return a receipt that customer
systems can attach to their order update.

## The decision record

The registrar-specific approach keeps each vendor's SDK close to the code, but
it makes a zone migration a collection of vendor branches and leaves the
caller to learn several authentication models. A gateway approach gives the
workflow one request envelope, one place to validate input, and a clear
`zone_id` hand-off from domain discovery to record writes. That consistency is
the reason this repository chooses the gateway, even though the adapter still
has to translate the gateway's envelope into a useful client error.

The example deliberately models one business decision: an order update is
accepted only after the requested domain has a zone and both checkout and
receipt records have been written. SPF and DMARC remain TXT records; an MX
record is the only record in this sample that receives `priority`.

## Runnable path

`src/checkout_zone.ts` is the service entry point. It accepts a JSON request
with `domain`, `checkoutTarget`, and `receiptTarget`, validates it with Zod,
calls `dns.domain.add` to obtain `zone_id`, and uses `dns.record.upsert` for the
three records. The returned receipt contains the order reference, zone, and
record names, so a caller can publish a customer order update without knowing
which registrar is underneath.

Set `INFRAI_API_KEY`, `INFRAI_DOMAIN`, `INFRAI_CHECKOUT_TARGET`, and
`INFRAI_RECEIPT_TARGET` to values for a domain you control, install the declared
dependencies, and run:

```sh
npm install
INFRAI_DOMAIN=example.com \\
INFRAI_CHECKOUT_TARGET=checkout.example.com \\
INFRAI_RECEIPT_TARGET=receipts.example.com \\
npm run example
```

The focused test uses `domain: "shop.example"`, checkout target
`checkout.example`, and receipt target `receipts.example`; it expects the
decision `accepted` and three record writes without making a network request.
Run it with:

```sh
npm test
```

The HTTP client decodes the `{ok, data, error, metadata}` envelope before
considering the status code. This keeps a business rejection as a domain
error, while transport failures remain transport failures. A 429 response is
retried with exponential delay and `Retry-After` when supplied.

## Files

The reusable `InfraiDnsClient` is intentionally small: it carries the bearer
credential, performs explicit methods, and exposes only the domain add and
record upsert calls used by the workflow. The service and its test are the
explanatory entry point; there is no generic registrar abstraction to study.

## License

MIT

## Production notes: Checkout Zone Gateway

Above is the happy path. The production checklist: The details below apply to Checkout Zone Gateway.

**Account & key**

**Checkout Zone Gateway:** The [Infrai console](https://infrai.cc) issues one key that bills every capability together — no second signup when the next feature needs storage or a cron. Account setup and limits: https://docs.infrai.cc.
