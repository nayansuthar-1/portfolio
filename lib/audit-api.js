import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export function json(response, status, body) {
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "no-store");
  return response.status(status).json(body);
}

export function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max).replace(/[\r\n\0]/g, " ") : "";
}

export function siteUrl(value) {
  try {
    const raw = String(value || "").trim();
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function requestBody(request) {
  if (request.body && typeof request.body === "object") return request.body;
  try { return JSON.parse(request.body || ""); } catch { return null; }
}

function signature(payload, secret) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signToken(secret) {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 15 * 60_000, nonce: randomUUID() })).toString("base64url");
  return `${payload}.${signature(payload, secret)}`;
}

export function verifyToken(token, secret) {
  if (typeof token !== "string" || !secret) return false;
  const [payload, mac, extra] = token.split(".");
  if (!payload || !mac || extra) return false;
  const expected = Buffer.from(signature(payload, secret));
  const actual = Buffer.from(mac);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now();
  } catch { return false; }
}

export async function runPageSpeed(website, strategy, key) {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", website);
  endpoint.searchParams.set("strategy", strategy);
  for (const category of ["PERFORMANCE", "ACCESSIBILITY", "BEST_PRACTICES", "SEO"]) endpoint.searchParams.append("category", category);
  if (key) endpoint.searchParams.set("key", key);
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(50_000) });
  if (!response.ok) throw new Error(response.status === 429 ? "PageSpeed is busy. Please try again shortly." : "PageSpeed could not analyze this website.");
  const data = await response.json();
  const result = data.lighthouseResult;
  if (!result?.categories) throw new Error("PageSpeed returned an incomplete report.");
  const score = (name) => typeof result.categories[name]?.score === "number" ? Math.round(result.categories[name].score * 100) : null;
  const opportunities = Object.values(result.audits || {}).filter((item) => item?.details?.type === "opportunity" && item.score !== null && item.score < 0.9 && item.title).sort((a, b) => (b.details?.overallSavingsMs || 0) - (a.details?.overallSavingsMs || 0)).slice(0, 3).map((item) => item.title);
  return { strategy, scores: { Performance: score("performance"), Accessibility: score("accessibility"), "Best practices": score("best-practices"), SEO: score("seo") }, metrics: { lcp: result.audits?.["largest-contentful-paint"]?.displayValue, cls: result.audits?.["cumulative-layout-shift"]?.displayValue, tbt: result.audits?.["total-blocking-time"]?.displayValue }, opportunities };
}
