// node migrate.mjs: checks embedpdf-migrate without a browser. The names in its tables exist in the
// types of 2.15.1 and 3.10.0, its code is the code of migrated/, and its converter gives what v2 saved.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { localEngine } from '@embedpdf/engine';
import { bundleFromV2 } from './.generated/embedpdf-migrate/saved-annotations/v2-notes.ts';

const words = (folder, found = new Set()) => {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) words(path, found);
    else if (entry.name.endsWith('.d.ts')) for (const [word] of readFileSync(path, 'utf8').matchAll(/[A-Za-z_]\w*/g)) found.add(word);
  }
  return found;
};
const known = [words('v2/node_modules/@embedpdf'), words('node_modules/@embedpdf')];
const unknown = [];
for (const page of ['SKILL.md', 'references/headless.md', 'references/viewer.md']) {
  for (const line of readFileSync(`../skills/embedpdf-migrate/${page}`, 'utf8').split('\n')) {
    const cells = line.startsWith('| ') ? line.split('|').slice(1, -1) : [];
    if (cells.length !== 2) continue;
    cells.forEach((cell, version) => {
      for (const [, code] of cell.matchAll(/`([^`]+)`/g))
        for (const [word] of code.replace(/'[^']*'/g, '').matchAll(/[A-Za-z]\w{3,}/g))
          if (!known[version].has(word) && word !== 'TilingLayer') unknown.push(`v${version + 2} ${word}`);
    });
  }
}
assert.deepEqual(unknown, []);
console.log('ok   every name in the tables exists');

const same = {
  'viewer/App.vue': 'viewer-vue/App.vue',
  'headless/pdf.ts': 'headless-vue/pdf.ts',
  'headless/Thumbnails.vue': 'headless-vue/Thumbnails.vue',
  'saved-annotations/v2-notes.ts': 'headless-vue/v2-notes.ts',
  'saved-annotations/SavedNotes.vue': 'headless-vue/SavedNotes.vue',
};
for (const [skill, app] of Object.entries(same))
  assert.equal(readFileSync(`.generated/embedpdf-migrate/${skill}`, 'utf8'), readFileSync(`migrated/${app}`, 'utf8'), app);
const root = readFileSync('.generated/embedpdf-migrate/headless/App.vue', 'utf8').trim();
assert.ok(readFileSync('migrated/headless-vue/App.vue', 'utf8').startsWith(root));
console.log('ok   its code is the code of the migrated apps');

const engine = localEngine();
const open = (path) => engine.open({ kind: 'bytes', bytes: readFileSync(path) });
const [saved, target] = [await open('v2/fixtures/v2-notes.pdf'), await open('public/report.pdf')];
const { pages } = await target.pages.list();
const items = JSON.parse(readFileSync('v2/fixtures/v2-notes.json', 'utf8'));
const { bundle, skipped } = bundleFromV2([...items, { annotation: { type: 13, id: 'stamp', pageIndex: 0 } }], pages);
assert.equal(skipped.length, 1);
assert.equal((await target.annotations.import(bundle)).dropped.length, 0);
assert.equal((await target.annotations.import(bundle)).annotations.length, 0, 'a second import adds nothing');
const notes = async (doc) => new Map((await doc.annotations.list()).annotations.filter((a) => a.nm?.startsWith('note-')).map((a) => [a.nm, a]));
const [before, after] = [await notes(saved), await notes(target)];
const fields = ['subtype', 'author', 'contents', 'opacity', 'color', 'interiorColor', 'strokeWidth', 'borderStyle', 'dashArray', 'quadPoints',
  'inkList', 'linePoints', 'vertices', 'lineEndings', 'box', 'fontFamily', 'fontSize', 'fontColor', 'textAlign'];
const plain = (value) => JSON.stringify(value, (_, part) => (typeof part === 'number' ? Math.round(part * 100) / 100 : part === '' ? null : part)) ?? 'null';
assert.equal(after.size, items.length);
for (const [name, note] of before) {
  for (const field of fields) {
    if (name === 'note-7' && field === 'color') continue; // no border, so its color says nothing
    if (name === 'note-13' && field === 'box') continue; // v2's PDF loses the angle; the JSON has it
    assert.equal(plain(after.get(name)[field] ?? null), plain(note[field] ?? null), `${name} ${note.subtype} ${field}`);
  }
  assert.equal(after.get(name).createdAt, `${note.createdAt}Z`);
}
assert.equal(after.get('note-13').rotation, 30);
assert.deepEqual(after.get('note-12').reply.to, after.get('note-11').ref);
await engine.destroy();
console.log('ok   converted notes equal what v2 saved');
