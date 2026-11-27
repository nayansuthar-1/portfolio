import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const chromePath =
  process.env.CHROME_PATH ??
  (process.platform === "win32"
    ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
    : undefined);

if (!chromePath) {
  throw new Error(
    "Set CHROME_PATH to an installed Chrome or Chromium executable.",
  );
}

const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
await server.listen();
const address = server.httpServer?.address();
if (!address || typeof address === "string") {
  throw new Error("Could not start the local Vite test server.");
}

let browser;
try {
  browser = await chromium.launch({
    executablePath: chromePath,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"],
  });
  await mkdir("outputs", { recursive: true });

  const requestedWidths = process.argv
    .slice(2)
    .map(Number)
    .filter(Number.isFinite);
  const widths = requestedWidths.length
    ? requestedWidths
    : [320, 360, 390, 768, 1024, 1440];

  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${address.port}/`, {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => document.fonts.ready);

    const scrollbarWidth = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollbarWidth,
    );
    if (scrollbarWidth !== "none") {
      errors.push(`Scrollbar is visible: ${scrollbarWidth}`);
    }

    if (width > 900) {
      await page.evaluate(() => window.scrollTo(0, 200));
      await page.waitForTimeout(150);
      const fadingOut = await page
        .locator(".desktop-nav")
        .evaluate((element) => Number(getComputedStyle(element).opacity));
      if (fadingOut >= 0.99) {
        errors.push("Desktop navigation did not fade while scrolling.");
      }
      await page.waitForTimeout(1200);
      const fadedIn = await page
        .locator(".desktop-nav")
        .evaluate((element) => Number(getComputedStyle(element).opacity));
      if (fadedIn < 0.98) {
        errors.push("Desktop navigation did not return after scrolling.");
      }
    }

    const totalHeight = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    for (let y = 0; y < totalHeight; y += 650) {
      await page.evaluate((position) => window.scrollTo(0, position), y);
      await page.waitForTimeout(60);
    }

    const result = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      missingImages: [...document.images]
        .filter((image) => !image.complete || image.naturalWidth === 0)
        .map((image) => image.src),
    }));

    if (width <= 900) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.locator(".menu-toggle").click();
      if (
        (await page.locator(".menu-toggle").getAttribute("aria-expanded")) !==
        "true"
      ) {
        errors.push("Mobile menu did not open.");
      }
      await page.locator('.mobile-nav a[href="#about"]').click();
      if (
        (await page.locator(".menu-toggle").getAttribute("aria-expanded")) !==
        "false"
      ) {
        errors.push("Mobile menu did not close after navigation.");
      }
    }

    await page.screenshot({
      path: path.join("outputs", `qa-${width}.png`),
      fullPage: true,
    });
    console.log(
      `${width}px: width ${result.scrollWidth}/${result.viewportWidth}, images ${result.missingImages.length}, errors ${errors.length}`,
    );
    if (
      result.scrollWidth > result.viewportWidth + 1 ||
      result.missingImages.length ||
      errors.length
    ) {
      throw new Error(JSON.stringify({ width, ...result, errors }, null, 2));
    }
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
