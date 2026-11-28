import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  args: ['--no-sandbox', '--enable-webgl-software-rendering'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on('pageerror', (error) => console.error('page:', error.message));
  await page.goto('http://127.0.0.1:5173/avatar.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'outputs/avatar-front-preview.png', fullPage: true });
  const stage = page.locator('#avatar-stage');
  const box = await stage.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 165, box.y + box.height / 2, { steps: 15 });
  await page.mouse.up();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'outputs/avatar-side-preview.png', fullPage: true });
  await page.locator('#greet').click();
  console.log('caption:', await page.locator('#avatar-caption').textContent());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'outputs/avatar-mobile-preview.png', fullPage: true });
  console.log('mobile horizontal overflow:', await page.evaluate(() => document.documentElement.scrollWidth > innerWidth));
} finally {
  await browser.close();
}
