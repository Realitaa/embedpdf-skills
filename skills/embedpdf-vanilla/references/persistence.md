# Saving annotations in plain JavaScript

Tested on 3.10.0: reload, switching documents at once after a change, fast clicks between documents,
deleting an annotation that came with the PDF, and undoing a deletion.

## The whole PDF (default)

Four files, to be served over HTTP: modules and `fetch` don't work from `file://`. With a bundler,
import from `@embedpdf/viewer` instead of the CDN; the rest stays the same.

`pdf-store.js`:

```js
// Replace with your API when there is one.
const db = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open('pdf-reviews', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('pdfs');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
let opened; // opened on first use, so importing is safe on a server

export async function loadPdf(id) {
  const request = (await (opened ??= db())).transaction('pdfs').objectStore('pdfs').get(id);
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePdf(id, bytes) {
  const tx = (await (opened ??= db())).transaction('pdfs', 'readwrite');
  tx.objectStore('pdfs').put(bytes, id);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
```

`pdf-session.js`:

```js
import { loadPdf, savePdf } from './pdf-store.js';

/** Opens one report at a time in the viewer, and stores every change. One session per viewer. */
export function createSession(viewer, onState = () => {}) {
  let current = null; // { id, dirty, saving, stops }
  let queue = Promise.resolve();

  // One save at a time; a change during a save starts another round.
  function save(doc) {
    doc.dirty = true;
    onState('saving');
    doc.saving ??= (async () => {
      try {
        while (doc.dirty) {
          doc.dirty = false;
          // download() waits for changes still being processed
          await savePdf(doc.id, await viewer.documents.download(doc.id));
        }
        onState('saved');
      } catch (error) {
        doc.dirty = true; // not stored: show it, and let the user retry with flush()
        onState('error');
        throw error;
      } finally {
        doc.saving = null;
      }
    })();
    return doc.saving;
  }

  async function openNow(report) {
    if (current?.id === report.id) return;
    if (current) {
      // A pen still active when its document closes logs an error, so put it down first.
      viewer.forDocument(current.id).get('interaction').activateDefaultTool();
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
    const doc = { id: report.id, dirty: false, saving: null, stops: [] };
    const changed = () => void save(doc).catch(console.error);
    const annotation = viewer.forDocument(doc.id).get('annotation');
    doc.stops.push(
      annotation.onCreated(changed),
      annotation.onUpdated(changed),
      annotation.onDeleted(changed),
      // Undoing a deletion fires none of the above, only these two.
      annotation.onResynced(() => {
        if (viewer.documents.get(doc.id)?.hasUnsavedChanges) changed();
      }),
      viewer.documents.onUnsavedChangesChanged((event) => {
        if (event.documentId === doc.id && event.hasUnsavedChanges) changed();
      }),
    );
    current = doc;
  }

  return {
    /** Queued, so fast clicks can't interleave. Rejects, and stays, when the last save fails. */
    open(report) {
      const next = queue.then(() => openNow(report));
      queue = next.catch(() => {});
      return next;
    },
    /** Wait for this before you unmount the viewer. */
    flush: async () => {
      await queue;
      if (current) await save(current);
    },
    hasUnsaved: () => !!current && (current.dirty || current.saving !== null),
  };
}
```

`review.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Reports</title>
    <style>
      body { margin: 0; height: 100vh; display: flex; flex-direction: column; }
      #viewer { flex: 1; min-height: 0; }
    </style>
  </head>
  <body>
    <nav id="reports"></nav>
    <p id="status" role="status"></p>
    <div id="viewer"></div>
    <script type="module" src="./review.js"></script>
  </body>
</html>
```

`review.js`:

```js
import EmbedPDF from 'https://cdn.jsdelivr.net/npm/@embedpdf/viewer@3/dist/embedpdf.js';
import { createSession } from './pdf-session.js';

const reports = [
  { id: 'r1', name: 'Quarterly report', url: '/report.pdf' },
  { id: 'r2', name: 'Welcome', url: '/welcome.pdf' },
];

EmbedPDF.init({
  target: '#viewer',
  identity: { displayName: 'Rina' },
  warnBeforeLeaving: false, // every change is saved; the question below covers the rest
  onReady(viewer) {
    const status = document.getElementById('status');
    const session = createSession(viewer, (state) => (status.textContent = state));
    const open = (report) => session.open(report).catch((error) => (status.textContent = error.message));

    for (const report of reports) {
      const button = document.createElement('button');
      button.textContent = report.name;
      button.addEventListener('click', () => open(report));
      document.getElementById('reports').append(button);
    }
    addEventListener('beforeunload', (event) => {
      if (session.hasUnsaved()) event.preventDefault();
    });
    open(reports[0]);
  },
});
```

- **Before you remove the viewer from the page**, wait for `session.flush()`. Its calls fail with
  `instance-closed` afterwards.
- A reload within milliseconds of a change can still lose it: the `beforeunload` question is all you
  can do there.
- `[kernel] PluginError: a state update after the instance closed` in the console means the pen was still
  active when its document closed. No annotation is lost, and `activateDefaultTool()` before closing
  avoids it *(tested)*.
- `download()` clears the viewer's own unsaved flag even when your upload then fails, which is why
  the session keeps its own `dirty`.
- To start a report over, delete its stored copy. The original at `url` never changes.

## Only the annotations, as JSON

For when notes must live apart from a PDF that never changes. `annotation.export()` gives a bundle
that holds bytes when there are stamps, so it isn't always plain JSON. With a bundler, install
`@embedpdf/plugin-annotation` (same version) and use its `AnnotationTransfer.stringify()` and
`parse()`; see "Export and import" in
[annotations/saving.md](https://www.embedpdf.com/docs/headless/react/annotations/saving.md).

- Importing twice doesn't duplicate anything. Pass `{ history: false }` to keep it out of Undo.
- **It can't store an edit or a deletion of an annotation that came with the PDF**: the original is
  back after a reload. If people may change those, store the whole PDF.
- The two traps are the same: listen to `onResynced` as well, and save before you switch.
