export {};
const overlay = document.querySelector<HTMLElement>("#audit-overlay")!;
const dialog = overlay.querySelector<HTMLElement>(".audit-dialog")!;
const leadForm = document.querySelector<HTMLFormElement>("#audit-lead-form")!;
const urlForm = document.querySelector<HTMLFormElement>("#audit-url-form")!;
const status = document.querySelector<HTMLElement>("#audit-status")!;
const results = document.querySelector<HTMLElement>("#audit-results")!;
let lastFocus: HTMLElement | null = null;
let auditToken = "";

function openAudit() {
  lastFocus = document.activeElement as HTMLElement;
  overlay.hidden = false;
  document.body.style.overflow = "hidden";
  leadForm.querySelector<HTMLInputElement>("input")?.focus();
}
function closeAudit() {
  overlay.hidden = true;
  document.body.style.overflow = "";
  lastFocus?.focus();
}
document.querySelectorAll<HTMLElement>("[data-open-audit]").forEach((button) => button.addEventListener("click", openAudit));
overlay.querySelector<HTMLButtonElement>(".audit-close")!.addEventListener("click", closeAudit);
overlay.addEventListener("click", (event) => { if (event.target === overlay) closeAudit(); });
document.addEventListener("keydown", (event) => {
  if (overlay.hidden) return;
  if (event.key === "Escape") closeAudit();
  if (event.key !== "Tab") return;
  const focusable = [...dialog.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])")].filter((el) => el.offsetParent !== null);
  if (!focusable.length) return;
  if (event.shiftKey && document.activeElement === focusable[0]) { event.preventDefault(); focusable.at(-1)!.focus(); }
  else if (!event.shiftKey && document.activeElement === focusable.at(-1)) { event.preventDefault(); focusable[0].focus(); }
});

async function post(path: string, data: object) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  let body: Record<string, any>;
  try {
    body = await response.json() as Record<string, any>;
  } catch {
    throw new Error("The audit service is temporarily unavailable. Please email me at nayansuthar969@gmail.com.");
  }
  if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "Something went wrong. Please try again.");
  return body;
}
function setBusy(form: HTMLFormElement, busy: boolean) {
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  button.disabled = busy;
}
function normalizeWebsite(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(normalized);
    return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".") ? url.href : "";
  } catch { return ""; }
}
document.querySelectorAll<HTMLInputElement>('.audit-dialog input[name="website"]').forEach((input) => {
  input.addEventListener("blur", () => {
    if (input.value.trim()) input.value = normalizeWebsite(input.value) || input.value;
  });
});
function renderReport(data: Record<string, any>) {
  results.replaceChildren();
  const heading = document.createElement("h3");
  heading.textContent = `Report for ${data.url}`;
  results.append(heading);
  for (const report of data.reports) {
    const section = document.createElement("section");
    const title = document.createElement("h4");
    title.textContent = `${report.strategy === "mobile" ? "Mobile" : "Desktop"} scores`;
    section.append(title);
    const scores = document.createElement("div");
    scores.className = "audit-scores";
    for (const [label, score] of Object.entries(report.scores)) {
      const item = document.createElement("div");
      const value = document.createElement("strong");
      value.textContent = score === null ? "—" : String(score);
      const caption = document.createElement("span");
      caption.textContent = label;
      item.append(value, caption);
      scores.append(item);
    }
    section.append(scores);
    const metrics = document.createElement("p");
    metrics.textContent = `LCP ${report.metrics.lcp || "—"} · CLS ${report.metrics.cls || "—"} · TBT ${report.metrics.tbt || "—"}`;
    section.append(metrics);
    if (report.opportunities.length) {
      const list = document.createElement("ul");
      for (const opportunity of report.opportunities) {
        const item = document.createElement("li");
        item.textContent = opportunity;
        list.append(item);
      }
      section.append(list);
    }
    results.append(section);
  }
  const link = document.createElement("a");
  link.href = `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(data.url)}`;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "Open full PageSpeed report";
  results.append(link);
  results.hidden = false;
}
async function runAudit(website: string) {
  status.textContent = "Running mobile and desktop audits. This can take up to a minute…";
  results.hidden = true;
  setBusy(urlForm, true);
  try {
    const report = await post("/api/audit", { token: auditToken, website });
    renderReport(report);
    status.textContent = "Your report is ready.";
    urlForm.hidden = true;
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : "Could not run the audit.";
    urlForm.hidden = false;
  } finally { setBusy(urlForm, false); }
}
leadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!leadForm.reportValidity()) return;
  const data = Object.fromEntries(new FormData(leadForm).entries());
  if (data.website) {
    const website = normalizeWebsite(String(data.website));
    if (!website) { status.textContent = "Please enter a valid website address."; return; }
    data.website = website;
  }
  status.textContent = "Sending your details…";
  setBusy(leadForm, true);
  try {
    const response = await post("/api/audit-lead", data);
    auditToken = response.token;
    leadForm.hidden = true;
    urlForm.hidden = false;
    if (data.website) {
      (urlForm.elements.namedItem("website") as HTMLInputElement).value = String(data.website);
      await runAudit(String(data.website));
    } else {
      status.textContent = "Thanks. Enter the website you want audited.";
      urlForm.querySelector<HTMLInputElement>("input")?.focus();
    }
  } catch (error) { status.textContent = error instanceof Error ? error.message : "Could not send your details."; }
  finally { setBusy(leadForm, false); }
});
urlForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!urlForm.reportValidity()) return;
  const website = normalizeWebsite(String(new FormData(urlForm).get("website")));
  if (!website) { status.textContent = "Please enter a valid website address."; return; }
  (urlForm.elements.namedItem("website") as HTMLInputElement).value = website;
  runAudit(website);
});
