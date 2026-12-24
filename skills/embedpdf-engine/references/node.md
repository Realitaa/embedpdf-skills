# The engine in Node

Tested on 3.10.0 with Node 22.

`tasks.ts`:

```ts
import { readFile, writeFile } from 'node:fs/promises';
import type { DocumentHandle, Engine } from '@embedpdf/engine';

/** Opens a file, does the work, and always closes it. */
export async function withPdf<T>(engine: Engine, path: string, work: (doc: DocumentHandle) => Promise<T>) {
  const doc = await engine.open({ kind: 'bytes', bytes: await readFile(path) });
  try {
    return await work(doc);
  } finally {
    await doc.close();
  }
}

/** The text of the whole document. There's no single call for it. */
export async function readText(doc: DocumentHandle) {
  const { pages } = await doc.pages.list();
  const texts = await Promise.all(pages.map((page) => doc.page(page.ref).text.get()));
  return texts.map(({ text }) => text).join('\n\n');
}

/** One page as a PNG, turned the way PDF apps show it. */
export async function renderPng(doc: DocumentHandle, index: number, width: number) {
  const { pages } = await doc.pages.list();
  const { ref, rotation } = pages[index];
  const image = await doc.page(ref).render.image({ viewport: { kind: 'width', width }, rotation });
  return new Uint8Array(await (await image.blob()).arrayBuffer());
}

/** Every match. A search answers in batches: one query() can stop after a few hundred. */
export async function findAll(doc: DocumentHandle, text: string) {
  const all = [];
  let cursor: string | undefined;
  do {
    const { matches, nextCursor } = await doc.search.query({ text, cursor });
    all.push(...matches);
    cursor = nextCursor ?? undefined;
  } while (cursor); // don't change the document before the last batch: that ends the cursor
  return all;
}

/** Removes every match for good. Save the result of this, never a default download(). */
export async function redact(doc: DocumentHandle, text: string) {
  const matches = await findAll(doc, text);
  const marks = [];
  for (const match of matches) {
    const { annotation } = await doc.page(match.page).annotations.create({
      subtype: 'redact',
      quadPoints: match.segments.map((segment) => segment.quad),
      interiorColor: '#000000',
    });
    marks.push(annotation.ref);
  }
  if (marks.length) await doc.redaction.apply({ annotations: marks });
  return doc.download({ mode: 'rewrite' });
}

/** Writes a line of text near the top-left corner of the first page. */
export async function stampText(doc: DocumentHandle, contents: string) {
  const { pages } = await doc.pages.list();
  await doc.page(pages[0].ref).annotations.create({
    subtype: 'free-text',
    box: { x: 24, y: 24, width: 240, height: 24 },
    contents,
    fontSize: 12,
    strokeWidth: 0,
  });
}

/** Fills text fields by name, and says which names the form doesn't have. */
export async function fillForm(doc: DocumentHandle, values: Record<string, string>) {
  const { fields } = await doc.forms.list();
  const missing: string[] = [];
  for (const [name, value] of Object.entries(values)) {
    const field = fields.find((field) => field.name === name);
    if (field) await doc.forms.setValue(field.ref, { value });
    else missing.push(name);
  }
  return missing;
}

export const save = async (doc: DocumentHandle, path: string) => writeFile(path, await doc.download());
```

- **Rendering needs no canvas.** PNG and BMP work as they are. WebP fails with `NotImplemented`
  *(tested)* unless you give `localEngine()` an `imageEncoder`, for example one built on `sharp`.
- **Other field kinds take other values**: a checkbox `{ checked: true }`, a list
  `{ selectedValues: [...] }`. See "Fill in a field" in
  [forms.md](https://www.embedpdf.com/docs/engine/forms.md).
- **Large files**: `doc.downloadToFile(path)` writes to disk without the bytes passing through
  JavaScript.
- **Alpine, ARM and Windows have native builds.** Elsewhere, or with
  `localEngine({ runtime: { prefer: 'wasm' } })`, the engine runs as WebAssembly. Installing with
  `--omit=optional` drops the native build.
- **On a server**, create the engine when the process starts and destroy it when it stops, not per
  request. Close every document, also when the work fails, as `withPdf` does.
