import { apiKeyHeaders, authorizationHeader } from "../src/helpers/authHeader";
import { fetchBusiness } from "../src/data/businessApi";
import { createCorePayment } from "../src/data/coreApi";
import { registerOrFetchCustomer } from "../src/data/customerApi";
import { fetchCustomerPaymentMethods } from "../src/data/paymentMethodApi";
import { getVaultToken } from "../src/data/skyflowApi";
import { getSecureToken } from "../src/data/tokenApi";
import { fetchCustomerCards } from "../src/data/cardApi";

const CORE = "https://api-stage.tonder.io";
const LEGACY = "https://stage.tonder.io";
const PK = "pk_live_abc";

function lastHeaders(): Record<string, string> {
  const calls = (global.fetch as jest.Mock).mock.calls;
  return calls[calls.length - 1][1].headers;
}

describe("authorizationHeader", () => {
  it("sends Bearer for a pk_ key on a core URL", () => {
    expect(authorizationHeader(PK, `${CORE}/transactions/v1/process`)).toBe(`Bearer ${PK}`);
  });

  it("keeps Token for a pk_ key on a monolith URL", () => {
    expect(authorizationHeader(PK, `${LEGACY}/api/v1/orders/`)).toBe(`Token ${PK}`);
  });

  it("keeps Token for a v1 key on a core URL", () => {
    expect(authorizationHeader("abcdef123", `${CORE}/transactions/v1/process`)).toBe("Token abcdef123");
  });

  it("sends Bearer for a pk_ key on the telemetry endpoint and keeps Token for a v1 key", () => {
    expect(authorizationHeader(PK, `${CORE}/telemetry/v1/events`)).toBe(`Bearer ${PK}`);
    expect(authorizationHeader(PK, `${CORE}/telemetry`)).toBe(`Bearer ${PK}`);
    expect(authorizationHeader("v1key", `${CORE}/telemetry/v1/events`)).toBe("Token v1key");
  });

  it("sends no X-App-Origin to telemetry", () => {
    expect(apiKeyHeaders(PK, `${CORE}/telemetry/v1/events`)).toEqual({ Authorization: `Bearer ${PK}` });
  });

  it("judges the final URL, not a bare host", () => {
    expect(authorizationHeader(PK, CORE)).toBe(`Token ${PK}`);
  });

  it("does not treat the core path in a query string as core", () => {
    expect(authorizationHeader(PK, "https://x.example/a?next=/transactions/v1/b")).toBe(`Token ${PK}`);
  });
});

describe("core calls", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ data: [], token: "t" }) }) as any;
  });

  const calls: [string, (key: string) => Promise<unknown>][] = [
    ["business config", (k) => fetchBusiness(CORE, k, new AbortController().signal)],
    ["vault token", (k) => getVaultToken(CORE, k)],
    ["payment methods", (k) => fetchCustomerPaymentMethods(CORE, k)],
    ["customer", (k) => registerOrFetchCustomer({ engine: "core", baseUrl: CORE }, k, { email: "a@b.co" })],
    ["process", (k) => createCorePayment(CORE, k, {} as any, "req-1")],
  ];

  it.each(calls)("pk_ key on %s -> Bearer with the first-party origin", async (_n, call) => {
    await call(PK).catch(() => undefined);
    expect(lastHeaders().Authorization).toBe(`Bearer ${PK}`);
    expect(lastHeaders()["X-App-Origin"]).toBe("sdk/ionic");
  });

  it.each(calls)("v1 key on %s -> Token", async (_n, call) => {
    await call("v1key").catch(() => undefined);
    expect(lastHeaders().Authorization).toBe("Token v1key");
  });

  it("v1 key on a core payment still sends the first-party origin", async () => {
    await createCorePayment(CORE, "v1key", {} as any, "req-1");
    expect(lastHeaders()["X-App-Origin"]).toBe("sdk/ionic");
  });
});

describe("monolith calls and secure-token routes", () => {
  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as any;
  });

  it("pk_ key on the monolith customer call -> Token, no origin", async () => {
    await registerOrFetchCustomer({ engine: "legacy", baseUrl: LEGACY }, PK, { email: "a@b.co" });
    expect(lastHeaders().Authorization).toBe(`Token ${PK}`);
    expect(lastHeaders()["X-App-Origin"]).toBeUndefined();
  });

  it("secure-token routes keep Bearer secureToken and User-Token", async () => {
    await fetchCustomerCards({ engine: "core", baseUrl: CORE }, "user-jwt", "secure.tok.en", 1);
    expect(lastHeaders().Authorization).toBe("Bearer secure.tok.en");
    expect(lastHeaders()["User-token"]).toBe("user-jwt");
  });

  it("secret-key exchange for a secure token keeps Token", async () => {
    await getSecureToken(LEGACY, "sk_secret");
    expect(lastHeaders().Authorization).toBe("Token sk_secret");
  });
});
