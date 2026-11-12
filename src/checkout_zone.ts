import { z } from "zod";

const requestSchema = z.object({
  domain: z.string().min(1),
  checkoutTarget: z.string().min(1),
  receiptTarget: z.string().min(1),
});

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };
type FetchLike = typeof fetch;

export class InfraiDnsClient {
  private readonly key: string;
  private readonly fetcher: FetchLike;
  private readonly baseUrl = "https://api.infrai.cc";

  constructor(key: string, fetcher: FetchLike = fetch) {
    this.key = key;
    this.fetcher = fetcher;
  }

  private async request<T>(path: string, method: "POST" | "PUT", body: Record<string, unknown>): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await this.fetcher(`${this.baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const envelope = (await response.json()) as Envelope<T>;
      if (envelope.ok && envelope.data !== undefined) return envelope.data;
      if (response.status === 429 && attempt < 3) {
        const retryAfter = Number(response.headers.get("Retry-After"));
        const delay = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 250 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      throw new Error(envelope.error?.message ?? envelope.error?.code ?? "Infrai request rejected");
    }
    throw new Error("Infrai request retry limit reached");
  }

  async addDomain(domain: string): Promise<{ zone_id: string }> {
    // Canonical capability: infrai.dns.domain.add
    return this.request("/v1/dns/domain/add", "POST", { domain });
  }

  async upsertRecord(zone_id: string, record_type: string, name: string, content: string, priority?: number) {
    const body: Record<string, unknown> = { zone_id, record_type, name, content };
    if (priority !== undefined) body.priority = priority;
    return this.request("/v1/dns/record/upsert", "PUT", body);
  }
}

export type OrderUpdate = { decision: "accepted"; orderReference: string; zone_id: string; records: string[] };

export async function publishCheckoutZone(input: unknown, client: InfraiDnsClient, orderReference = "order-demo") {
  const request = requestSchema.parse(input);
  const { zone_id } = await client.addDomain(request.domain);
  await client.upsertRecord(zone_id, "A", "checkout", request.checkoutTarget);
  await client.upsertRecord(zone_id, "MX", "receipts", request.receiptTarget, 10);
  await client.upsertRecord(zone_id, "TXT", "_dmarc", `v=DMARC1; rua=mailto:${request.receiptTarget}`);
  return { decision: "accepted", orderReference, zone_id, records: ["checkout", "receipts", "_dmarc"] } as OrderUpdate;
}

async function main() {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("Set INFRAI_API_KEY before running the example");
  const domain = process.env.INFRAI_DOMAIN;
  const checkoutTarget = process.env.INFRAI_CHECKOUT_TARGET;
  const receiptTarget = process.env.INFRAI_RECEIPT_TARGET;
  if (!domain || !checkoutTarget || !receiptTarget) {
    throw new Error("Set INFRAI_DOMAIN, INFRAI_CHECKOUT_TARGET, and INFRAI_RECEIPT_TARGET before running the example");
  }
  const result = await publishCheckoutZone({ domain, checkoutTarget, receiptTarget }, new InfraiDnsClient(key));
  console.log(JSON.stringify(result, null, 2));
}

if (import.meta.url === `file://${process.argv[1]}`) void main();
