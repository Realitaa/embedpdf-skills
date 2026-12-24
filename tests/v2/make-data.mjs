// node make-data.mjs: writes fixtures/v2-notes.json and .pdf (needs `npx vite` running here).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
page.on('pageerror', (error) => console.log(error.message));
page.on('console', (message) => message.type() === 'error' && console.log(message.text()));
await page.goto('http://localhost:5200/make-data/');
await page.waitForFunction(() => window.made, null, { timeout: 20000 });
const made = await page.evaluate(() => window.made);
mkdirSync('fixtures', { recursive: true });
writeFileSync('fixtures/v2-notes.json', JSON.stringify(JSON.parse(made.json), null, 1));
writeFileSync('fixtures/v2-notes.pdf', Buffer.from(made.pdf, 'base64'));
console.log(JSON.parse(made.json).length, 'notes');
await browser.close();
