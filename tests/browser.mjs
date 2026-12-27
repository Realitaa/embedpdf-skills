// node browser.mjs [host ...]: runs the recipes in Chromium. Needs `npx vite` (or BASE) running.
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const base = process.env.BASE ?? 'http://localhost:5199/?';
mkdirSync('out', { recursive: true });
// The vanilla recipes are whole pages, so they are opened as they are, with the CDN served from node_modules.
const pages = {
  'vanilla-persistence': '.generated/embedpdf-vanilla/persistence/review.html',
  'vanilla-skill': '.generated/embedpdf-vanilla/skill/report.html',
  // The same apps before (v2/, with its own `npx vite`) and after following embedpdf-migrate.
  ...Object.fromEntries(
    ['headless-vue', 'headless-react', 'viewer-vue'].flatMap((app) => [
      [`v2-${app}`, `http://localhost:5200/${app}/`],
      [`migrated-${app}`, `migrated/${app}/`],
    ]),
  ),
};
const angular = 'http://localhost:5198/?'; // `npm run build` and `npm start` in angular/
const all = readdirSync('hosts').map((file) => file.replace(/\.\w+$/, '')).filter((name) => /-(persistence|headless|facts|skill|preview)$/.test(name)).concat(Object.keys(pages), 'angular-headless', 'angular-persistence', 'angular-skill');
const hosts = (process.argv.length > 2 ? process.argv.slice(2) : all).filter((host) => !process.env.SKIP || !host.startsWith(process.env.SKIP));
const browser = await chromium.launch();
let failed = 0;

async function run(host, name, scenario) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const noise = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()) && !/504 \(Outdated/.test(message.text())) noise.push(message.text().slice(0, 200));
  });
  page.on('pageerror', (error) => noise.push(error.message.slice(0, 200)));
  page.on('dialog', (dialog) => dialog.accept());
  await page.addInitScript(() => document.addEventListener('epdf:ready', (event) => (window.V = event.detail.viewer), true));
  await context.route('https://cdn.jsdelivr.net/npm/@embedpdf/viewer@3/**', (route) =>
    route.fulfill({ path: `node_modules/@embedpdf/viewer/${route.request().url().split('viewer@3/')[1].split('?')[0]}` }),
  );
  if (host === 'vanilla-persistence')
    await page.addInitScript(() => (window.show = (index) => document.querySelectorAll('#reports button')[index].click()));
  let result;
  try {
    await page.goto(pages[host] ? new URL(pages[host], base).href : (host.startsWith('angular') ? angular : base) + host);
    result = await scenario(page, noise);
  } catch (error) {
    result = error.message.split('\n')[0];
  }
  if (result !== true || noise.length) await page.screenshot({ path: `out/${host}-${name.replace(/\W+/g, '-')}.png` });
  // Vue warns about this when a document closes while it loads; no data is involved.
  const errors = noise.filter((line) => !/onBeforeUnmount is called when there is no active/.test(line));
  const ok = result === true && errors.length === 0;
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${host}: ${name}${result === true ? '' : ' -> ' + JSON.stringify(result)}${errors.length ? ' | ' + [...new Set(errors)].join(' | ') : ''}`);
  await context.close();
}

// --- persistence -----------------------------------------------------------------------------
const opened = async (page, id = 'r1') => {
  await page.waitForFunction((id) => {
    try {
      return window.V.documents.getActiveId() === id && window.V.documents.get(id).status === 'ready';
    } catch {
      return false;
    }
  }, id);
  await page.waitForTimeout(700);
};
const count = (page) => page.evaluate(() => window.V.get('annotation').list().filter((a) => a.subtype !== 'popup').length);
const draw = async (page) => {
  await page.evaluate(() => window.V.get('interaction').activateTool('square'));
  await page.mouse.move(500, 300);
  await page.mouse.down();
  await page.mouse.move(600, 380, { steps: 4 });
  await page.mouse.up();
};
const removeInk = (page) => page.evaluate(async () => {
  const annotation = window.V.get('annotation');
  await annotation.delete(annotation.list().find((a) => a.subtype === 'ink').ref);
});
const same = (actual, expected) => JSON.stringify(actual) === JSON.stringify(expected) || { actual, expected };
/** r1 is open and the app says "saved", for a second and a half without a break. */
const settled = async (page) => {
  let calm = 0;
  for (let i = 0; i < 60 && calm < 6; i++) {
    await page.waitForTimeout(250);
    const quiet = await page.evaluate(() => {
      try {
        const saved = document.querySelector('[role=status]').textContent.trim() === 'saved';
        return saved && window.V.documents.getCount() === 1 && window.V.documents.get('r1').status === 'ready' && window.V.get('annotation').list().length > 0;
      } catch {
        return false; // between two documents
      }
    });
    calm = quiet ? calm + 1 : 0;
  }
};
const reopen = async (page) => {
  await settled(page);
  await page.reload();
  await opened(page);
};

const persistence = {
  'annotation survives a reload': async (page) => {
    await opened(page);
    await draw(page);
    await reopen(page);
    const author = await page.evaluate(() => window.V.get('annotation').list().find((a) => a.author === 'Rina')?.subtype);
    return same([await count(page), author], [6, 'square']);
  },
  'switching at once keeps it': async (page) => {
    await opened(page);
    await draw(page);
    await page.evaluate(() => window.show(1));
    await opened(page, 'r2');
    const other = await count(page);
    await page.evaluate(() => window.show(0));
    await opened(page);
    return same([other, await count(page)], [0, 6]);
  },
  'switching with the pen active keeps the stroke and logs nothing': async (page, noise) => {
    await opened(page);
    await page.evaluate(() => window.V.get('interaction').activateTool('ink'));
    await page.mouse.move(500, 300);
    await page.mouse.down();
    await page.mouse.move(600, 380, { steps: 4 });
    await page.mouse.up();
    await page.evaluate(() => window.show(1));
    await opened(page, 'r2');
    const closed = noise.filter((line) => line.includes('after the instance closed')).length;
    await page.evaluate(() => window.show(0));
    await opened(page);
    return same([closed, await count(page)], [0, 6]);
  },
  'deleting an annotation of the PDF stays': async (page) => {
    await opened(page);
    await removeInk(page);
    await reopen(page);
    return same(await count(page), 4);
  },
  'undoing a deletion stays': async (page) => {
    await opened(page);
    await removeInk(page);
    await page.waitForTimeout(1000);
    await page.evaluate(() => window.V.commands.execute('history:undo'));
    await reopen(page);
    return same(await count(page), 5);
  },
  'fast clicks between reports': async (page) => {
    await opened(page);
    await draw(page);
    for (const index of [1, 0, 1, 0]) await page.evaluate((index) => window.show(index), index);
    await settled(page); // four switches, each with a save
    return same([await count(page), await page.evaluate(() => window.V.documents.getCount())], [6, 1]);
  },
};

// --- headless --------------------------------------------------------------------------------
const headless = {
  'zoom, pages, thumbnails, search, highlight, download': async (page) => {
    const button = (name) => page.getByRole('button', { name, exact: true });
    const outputs = async () => (await page.locator('output').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim());
    await button('Zoom in').waitFor();
    await page.waitForTimeout(1200);
    const [zoom, pages] = await outputs();
    await button('Zoom in').click();
    await page.waitForTimeout(500);
    const zoomed = (await outputs())[0] !== zoom;
    await button('Page 2').click();
    await page.waitForTimeout(800);
    const second = (await outputs())[1];
    await button('Previous page').click();
    await page.waitForTimeout(800);
    await page.getByRole('searchbox', { name: 'Search' }).fill('growth');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1200);
    const hits = (await outputs())[2];
    const thumbnails = await page.locator('button[aria-label^="Page "] img, button[aria-label^="Page "] canvas').count();
    await button('Highlight').click();
    const stage = page.viewportSize();
    for (const y of [330, 350, 370]) {
      await page.mouse.move(stage.width * 0.45, y);
      await page.mouse.down();
      await page.mouse.move(stage.width * 0.65, y + 2, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(500);
    const [download] = await Promise.all([page.waitForEvent('download'), button('Download').click()]);
    const highlights = readFileSync(await download.path(), 'latin1').split('/Subtype/Highlight').length + readFileSync(await download.path(), 'latin1').split('/Subtype /Highlight').length - 2;
    await page.screenshot({ path: 'out/headless.png' });
    const ok = pages === '1 / 2' && zoomed && second === '2 / 2' && /^1 of [1-9]/.test(hits) && thumbnails >= 2 && highlights >= 2;
    return ok || { pages, zoomed, second, hits, thumbnails, highlights };
  },
};

// --- what the SKILL.md files mark as (tested) --------------------------------------------------
const facts = {
  'viewer behaviour': async (page, noise) => {
    await opened(page, '/welcome.pdf');
    const typo = await page.evaluate(() => window.V.commands.execute('no:such'));
    await draw(page);
    await page.waitForTimeout(600);
    const drawn = await count(page);
    for (const src of ['/report.pdf', '/welcome.pdf']) {
      await page.evaluate((src) => window.setSrc(src), src);
      await opened(page, src);
    }
    const kept = await count(page);
    const seen = await page.evaluate(() => window.seen.slice(0, 3));
    const ignored = noise.some((line) => /`plugins` is read once/.test(line));
    noise.length = 0;
    return same([typo, drawn, kept, seen, ignored], [{ status: 'rejected', reason: 'not-found' }, 1, 0, ['not-ready', 'pending:1', '/welcome.pdf'], true]);
  },
};

const skill = {
  'the first example': async (page) => {
    await page.waitForFunction(() => {
      try {
        return window.V.documents.get(window.V.documents.getActiveId()).status === 'ready';
      } catch {
        return false;
      }
    });
    await page.getByRole('button', { name: 'Approve' }).waitFor();
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download', exact: true }).first().click()]);
    return readFileSync(await file.path()).length > 10000;
  },
};

const preview = {
  'show, cancel, search': async (page) => {
    await page.waitForFunction(() => document.querySelector('output')?.textContent);
    const seen = JSON.parse(await page.textContent('output'));
    return same(seen, { skipped: true, pages: 2, matches: 1, snippet: 'growth', width: 500, css: 500 });
  },
};

// --- the migrated apps: the v2 app must pass the same scenarios ---------------------------------
const v2Notes = readFileSync('v2/fixtures/v2-notes.json', 'utf8');
const status = (page) => page.locator('p[role=status]').innerText();
const reader = {
  ...headless,
  'notes: draw, keep, delete, undo': async (page) => {
    if (!page.url().includes('headless-vue')) return true;
    const button = (name) => page.getByRole('button', { name, exact: true });
    const wait = () => page.waitForTimeout(1500);
    await button('Pen').waitFor();
    await wait();
    await button('Pen').click();
    await page.mouse.move(600, 130);
    await page.mouse.down();
    await page.mouse.move(720, 190, { steps: 6 });
    await page.mouse.up();
    await wait();
    const drawn = await status(page);
    await page.reload();
    await button('Pen').waitFor();
    await wait();
    const kept = await status(page);
    await page.mouse.click(660, 160);
    await wait();
    await button('Delete note').click();
    await wait();
    const deleted = await status(page);
    await button('Undo').click();
    await wait();
    const undone = await status(page);
    await page.screenshot({ path: 'out/notes.png' });
    // v2 brings the note back too, but this app's save misses it.
    const back = page.url().includes('migrated') ? '1 notes saved' : undone;
    return same([drawn, kept, deleted, undone], ['1 notes saved', '1 notes saved', '0 notes saved', back]);
  },
  'notes a v2 app stored': async (page) => {
    if (!page.url().includes('headless-vue')) return true;
    await page.getByRole('button', { name: 'Pen' }).waitFor();
    // As for a real user, v2's data is there before v3 first runs: once v3 has saved, it reads only its own.
    const app = page.url();
    await page.route('**/seed', (route) => route.fulfill({ contentType: 'text/html', body: 'seed' }));
    await page.goto(new URL('/seed', app).href);
    await page.evaluate((notes) => (localStorage.clear(), localStorage.setItem('notes:report', notes)), v2Notes);
    await page.goto(app);
    const seen = [];
    for (let i = 0; i < 2; i++) {
      await page.reload();
      await page.getByRole('button', { name: 'Pen' }).waitFor();
      // The count is 0 until the notes are in, which takes a while on a busy machine.
      await page.waitForFunction(() => !/^0 /.test(document.querySelector('p[role=status]')?.textContent.trim() ?? '0 ')).catch(() => {});
      await page.waitForTimeout(1000);
      seen.push(await status(page));
    }
    await page.screenshot({ path: `out/v2-notes-${page.url().includes('migrated') ? 'v3' : 'v2'}.png` });
    // One of the fourteen is Budi's. v2 counts every restored note, v3 only one's own.
    return (seen[0] === seen[1] && /^1[34] notes/.test(seen[0])) || seen;
  },
};
const viewer = {
  'button, events, page, features': async (page) => {
    const approve = page.getByRole('button', { name: 'Approve' });
    await approve.waitFor();
    await page.waitForTimeout(1500);
    await approve.click();
    await page.getByRole('button', { name: 'Go to page 2' }).click();
    await page.waitForTimeout(1500);
    const outputs = await page.locator('output').allInnerTexts();
    await page.screenshot({ path: `out/viewer-${page.url().includes('migrated') ? 'v3' : 'v2'}.png` });
    return same(outputs.slice(0, 2), ['100 notes', 'page 2']);
  },
};
const suites = {
  reader, viewer, headless, persistence, facts, skill, preview };

for (const host of hosts) {
  const scenarios = Object.entries(/^(v2|migrated)-/.test(host) ? (host.endsWith('viewer-vue') ? suites.viewer : suites.reader) : suites[host.split('-').at(-1)]);
  if (process.env.SERIAL) for (const [name, scenario] of scenarios) await run(host, name, scenario);
  else await Promise.all(scenarios.map(([name, scenario]) => run(host, name, scenario)));
}
await browser.close();
process.exit(failed ? 1 : 0);
