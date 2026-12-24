# Saving annotations

Tested on 3.10.0: reload, switching documents at once after a change, fast clicks between documents,
deleting an annotation that came with the PDF, and undoing a deletion.

## The whole PDF (default)

`pdf-store.ts`:

```ts
// Replace with your API when there is one.
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open('pdf-reviews', 1);
  request.onupgradeneeded = () => request.result.createObjectStore('pdfs');
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function loadPdf(id: string): Promise<Uint8Array | undefined> {
  const request = (await db).transaction('pdfs').objectStore('pdfs').get(id);
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePdf(id: string, bytes: Uint8Array): Promise<void> {
  const tx = (await db).transaction('pdfs', 'readwrite');
  tx.objectStore('pdfs').put(bytes, id);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
```

`ReportViewer.vue`:

```vue
<script setup lang="ts">
import { PDFViewer, type Viewer, type ViewerConfig } from '@embedpdf/viewer-vue';
import { loadPdf, savePdf } from './pdf-store';

const props = defineProps<{ report: { id: string; url: string } }>();
// Every change is saved, so only warn on leaving while a save is still running (see below).
const config: ViewerConfig = { identity: { displayName: 'Rina' }, warnBeforeLeaving: false };

let viewer: Viewer | null = null;
let current: { id: string; dirty: boolean; saving: Promise<void> | null; stops: (() => void)[] } | null = null;
let queue: Promise<unknown> = Promise.resolve();

// One save at a time; a change during a save starts another round.
function save(doc: NonNullable<typeof current>) {
  doc.dirty = true;
  doc.saving ??= (async () => {
    try {
      while (doc.dirty) {
        doc.dirty = false;
        // download() waits for changes still being processed
        await savePdf(doc.id, await viewer!.documents.download(doc.id));
      }
    } catch (error) {
      doc.dirty = true; // not stored: show it, and let the user retry
      throw error;
    } finally {
      doc.saving = null;
    }
  })();
  return doc.saving;
}

async function openNow(report: { id: string; url: string }) {
  if (!viewer || current?.id === report.id) return;
  if (current) {
    await save(current); // always, even with no known change: events come after the engine is done
    current.stops.forEach((stop) => stop());
    await viewer.documents.close(current.id);
    current = null;
  }
  let bytes = await loadPdf(report.id);
  if (!bytes) {
    const response = await fetch(report.url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    bytes = new Uint8Array(await response.arrayBuffer());
  }
  // Opening bytes lets you choose the document id: use your record's.
  await viewer.documents.open({ kind: 'bytes', id: report.id, bytes }, { name: report.id });
  const doc = { id: report.id, dirty: false, saving: null, stops: [] as (() => void)[] };
  const changed = () => void save(doc).catch(console.error);
  const annotation = viewer.forDocument(doc.id).get('annotation');
  doc.stops.push(
    annotation.onCreated(changed),
    annotation.onUpdated(changed),
    annotation.onDeleted(changed),
    // Undoing a deletion fires none of the above, only these two.
    annotation.onResynced(() => {
      if (viewer?.documents.get(doc.id)?.hasUnsavedChanges) changed();
    }),
    viewer.documents.onUnsavedChangesChanged((event) => {
      if (event.documentId === doc.id && event.hasUnsavedChanges) changed();
    }),
  );
  current = doc;
}

// Queued, so fast clicks between reports can't interleave.
function open(report: { id: string; url: string }) {
  const next = queue.then(() => openNow(report));
  queue = next.catch(() => {});
  return next;
}

function onReady(ready: Viewer) {
  viewer = ready;
  open(props.report).catch(console.error);
}

defineExpose({ open, hasUnsaved: () => !!current && (current.dirty || current.saving !== null) });
</script>

<template>
  <PDFViewer v-bind="config" style="height: 100%" @ready="onReady" />
</template>
```

- The parent calls `open(report)` to switch; wait for it, and stay on the current report if it rejects.
- Before the page unloads, warn while `hasUnsaved()` is true: a reload within milliseconds of a
  change can still lose it.
- `download()` clears the unsaved flag even when your upload then fails, so keep your own `dirty`.
- To start over, delete the stored copy. The original at `url` never changes.

## The annotation bundle, when notes must live apart from the PDF

Tested on 3.10.0 with reload, fast document switching, and deletion. Also install `@embedpdf/vue`
(same version) for `AnnotationTransfer`, which handles the binary parts of stamps and attachments;
plain `JSON.stringify` isn't enough for those.

```vue
<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { PDFViewer, type Viewer, type ViewerConfig } from '@embedpdf/viewer-vue';
import { AnnotationTransfer } from '@embedpdf/vue/annotation';

const src = ref('/first.pdf');
const viewer = shallowRef<Viewer | null>(null);
// Every change is saved, so the browser's "leave page?" question would only confuse.
const config: ViewerConfig = { identity: { displayName: 'Rina' }, warnBeforeLeaving: false };

const key = (id: string) => `annotations:${id}`;
const timers = new Map<string, number>();
const restored = new Set<string>(); // safe to save: saving earlier would overwrite the stored notes

async function save(v: Viewer, id: string) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const bundle = await v.forDocument(id).get('annotation').export();
  localStorage.setItem(key(id), AnnotationTransfer.stringify(bundle)); // or your API
}

function onReady(v: Viewer) {
  viewer.value = v;
  v.documents.onClosed(({ documentId }) => restored.delete(documentId));
  v.documents.onOpened(async ({ documentId }) => {
    const annotation = v.forDocument(documentId).get('annotation');
    const stored = localStorage.getItem(key(documentId));
    if (stored) {
      // history: false, so the user's first Undo doesn't remove what you restored
      await annotation.import(await AnnotationTransfer.parse(stored), { history: false });
    }
    // Listen only after restoring, or the import triggers a save of its own.
    const queue = () => {
      clearTimeout(timers.get(documentId));
      timers.set(documentId, window.setTimeout(() => save(v, documentId), 400));
    };
    annotation.onCreated(queue);
    annotation.onUpdated(queue);
    annotation.onDeleted(queue);
    annotation.onResynced(queue); // undoing a deletion fires only this
    restored.add(documentId);
  });
}

// Setting src drops the open document, so save first, even if no timer is waiting: onCreated fires
// only once the engine has finished, and a quick switch gets there earlier. export() waits for it.
async function show(next: string) {
  const v = viewer.value;
  const id = v?.documents.getActiveId();
  if (v && id && restored.has(id)) await save(v, id);
  src.value = next;
}
</script>

<template>
  <PDFViewer :src="src" v-bind="config" style="height: 100vh" @ready="onReady" />
</template>
```

A reload inside the 400 ms still loses the last change. Shorten the delay or show a "Saved" state
if that matters.

**The limit.** `import` adds annotations and skips names the page already has, so restoring twice
is safe. But it can't replay an edit or deletion of an annotation that came with the PDF: the
original is there again after reload. If users may change those, store the PDF.
