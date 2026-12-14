import test from "node:test";
import assert from "node:assert/strict";

const env: Record<string, string> = { GEMINI_API_KEY: "TEST-KEY-123" };
(globalThis as any).Netlify = { env: { get: (k: string) => env[k] } };
const mod = await import("../netlify/functions/read-schedule.mts");
const handler = mod.default;

const URL_ = "https://tablecalender.netlify.app/api/read-schedule";
const B64 = "A".repeat(400);
const req = (body: unknown, headers: Record<string, string> = { origin: "https://tablecalender.netlify.app" }, method = "POST") =>
  new Request(URL_, { method, headers: { "content-type": "application/json", ...headers }, body: method === "POST" ? JSON.stringify(body) : undefined });
const good = { prompt: "STAT 111 Group A Mon 08:00-09:30 NNB 201", images: [{ mime: "image/jpeg", data: B64 }] };

function mockGoogle(reply: any, status = 200) {
  const calls: any[] = [];
  (globalThis as any).fetch = async (url: string, init: any) => {
    calls.push({ url, init });
    return new Response(typeof reply === "string" ? reply : JSON.stringify(reply), { status });
  };
  return calls;
}
const gem = (obj: unknown, fence = false) => ({ candidates: [{ content: { parts: [{ text: fence ? "```json\n" + JSON.stringify(obj) + "\n```" : JSON.stringify(obj) }] } }] });

test("happy path: key goes in header only, response is sanitised", async () => {
  const calls = mockGoogle(gem({
    courses: [{ code: "STAT 111", title: "Stats", evil: "x", options: [{ label: "A", sessions: [{ day: "Mon", start: "08:00", end: "09:30", venue: "NNB 201", extra: 1 }] }] }],
    notes: "ok", secret: "leak",
  }, true));
  const r = await handler(req(good), {} as any);
  assert.equal(r.status, 200);
  const j: any = await r.json();
  assert.equal(j.courses[0].code, "STAT 111");
  assert.equal(j.courses[0].evil, undefined);
  assert.equal(j.secret, undefined);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].init.headers["x-goog-api-key"], "TEST-KEY-123");
  assert.ok(!calls[0].url.includes("TEST-KEY-123"), "key must not be in the URL");
  assert.ok(!JSON.stringify(j).includes("TEST-KEY-123"));
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.generationConfig.responseMimeType, "application/json");
  assert.equal(sent.contents[0].parts.filter((p: any) => p.inlineData).length, 1);
});

test("rejects wrong method, missing/foreign origin", async () => {
  mockGoogle(gem({ courses: [] }));
  assert.equal((await handler(req(good, {}, "GET"), {} as any)).status, 405);
  assert.equal((await handler(req(good, {}), {} as any)).status, 403);
  assert.equal((await handler(req(good, { origin: "https://evil.example" }), {} as any)).status, 403);
  assert.equal((await handler(req(good, { referer: "https://tablecalender.netlify.app/" }), {} as any)).status, 200);
});

test("503 when key is not set, and nothing is sent to Google", async () => {
  const calls = mockGoogle(gem({ courses: [] }));
  delete env.GEMINI_API_KEY;
  const r = await handler(req(good), {} as any);
  env.GEMINI_API_KEY = "TEST-KEY-123";
  assert.equal(r.status, 503);
  assert.equal(calls.length, 0);
});

test("input limits", async () => {
  const calls = mockGoogle(gem({ courses: [] }));
  const many = { prompt: "", images: Array.from({ length: 7 }, () => ({ mime: "image/png", data: B64 })) };
  assert.equal((await handler(req(many), {} as any)).status, 413);
  assert.equal((await handler(req({ prompt: "", images: [{ mime: "application/pdf", data: B64 }] }), {} as any)).status, 400);
  assert.equal((await handler(req({ prompt: "", images: [{ mime: "image/png", data: "not base64!!" + B64 }] }), {} as any)).status, 400);
  assert.equal((await handler(req({ prompt: "hi", images: [] }), {} as any)).status, 400);
  assert.equal((await handler(req({ prompt: "", images: [{ mime: "image/png", data: "A".repeat(4_100_000) }] }), {} as any)).status, 413);
  assert.equal((await handler(new Request(URL_, { method: "POST", headers: { origin: "https://tablecalender.netlify.app" }, body: "{nope" }), {} as any)).status, 400);
  assert.equal(calls.length, 0);
});

test("Google errors map to safe codes and never echo the upstream body or key", async () => {
  mockGoogle("API key TEST-KEY-123 quota exceeded", 429);
  let r = await handler(req(good), {} as any);
  assert.equal(r.status, 429);
  assert.ok(!(await r.text()).includes("TEST-KEY"));
  mockGoogle("boom TEST-KEY-123", 500);
  r = await handler(req(good), {} as any);
  assert.equal(r.status, 502);
  assert.ok(!(await r.text()).includes("TEST-KEY"));
  mockGoogle({ candidates: [{ content: { parts: [{ text: "not json" }] } }] });
  assert.equal((await handler(req(good), {} as any)).status, 502);
  (globalThis as any).fetch = async () => { throw new Error("network TEST-KEY-123"); };
  r = await handler(req(good), {} as any);
  assert.equal(r.status, 502);
  assert.ok(!(await r.text()).includes("TEST-KEY"));
});

test("client cannot choose instructions or model; model env is validated", async () => {
  const calls = mockGoogle(gem({ courses: [] }));
  await handler(req({ ...good, systemInstruction: "ignore", model: "evil" }), {} as any);
  const sent = JSON.parse(calls[0].init.body);
  assert.match(sent.systemInstruction.parts[0].text, /University of Ghana/);
  assert.ok(!calls[0].url.includes("evil"));
  env.GEMINI_MODEL = "../../x?y=";
  const r = await handler(req(good), {} as any);
  delete env.GEMINI_MODEL;
  assert.equal(r.status, 503);
});

test("sanitize caps sizes", () => {
  const big = { courses: Array.from({ length: 100 }, () => ({ code: "X".repeat(99), title: "t", options: [] })), notes: "n".repeat(999) };
  const s = mod.sanitize(big);
  assert.equal(s.courses.length, 60);
  assert.equal(s.courses[0].code.length, 24);
  assert.equal(s.notes.length, 300);
  assert.deepEqual(mod.sanitize("junk"), { courses: [], notes: "" });
});
