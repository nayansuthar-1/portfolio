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
    const background = await page.evaluate(() => ({
      color: getComputedStyle(document.body).backgroundColor,
      hasGrain: Boolean(document.querySelector(".grain")),
    }));
    if (background.color !== "rgb(0, 0, 0)" || background.hasGrain) {
      errors.push("The page background is not solid black.");
    }

    if (width > 900) await page.locator(".audit-header-link").click();
    else {
      await page.locator(".menu-toggle").click();
      await page.locator('.mobile-nav [data-open-audit]').click();
    }
    const websiteInput = page.locator('#audit-lead-form input[name="website"]');
    await websiteInput.fill("hybridmonks.com");
    await page.locator("#audit-title").click();
    if ((await websiteInput.inputValue()) !== "https://hybridmonks.com/") {
      errors.push("Website input did not add https:// to a bare domain.");
    }
    await page.locator(".audit-close").click();
    if (width <= 900) await page.locator(".menu-toggle").click();

    if (width > 900) {
      const firstLetter = page.locator(".hero-letter").first();
      const secondLetter = page.locator(".hero-letter").nth(1);
      await firstLetter.hover();
      await page.waitForTimeout(250);
      const letterHover = await page.evaluate(() => ({
        cursor: getComputedStyle(document.querySelector(".hero-letter")).cursor,
        hovered: getComputedStyle(document.querySelector(".hero-letter")).color,
        adjacent: getComputedStyle(document.querySelectorAll(".hero-letter")[1])
          .color,
      }));
      if (
        letterHover.cursor !== "default" ||
        letterHover.hovered === letterHover.adjacent
      ) {
        errors.push(
          "Hero letter hover did not darken one letter with an arrow cursor.",
        );
      }
      await secondLetter.hover();

      await page.evaluate(() => window.scrollTo(0, 200));
      await page.waitForTimeout(400);
      if (await page.locator("#site-header").evaluate((element) => element.classList.contains("header-offscreen"))) {
        errors.push("Header disappeared while the hero was visible.");
      }
      await page.evaluate(() => window.scrollTo(0, window.innerHeight + 400));
      await page.waitForTimeout(400);
      if (!(await page.locator("#site-header").evaluate((element) => element.classList.contains("header-offscreen")))) {
        errors.push("Header did not slide away below the hero.");
      }
      await page.evaluate(() => window.scrollBy(0, -100));
      await page.waitForTimeout(400);
      if (await page.locator("#site-header").evaluate((element) => element.classList.contains("header-offscreen"))) {
        errors.push("Header did not return on upward scroll.");
      }

      const socialItems = page.locator(".social-item");
      const socialLabels = [
        "nayansuthar969@gmail.com",
        "nayansuthar-1",
        "nayansuthar7",
      ];
      for (let index = 0; index < socialLabels.length; index++) {
        const item = socialItems.nth(index);
        const icon = item.locator(".social-icon");
        const popover = item.locator(".social-popover");
        await icon.hover();
        await page.waitForTimeout(250);
        if (
          (await popover.textContent())?.trim() !== socialLabels[index] ||
          !(await popover.isVisible())
        ) {
          errors.push(`Social label ${index} did not appear on icon hover.`);
        }
        await popover.hover();
        if (!(await popover.isVisible())) {
          errors.push(`Social label ${index} disappeared on pointer move.`);
        }
        await page.mouse.move(0, 200);
        await page.waitForTimeout(250);
        if (await popover.isVisible()) {
          errors.push(`Social label ${index} remained after pointer exit.`);
        }
      }
      const gmailHref = await socialItems
        .first()
        .locator(".social-icon")
        .getAttribute("href");
      if (
        !gmailHref?.startsWith("https://mail.google.com/mail/") ||
        !gmailHref.includes("to=nayansuthar969%40gmail.com")
      ) {
        errors.push("Gmail icon does not open a preaddressed compose view.");
      }

      const skillTools = page.locator(".skill-tool");
      if ((await skillTools.count()) !== 25) {
        errors.push("The skills section is missing technology logos.");
      }
      const codexTool = page.locator('.skill-tool[aria-label="Codex"]');
      await codexTool.hover();
      await page.waitForTimeout(250);
      const codexTooltip = codexTool.locator(".skill-tooltip");
      if (!(await codexTooltip.isVisible())) {
        errors.push("Skill name did not appear on logo hover.");
      }
      await codexTooltip.hover();
      if (!(await codexTooltip.isVisible())) {
        errors.push("Skill name disappeared while hovering over it.");
      }
      await page.mouse.move(0, 200);
      await page.waitForTimeout(250);
      if (await codexTooltip.isVisible()) {
        errors.push("Skill name remained after leaving the logo.");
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
      const codexTool = page.locator('.skill-tool[aria-label="Codex"]');
      await codexTool.focus();
      await page.waitForTimeout(250);
      if (!(await codexTool.locator(".skill-tooltip").isVisible())) {
        errors.push("Skill name did not appear when focused on mobile.");
      }
      await codexTool.evaluate((element) => element.blur());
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
