import { chromium } from 'playwright-core';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({
  headless: true,
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  args: ['--no-sandbox', '--enable-webgl-software-rendering'],
});
const photoPath = process.argv[2] || 'references/avatar/Snapchat-636070581.jpg';
const outputPath = process.argv[3] || 'src/avatar-landmarks.json';
try {
  const page = await browser.newPage();
  page.on('console', (message) => console.log('browser:', message.text()));
  page.on('pageerror', (error) => console.error('page:', error.message));
  await page.goto('http://127.0.0.1:5173/avatar-build.html');
  await page.locator('#file').setInputFiles(photoPath);
  await page.waitForFunction(() => /done|Error|TypeError|no face|RuntimeError/.test(document.querySelector('#status').textContent), { timeout: 120000 });
  const status = await page.locator('#status').textContent();
  console.log('status:', status);
  const data = await page.evaluate(() => window.faceData);
  if (!data?.landmarks?.length) throw new Error('Face landmarks unavailable');
  console.log('landmarks:', data.landmarks.length, 'connections:', data.connections?.length);
  await writeFile(outputPath, JSON.stringify(data));
} finally {
  await browser.close();
}
