import { json, requestBody, runPageSpeed, siteUrl, verifyToken } from "../lib/audit-api.js";

export default async function handler(request, response) {
  if (request.method !== "POST") return json(response, 405, { error: "Method not allowed." });
  if (!process.env.AUDIT_TOKEN_SECRET) return json(response, 503, { error: "The audit service is temporarily unavailable. Please try again later." });
  const data = requestBody(request);
  if (!data) return json(response, 400, { error: "Invalid request." });
  if (!verifyToken(data.token, process.env.AUDIT_TOKEN_SECRET)) return json(response, 403, { error: "Please submit your contact details first." });
  const website = siteUrl(data.website);
  if (!website) return json(response, 400, { error: "Enter a valid http or https website URL." });
  try {
    const reports = await Promise.all([runPageSpeed(website, "mobile", process.env.PAGESPEED_API_KEY), runPageSpeed(website, "desktop", process.env.PAGESPEED_API_KEY)]);
    return json(response, 200, { url: website, reports });
  } catch (error) {
    return json(response, 502, { error: error instanceof Error ? error.message : "The audit failed." });
  }
}
