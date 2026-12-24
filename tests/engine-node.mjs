// node engine-node.mjs: runs the engine recipes in Node, and reads the results back.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { EngineError, EngineErrorCode, localEngine } from '@embedpdf/engine';
import { highlight } from './.generated/embedpdf-engine/skill/highlight.ts';
import { fillForm, findAll, readText, redact, renderPng, save, stampText, withPdf } from './.generated/embedpdf-engine/node/tasks.ts';

mkdirSync('out', { recursive: true });
const report = 'public/report.pdf';
const engine = localEngine();
const check = async (name, work) => {
  try {
    await work();
    console.log('ok  ', name);
  } catch (error) {
    process.exitCode = 1;
    console.log('FAIL', name, '->', error.message);
  }
};
const list = (path) => withPdf(engine, path, async (doc) => (await doc.annotations.list()).annotations);

await check('highlight, and read it back', async () => {
  const before = (await list(report)).filter((a) => a.subtype === 'highlight').length;
  const matches = await highlight(engine, report, 'out/highlight.pdf', 'quarter');
  assert.ok(matches >= 2);
  assert.equal((await list('out/highlight.pdf')).filter((a) => a.subtype === 'highlight').length, before + matches);
});
await check('the command line form exits by itself', () => {
  const printed = execFileSync('node', ['.generated/embedpdf-engine/skill/highlight.ts', report, 'out/cli.pdf', 'quarter'], { timeout: 20000, stdio: 'pipe' });
  assert.match(printed.toString(), /matches highlighted/);
});
await check('redact with rewrite, and why the default save leaks', async () => {
  assert.match(await withPdf(engine, report, readText), /Fernquill grew faster/);
  const bytes = await withPdf(engine, report, async (doc) => {
    const clean = await redact(doc, 'grew faster');
    writeFileSync('out/leaky.pdf', await doc.download());
    return clean;
  });
  writeFileSync('out/redacted.pdf', bytes);
  assert.doesNotMatch(await withPdf(engine, 'out/redacted.pdf', readText), /grew faster/);
  const original = readFileSync(report);
  const starts = (path) => readFileSync(path).subarray(0, original.length).equals(original);
  assert.equal(starts('out/leaky.pdf'), true, 'the default save holds the original file');
  assert.equal(starts('out/redacted.pdf'), false);
});
await check('a long file: one query stops early, the recipes do not', async () => {
  const first = await withPdf(engine, 'public/long.pdf', async (doc) => (await doc.search.query({ text: 'the' })).matches.length);
  const all = await withPdf(engine, 'public/long.pdf', async (doc) => (await findAll(doc, 'the')).length);
  assert.ok(first < all, `${first} of ${all}`);
  assert.equal(await highlight(engine, 'public/long.pdf', 'out/long.pdf', 'the'), all);
  writeFileSync('out/long-redacted.pdf', await withPdf(engine, 'public/long.pdf', (doc) => redact(doc, 'quarter')));
  assert.doesNotMatch(await withPdf(engine, 'out/long-redacted.pdf', readText), /quarter/i);
  console.log(`     ${first} of ${all}`);
});
await check('render a PNG; WebP is refused', async () => {
  await withPdf(engine, 'out/redacted.pdf', async (doc) => {
    writeFileSync('out/page.png', await renderPng(doc, 0, 900));
    const { pages } = await doc.pages.list();
    await assert.rejects(async () => doc.page(pages[0].ref).render.image({ format: 'webp' }), (error) => EngineError.is(error, EngineErrorCode.NotImplemented));
  });
  assert.equal(readFileSync('out/page.png').subarray(1, 4).toString(), 'PNG');
});
await check('write text, fill in a form', async () => {
  await withPdf(engine, report, async (doc) => {
    await stampText(doc, 'APPROVED BY RINA');
    const { pages } = await doc.pages.list();
    await doc.forms.create({ kind: 'text', name: 'reviewer', widgets: [{ page: pages[0].ref, rect: { x: 300, y: 24, width: 160, height: 20 } }] });
    assert.deepEqual(await fillForm(doc, { reviewer: 'Rina', nobody: 'x' }), ['nobody']);
    await save(doc, 'out/form.pdf');
  });
  await withPdf(engine, 'out/form.pdf', async (doc) => {
    assert.equal((await doc.forms.list()).fields.find((field) => field.name === 'reviewer').value, 'Rina');
    writeFileSync('out/form.png', await renderPng(doc, 0, 900));
  });
  assert.ok((await list('out/form.pdf')).some((a) => a.contents === 'APPROVED BY RINA'));
});
await check('a locked PDF opens, but reads fail', async () => {
  const doc = await engine.open({ kind: 'bytes', bytes: readFileSync('public/locked.pdf') });
  assert.equal(doc.security.passwordPrompt.state, 'required');
  await assert.rejects(async () => doc.search.query({ text: 'a' }), (error) => EngineError.is(error, EngineErrorCode.DocPasswordRequired));
  await doc.close();
  await assert.rejects(highlight(engine, 'public/locked.pdf', 'out/x.pdf', 'a'), /needs a password/);
});
await check('not a PDF', async () => {
  await assert.rejects(async () => engine.open({ kind: 'bytes', bytes: new TextEncoder().encode('hello') }), (error) => EngineError.is(error, EngineErrorCode.DocOpenFailed));
});
await engine.destroy();
