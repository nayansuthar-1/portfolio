import { clean, json, requestBody, signToken, siteUrl } from "../lib/audit-api.js";
import { sendAuditMail } from "../lib/audit-mail.js";

export default async function handler(request, response) {
  if (request.method !== "POST") return json(response, 405, { error: "Method not allowed." });
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM, AUDIT_NOTIFY_EMAIL, AUDIT_TOKEN_SECRET } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASSWORD || !SMTP_FROM || !AUDIT_NOTIFY_EMAIL || !AUDIT_TOKEN_SECRET) {
    return json(response, 503, { error: "The audit service is temporarily unavailable. Please email me at nayansuthar969@gmail.com." });
  }
  const data = requestBody(request);
  if (!data) return json(response, 400, { error: "Invalid form submission." });
  const lead = { name: clean(data.name, 100), email: clean(data.email, 254), company: clean(data.company, 120), website: clean(data.website, 2048) };
  if (!lead.name || !lead.company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email) || (lead.website && !siteUrl(lead.website))) {
    return json(response, 400, { error: "Please check the form details." });
  }
  try {
    await sendAuditMail(lead, { host: SMTP_HOST, port: SMTP_PORT, user: SMTP_USER, password: SMTP_PASSWORD, from: SMTP_FROM, notify: AUDIT_NOTIFY_EMAIL });
    return json(response, 200, { token: signToken(AUDIT_TOKEN_SECRET) });
  } catch {
    return json(response, 502, { error: "We couldn't send your details right now. Please try again later." });
  }
}
