# Annotations that v2 stored

What did the app store?

- **Whole PDFs**, from `saveAsCopy()` or a download: nothing to do. v3 reads them, with authors, dates,
  comments and replies *(tested)*. One loss: v2 kept the angle of a rotated shape where v3 doesn't look,
  so it shows correctly but its box is upright when you edit it.
- **JSON from `exportAnnotations()`**: v3 can't read it, and `import()` throws. Convert it
  first, with the function below.

## Convert v2 JSON

Tested by comparing it, kind by kind, with the PDF v2 saved from the same data: highlight, underline,
squiggly, strikeout, ink, square, circle, line, polyline, polygon, text box and comment, with colors,
authors, dates and replies. Rotated shapes keep their angle. Ink looks a little smoother.

`v2-notes.ts`:

```ts
import type { AnnotationBundle, PageRef } from '@embedpdf/engine';

type Page = { index: number; ref: PageRef; size: { width: number; height: number } };

// v2 stored numbers where v3 has names.
const KINDS: Record<number, string> = {
  1: 'text', 3: 'free-text', 4: 'line', 5: 'square', 6: 'circle', 7: 'polygon', 8: 'polyline',
  9: 'highlight', 10: 'underline', 11: 'squiggly', 12: 'strikeout', 15: 'ink',
};
const LINE_ENDINGS = ['none', 'square', 'circle', 'diamond', 'open-arrow', 'closed-arrow', 'butt',
  'r-open-arrow', 'r-closed-arrow', 'slash'];
const FONTS = ['courier', 'courier-bold', 'courier-bold-oblique', 'courier-oblique', 'helvetica',
  'helvetica-bold', 'helvetica-bold-oblique', 'helvetica-oblique', 'times-roman', 'times-bold',
  'times-bold-italic', 'times-italic'];

const boxOf = ({ origin, size }: any) => ({ x: origin.x, y: origin.y, width: size.width, height: size.height });
const quadOf = (rect: any) => {
  const { x, y, width, height } = boxOf(rect);
  return {
    upperLeft: { x, y },
    upperRight: { x: x + width, y },
    lowerLeft: { x, y: y + height },
    lowerRight: { x: x + width, y: y + height },
  };
};

/**
 * Turns what v2's exportAnnotations() gave, as stored JSON, into a bundle for v3's import().
 * `pages` are the pages of the open document. Look at `skipped`: stamps, images and links are there.
 */
export function bundleFromV2(items: { annotation: any }[], pages: readonly Page[]) {
  const skipped = items.filter(({ annotation: a }) => !KINDS[a.type] || !pages[a.pageIndex]);
  const kept = items.filter((item) => !skipped.includes(item)).map((item) => item.annotation);
  // Numbers of our own, only to connect replies: the import gives every note its real ref.
  const refs = new Map(kept.map((a, i) => [a.id, { kind: 'objectNumber', page: pages[a.pageIndex].ref, objectNumber: 1_000_000 + i }]));

  const data = kept.map((a) => {
    const subtype = KINDS[a.type];
    const drawn = {
      color: a.strokeColor,
      interiorColor: a.color === 'transparent' ? null : a.color,
      strokeWidth: a.strokeWidth,
      borderStyle: a.strokeStyle === 2 ? 'dashed' : 'solid',
      dashArray: a.strokeStyle === 2 ? (a.strokeDashArray ?? [3]) : null,
    };
    const placed = { box: boxOf(a.unrotatedRect ?? a.rect), rotation: a.rotation || null };
    const ends = a.lineEndings && {
      start: LINE_ENDINGS[a.lineEndings.start] ?? 'none',
      end: LINE_ENDINGS[a.lineEndings.end] ?? 'none',
    };
    const shapes: Record<string, () => object> = {
      'text': () => ({ color: a.strokeColor ?? a.color, icon: 'comment' }),
      'free-text': () => ({
        ...placed,
        color: a.strokeColor ?? '#000000',
        interiorColor: a.color && a.color !== 'transparent' ? a.color : null,
        strokeWidth: a.strokeWidth ?? 0,
        fontFamily: FONTS[a.fontFamily] ?? 'helvetica',
        fontSize: a.fontSize,
        fontColor: a.fontColor,
        textAlign: ['left', 'center', 'right'][a.textAlign] ?? 'left',
        verticalAlign: ['top', 'middle', 'bottom'][a.verticalAlign] ?? 'top',
        ...(a.calloutLine && { calloutLine: a.calloutLine, lineEnding: LINE_ENDINGS[a.lineEnding] ?? 'none' }),
      }),
      'line': () => ({ ...drawn, linePoints: a.linePoints, lineEndings: ends }),
      'polyline': () => ({ ...drawn, vertices: a.vertices, lineEndings: ends }),
      'polygon': () => ({ ...drawn, vertices: a.vertices }),
      'square': () => ({ ...drawn, ...placed }),
      'circle': () => ({ ...drawn, ...placed }),
      'ink': () => ({ color: a.strokeColor ?? a.color, strokeWidth: a.strokeWidth, inkList: a.inkList.map((line: any) => line.points) }),
    };
    const markup = () => ({ color: a.strokeColor ?? a.color, quadPoints: a.segmentRects.map(quadOf) });
    const to = refs.get(a.inReplyToId);
    const all = {
      subtype,
      ref: refs.get(a.id),
      page: pages[a.pageIndex].ref,
      nm: a.id, // the same note is never imported twice
      rect: boxOf(a.rect),
      author: a.author ?? null,
      createdAt: a.created ?? null,
      modifiedAt: a.modified ?? a.created ?? null,
      contents: a.contents ?? null,
      subject: a.subject ?? null,
      opacity: a.opacity ?? 1,
      reply: to ? { to, type: a.replyType === 2 ? 'group' : 'reply' } : null,
      print: true,
      ...Object.fromEntries((a.flags ?? []).map((flag: string) => [flag, true])),
      ...(shapes[subtype] ?? markup)(),
    };
    // A key without a value is left to v3's default.
    return Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));
  });

  const bundle = {
    format: 'embedpdf/annotations',
    version: 1,
    pages: pages.map((page) => ({ page: page.ref, position: page.index, size: page.size })),
    items: data.map((item) => ({ data: item, resources: {} })),
    resources: {},
  } as unknown as AnnotationBundle;
  return { bundle, skipped };
}
```

**Stamps, images, signatures, links and attached files come back in `skipped`.** `JSON.stringify()`
turned the drawing of a v2 stamp into `{}`, so unless the app encoded it in some other way, it isn't in
the data. Tell the user how many there are; don't drop them silently.

## Use it once, and keep the original

Convert when the document opens and there's no v3 copy yet. Write the v3 copy under a **new key**, and
leave v2's data alone, so you can go back. Vue, headless; the calls are the same everywhere:

`SavedNotes.vue`:

```vue
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { AnnotationTransfer, useAnnotation } from '@embedpdf/vue/annotation';
import { useDocumentId, useDocuments } from '@embedpdf/vue/runtime';
import { bundleFromV2 } from './v2-notes';

const id = useDocumentId().value!; // inside <DocumentGate>
const documents = useDocuments();
const annotation = useAnnotation();
const count = ref(0);
const mine = () => annotation.list().filter((note) => note.author === 'Rina' && note.subtype !== 'popup');

let saving = Promise.resolve();
function save() {
  count.value = mine().length;
  saving = saving
    .then(async () => {
      const bundle = await annotation.export({ refs: mine().map((note) => note.ref) });
      localStorage.setItem(`notes-v3:${id}`, AnnotationTransfer.stringify(bundle));
    })
    .catch(console.error);
}

const stops: (() => void)[] = [];
onMounted(async () => {
  const saved = localStorage.getItem(`notes-v3:${id}`);
  const old = localStorage.getItem(`notes:${id}`); // v2's JSON: read it, never write it
  if (saved) await annotation.import(await AnnotationTransfer.parse(saved), { history: false });
  else if (old) {
    const { bundle, skipped } = bundleFromV2(JSON.parse(old), documents.listPages(id));
    const { dropped } = await annotation.import(bundle, { history: false });
    if (skipped.length || dropped.length) console.warn('Not moved from v2:', skipped, dropped);
    save();
  }
  count.value = mine().length;
  stops.push(annotation.onCreated(save), annotation.onUpdated(save), annotation.onDeleted(save), annotation.onResynced(save));
});
onBeforeUnmount(() => stops.forEach((stop) => stop()));
</script>

<template>
  <p role="status">{{ count }} notes saved</p>
</template>
```

- `import()` keeps the stored author and dates, and `nm` keeps v2's id, so importing the same note twice
  adds nothing.
- In the viewer, do the same in `viewer.documents.onOpened`, with
  `viewer.forDocument(id).get('annotation')` and `viewer.documents.listPages(id)`.
- The filter on the author is this app's. If v2 stored everything, the PDF's own annotations are in the
  data too. The import recognizes them by their name and adds none twice *(tested)*, but an annotation
  without a name (`nm` in v3's `list()`) got a new id from v2 at every load: leave those out by
  comparing kind, page and position.
- JSON can't hold an edit or a deletion of an annotation that came with the PDF; that was so in v2 too.
  Moving is a good moment to store whole PDFs instead: open, import the converted notes, then keep
  `await documents.download(id)`.
- For notes in a database, convert them in one go in Node with `@embedpdf/engine`: `engine.open()`,
  `doc.pages.list()`, `bundleFromV2()`, `doc.annotations.import()`. Try it on a copy first.
