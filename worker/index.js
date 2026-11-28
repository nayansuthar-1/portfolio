import { connect } from "cloudflare:sockets";

const ASSETS = __ASSETS__;
const types = { html: "text/html", css: "text/css", js: "text/javascript", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", woff: "font/woff", woff2: "font/woff2", ico: "image/x-icon" };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const clean = (value, max) => typeof value === "string" ? value.trim().slice(0, max).replace(/[\r\n\0]/g, " ") : "";

function siteUrl(value) {
  try {
    const raw = String(value || "").trim();
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.href;
  } catch { return null; }
}
const b64url = (text) => btoa(text).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const unb64url = (text) => atob(text.replaceAll("-", "+").replaceAll("_", "/"));
async function sign(payload, secret) {
  const data = b64url(JSON.stringify(payload));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return `${data}.${b64url(String.fromCharCode(...new Uint8Array(mac)))}`;
}
async function verify(token, secret) {
  try {
    const [data, sig] = token.split(".");
    if (!data || !sig) return false;
    const expected = await sign(JSON.parse(unb64url(data)), secret);
    return expected === token && JSON.parse(unb64url(data)).exp > Date.now();
  } catch { return false; }
}

async function sendMail(env, lead) {
  const socket = connect({ hostname: env.SMTP_HOST, port: Number(env.SMTP_PORT || 465) }, { secureTransport: "on" });
  await socket.opened;
  const reader = socket.readable.getReader();
  const writer = socket.writable.getWriter();
  const decoder = new TextDecoder();
  let buffer = "";
  async function reply() {
    while (true) {
      const end = buffer.indexOf("\n");
      if (end >= 0) {
        const line = buffer.slice(0, end + 1).trim();
        buffer = buffer.slice(end + 1);
        if (/^\d{3} /.test(line)) return Number(line.slice(0, 3));
        continue;
      }
      const next = await reader.read();
      if (next.done) throw new Error("SMTP connection closed");
      buffer += decoder.decode(next.value, { stream: true });
    }
  }
  async function command(line, code) {
    await writer.write(new TextEncoder().encode(line + "\r\n"));
    const received = await reply();
    if (received !== code) throw new Error(`SMTP response ${received}`);
  }
  try {
    if (await reply() !== 220) throw new Error("SMTP greeting failed");
    await command("EHLO portfolio.local", 250);
    await command("AUTH LOGIN", 334);
    await command(btoa(env.SMTP_USER), 334);
    await command(btoa(env.SMTP_PASSWORD), 235);
    await command(`MAIL FROM:<${env.SMTP_FROM}>`, 250);
    await command(`RCPT TO:<${env.AUDIT_NOTIFY_EMAIL}>`, 250);
    await command("DATA", 354);
    const body = `New free website audit lead\r\n\r\nName: ${lead.name}\r\nEmail: ${lead.email}\r\nCompany: ${lead.company}\r\nWebsite: ${lead.website || "Not provided"}\r\nSubmitted: ${new Date().toISOString()}`;
    await command(`From: ${env.SMTP_FROM}\r\nTo: ${env.AUDIT_NOTIFY_EMAIL}\r\nSubject: New website audit lead\r\nReply-To: ${lead.email}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${body}\r\n.`, 250);
    await command("QUIT", 221);
  } finally { reader.releaseLock(); writer.releaseLock(); socket.close(); }
}

async function runPageSpeed(website, strategy, key) {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", website);
  endpoint.searchParams.set("strategy", strategy);
  for (const category of ["PERFORMANCE", "ACCESSIBILITY", "BEST_PRACTICES", "SEO"]) endpoint.searchParams.append("category", category);
  if (key) endpoint.searchParams.set("key", key);
  const response = await fetch(endpoint, { signal: AbortSignal.timeout(90000) });
  if (!response.ok) throw new Error(response.status === 429 ? "PageSpeed is busy. Please try again shortly." : "PageSpeed could not analyze this website.");
  const data = await response.json();
  const result = data.lighthouseResult;
  if (!result?.categories) throw new Error("PageSpeed returned an incomplete report.");
  const score = (name) => typeof result.categories[name]?.score === "number" ? Math.round(result.categories[name].score * 100) : null;
  const opportunities = Object.values(result.audits || {}).filter((item) => item?.details?.type === "opportunity" && item.score !== null && item.score < 0.9 && item.title).sort((a, b) => (b.details?.overallSavingsMs || 0) - (a.details?.overallSavingsMs || 0)).slice(0, 3).map((item) => item.title);
  return { strategy, scores: { Performance: score("performance"), Accessibility: score("accessibility"), "Best practices": score("best-practices"), SEO: score("seo") }, metrics: { lcp: result.audits?.["largest-contentful-paint"]?.displayValue, cls: result.audits?.["cumulative-layout-shift"]?.displayValue, tbt: result.audits?.["total-blocking-time"]?.displayValue }, opportunities };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/audit-lead" && request.method === "POST") {
      if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD || !env.SMTP_FROM || !env.AUDIT_NOTIFY_EMAIL || !env.AUDIT_TOKEN_SECRET) return json({ error: "Audits are being set up. Please try again later." }, 503);
      let data; try { data = await request.json(); } catch { return json({ error: "Invalid form submission." }, 400); }
      const lead = { name: clean(data.name, 100), email: clean(data.email, 254), company: clean(data.company, 120), website: clean(data.website, 2048) };
      if (!lead.name || !lead.company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email) || (lead.website && !siteUrl(lead.website))) return json({ error: "Please check the form details." }, 400);
      try { await sendMail(env, lead); } catch { return json({ error: "We couldn't send your details right now. Please try again later." }, 502); }
      return json({ token: await sign({ exp: Date.now() + 15 * 60_000, nonce: crypto.randomUUID() }, env.AUDIT_TOKEN_SECRET) });
    }
    if (url.pathname === "/api/audit" && request.method === "POST") {
      if (!env.AUDIT_TOKEN_SECRET) return json({ error: "Audits are being set up." }, 503);
      let data; try { data = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
      if (!(await verify(data.token, env.AUDIT_TOKEN_SECRET))) return json({ error: "Please submit your contact details first." }, 403);
      const website = siteUrl(data.website);
      if (!website) return json({ error: "Enter a valid http or https website URL." }, 400);
      try {
        const reports = await Promise.all([runPageSpeed(website, "mobile", env.PAGESPEED_API_KEY), runPageSpeed(website, "desktop", env.PAGESPEED_API_KEY)]);
        return json({ url: website, reports });
      } catch (error) { return json({ error: error instanceof Error ? error.message : "The audit failed." }, 502); }
    }
    if (url.pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
    const requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const path = ASSETS[requestedPath] ? requestedPath : `${requestedPath}${requestedPath.endsWith("/") ? "" : "/"}index.html`;
    const encoded = ASSETS[path];
    if (!encoded) return new Response("Not found", { status: 404 });
    const binary = atob(encoded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const ext = path.split(".").pop();
    return new Response(bytes, { headers: { "content-type": `${types[ext] || "application/octet-stream"}${ext === "html" || ext === "css" || ext === "js" ? "; charset=utf-8" : ""}`, "cache-control": path.endsWith("/index.html") ? "no-cache" : "public, max-age=86400" } });
  }
};
