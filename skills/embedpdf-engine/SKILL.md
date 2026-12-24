---
name: embedpdf-engine
description: Work on PDF files from code with the EmbedPDF v3 engine (@embedpdf/engine), without a viewer UI, in Node.js or the browser. Use whenever a script, server, CLI, job or web app with this package needs to read or extract text, search, highlight, annotate, fill in or read forms, redact, sign, render pages to images, reorder, split or merge pages, or save PDFs in JavaScript or TypeScript, also when replacing pdf-lib, pdf.js or @embedpdf/pdfium for that. To show PDFs to people with a toolbar or pages on screen, use the embedpdf skill for that framework instead.
---

# EmbedPDF engine v3

Unofficial skill. Behaviour marked *(tested)* was observed on 3.10.0, in Node 22 and Chromium.

`npm i @embedpdf/engine` is the only package you need: PDFium comes with it, as native code in Node
and as WebAssembly in a Web Worker in browsers. The v2 packages `@embedpdf/engines`,
`@embedpdf/pdfium` and `@embedpdf/models` have another API: don't mix them in, and don't write from
memory of them (`createPdfiumEngine`, `openDocumentBuffer`, `PdfAnnotationSubtype`). To move old code,
use the `embedpdf-migrate` skill.

## The shape of every program

`highlight.ts`:

```ts
import { readFile, writeFile } from 'node:fs/promises';
import { localEngine, type DocumentHandle, type Engine } from '@embedpdf/engine';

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

/** Highlights every match, and says how many there were. */
export async function highlight(engine: Engine, input: string, output: string, text: string) {
  const doc = await engine.open({ kind: 'bytes', bytes: await readFile(input) });
  try {
    if (doc.security.passwordPrompt.state === 'required') throw new Error(`${input} needs a password`);
    const matches = await findAll(doc, text);
    for (const match of matches) {
      await doc.page(match.page).annotations.create({
        subtype: 'highlight',
        quadPoints: match.segments.map((segment) => segment.quad), // one per line it covers
        color: '#ffd700',
      });
    }
    await writeFile(output, await doc.download());
    return matches.length;
  } finally {
    await doc.close(); // frees the file; changes you didn't download are gone
  }
}

if (import.meta.main) {
  const [input, output, text] = process.argv.slice(2);
  const engine = localEngine(); // one per process, for any number of documents
  try {
    console.log(`${await highlight(engine, input, output, text)} matches highlighted`);
  } finally {
    await engine.destroy(); // or the process may not exit
  }
}
```

- **One engine for the whole process or app.** It starts PDFium on the first `open()`.
- **Search in a loop, until `nextCursor` is `null`.** One `query()` gave 267 of 1700 matches in a long
  file *(tested)*. Redacting only those would leave the rest readable.
- **Pages are named by `ref`, not by number.** `const { pages } = await doc.pages.list()`, then
  `doc.page(pages[0].ref)`. Matches, annotations and fields carry the ref of their page.
- **Positions are points from the page's top-left, y down**, as on a screen. Other PDF libraries,
  pdf-lib among them, count from the bottom: don't flip y here.
- **Annotations are plain data** with a string `subtype`: `'highlight'`, `'free-text'`, `'square'`,
  `'ink'`, `'stamp'`, `'redact'`. Colors are `'#rrggbb'`.
- **A locked PDF doesn't fail `open()`.** Every read after it does, with `DocPasswordRequired`: check
  `doc.security.passwordPrompt.state` first *(tested)*. A file that isn't a PDF fails `open()` with
  `DocOpenFailed` *(tested)*.
- **Branch on error codes**: `EngineError.is(error, EngineErrorCode.DocOpenFailed)`.

Node specifics, forms, images and page work: [references/node.md](references/node.md).
In the browser: [references/browser.md](references/browser.md).

## Three ways to leak or break a file

- **A redaction needs every match**, so use `findAll` above, and check the text of the result.
- **A redaction isn't done until you save with `rewrite`.** Create `redact` annotations, apply them
  with `doc.redaction.apply({ annotations })`, then `doc.download({ mode: 'rewrite' })`. The default
  save only adds to the end of the file, so the removed text is still in it *(tested)*. The same goes
  for anything sensitive you delete.
- **A signed document wants the opposite.** Keep the default, incremental save: a rewrite would break
  the signatures, so the engine refuses it with `ProtectedDocument`.

## Text in other scripts

The engine draws Latin, Hebrew and Arabic by itself. Text it writes in another script, such as
Chinese, Japanese, Korean or Thai, needs a font, or it stays blank:

```ts
const engine = localEngine({
  fallbackFonts: [{ key: 'noto-cjk', familyName: 'Noto Sans CJK', url: '/fonts/NotoSansCJK.ttf' }],
});
```

See "Fonts" in `documents/fonts.md` for bytes instead of a URL, and for fonts used by name.

## Look things up, don't guess

Every docs page has a Markdown version. Pages are long, so save one to a file, list its headings with
`grep '^#'`, and read only the section you need:
`https://www.embedpdf.com/docs/engine/<page>.md`, with

- `setup` (every engine option), `documents/opening`, `documents/pages`, `documents/rendering`,
  `documents/saving`, `documents/changes` (several writes as one, undo), `documents/redaction`,
  `documents/fonts`, `documents/metadata`
- `text/extraction`, `text/search`, `text/selection-and-geometry`
- `annotations`, `annotations/text-markup`, `annotations/free-text`, `annotations/stamps`,
  `annotations/import-export`
- `forms`, `forms/authoring`, `forms/signatures`
- `concepts/coordinates`, `concepts/errors-and-cancelling`, `concepts/permissions`

Offline, read the `.d.ts` files in `node_modules/@embedpdf/engine-core/dist`.

## Check the file, not the return value

Open the output again and read back what you wrote: the annotations, the field values, the text that
should be gone. Render a page to PNG and look at it when the result is visual.
