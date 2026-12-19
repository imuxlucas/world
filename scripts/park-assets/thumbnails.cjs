// Start npm run dev, then run this script with Playwright available on NODE_PATH.
const { chromium } = require('playwright');
const { mkdir, writeFile } = require('node:fs/promises');
const assert = require('node:assert/strict');

async function capture() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 }, deviceScaleFactor: 3, reducedMotion: 'reduce',
    });
    await page.route(/^https:\/\//, route => route.abort());
    const output = 'public/media/park-thumbnails';
    const images = new Map();
    for (const [id, count] of [['o1', 3], ['o2', 4], ['o3', 4]]) {
      await page.goto(`http://127.0.0.1:5178/?renderThumbs#park/${id}/kr1`, { waitUntil: 'domcontentloaded' });
      const previews = page.locator('.okr-index-thumb');
      await previews.first().waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal(await previews.count(), count);
      assert.equal(await page.locator('.okr-index-thumb > img').count(), 0, 'Use the dev server');
      for (let i = 0; i < count; i++) {
        images.set(`${output}/${id}-${i}.png`, await previews.nth(i).screenshot({ animations: 'disabled' }));
      }
    }
    // Writing to public triggers a Vite reload, so save after the last capture.
    await mkdir(output, { recursive: true });
    for (const [file, bytes] of images) await writeFile(file, bytes);
  } finally {
    await browser.close();
  }
}
capture().catch(error => { console.error(error); process.exitCode = 1; });
