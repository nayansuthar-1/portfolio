import assert from "node:assert/strict";
import leadHandler from "../api/audit-lead.js";
import auditHandler from "../api/audit.js";
import { signToken, siteUrl, verifyToken } from "../lib/audit-api.js";

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

assert.equal(siteUrl("example.com"), "https://example.com/");
assert.equal(siteUrl("javascript:alert(1)"), null);

const secret = "test-only-secret";
const token = signToken(secret);
assert.equal(verifyToken(token, secret), true);
assert.equal(verifyToken(`${token}x`, secret), false);

const original = Object.fromEntries(["SMTP_HOST", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM", "AUDIT_NOTIFY_EMAIL", "AUDIT_TOKEN_SECRET", "PAGESPEED_API_KEY"].map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
try {
  for (const key of Object.keys(original)) delete process.env[key];
  const unavailable = await leadHandler({ method: "POST", body: {} }, response());
  assert.equal(unavailable.code, 503);
  assert.match(unavailable.headers["Content-Type"], /application\/json/);
  assert.match(unavailable.body.error, /temporarily unavailable/);

  Object.assign(process.env, { SMTP_HOST: "smtp.example.com", SMTP_USER: "test", SMTP_PASSWORD: "test", SMTP_FROM: "test@example.com", AUDIT_NOTIFY_EMAIL: "test@example.com", AUDIT_TOKEN_SECRET: secret });
  const invalidLead = await leadHandler({ method: "POST", body: { name: "Test", email: "bad", company: "Test" } }, response());
  assert.equal(invalidLead.code, 400);

  const denied = await auditHandler({ method: "POST", body: { token: "bad", website: "example.com" } }, response());
  assert.equal(denied.code, 403);

  const requested = [];
  globalThis.fetch = async (url) => {
    requested.push(new URL(url).searchParams.get("strategy"));
    return { ok: true, json: async () => ({ lighthouseResult: { categories: { performance: { score: 0.9 }, accessibility: { score: 0.8 }, "best-practices": { score: 1 }, seo: { score: 0.95 } }, audits: {} } }) };
  };
  const report = await auditHandler({ method: "POST", body: { token, website: "example.com" } }, response());
  assert.equal(report.code, 200);
  assert.equal(report.body.url, "https://example.com/");
  assert.deepEqual(requested.sort(), ["desktop", "mobile"]);
  assert.equal(report.body.reports[0].scores.Performance, 90);
  assert.equal(report.headers["Cache-Control"], "no-store");
  console.log("Audit API validation, token, configuration, and report checks passed.");
} finally {
  globalThis.fetch = originalFetch;
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}
