# Saving annotations in React

Tested on 3.10.0: reload, switching documents at once after a change, fast clicks between documents,
deleting an annotation that came with the PDF, and undoing a deletion.

## The whole PDF (default)

Three files. The first two know nothing about React.

`pdf-store.ts`:

```ts
// Replace with your API when there is one.
const db = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('pdf-reviews', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('pdfs');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
let opened: Promise<IDBDatabase> | undefined; // opened on first use, so importing is safe on a server

export async function loadPdf(id: string): Promise<Uint8Array | undefined> {
  const request = (await (opened ??= db())).transaction('pdfs').objectStore('pdfs').get(id);
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePdf(id: string, bytes: Uint8Array): Promise<void> {
  const tx = (await (opened ??= db())).transaction('pdfs', 'readwrite');
  tx.objectStore('pdfs').put(bytes, id);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
```

`pdf-session.ts`:

```ts
import type { Viewer } from '@embedpdf/viewer-react';
import { loadPdf, savePdf } from './pdf-store';

export interface Report {
  id: string;
  url: string;
}
export type SaveState = 'saved' | 'saving' | 'error';

/** Opens one report at a time in the viewer, and stores every change. One session per viewer. */
export function createSession(viewer: Viewer, onState: (state: SaveState) => void = () => {}) {
  type Doc = { id: string; dirty: boolean; saving: Promise<void> | null; stops: (() => void)[] };
  let current: Doc | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  // One save at a time; a change during a save starts another round.
  function save(doc: Doc): Promise<void> {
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

  async function openNow(report: Report) {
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
    const doc: Doc = { id: report.id, dirty: false, saving: null, stops: [] };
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
    open(report: Report): Promise<void> {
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

`ReportViewer.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { PDFViewer, type Viewer, type ViewerConfig } from '@embedpdf/viewer-react';
import { createSession, type Report, type SaveState } from './pdf-session';

// Outside the component: these are read once, and a stable object keeps React out of it.
// Every change is saved, so the viewer's own question before leaving is off; ours is below.
const config: ViewerConfig = { identity: { displayName: 'Rina' }, warnBeforeLeaving: false };

export function ReportViewer({ report }: { report: Report }) {
  const [session, setSession] = useState<ReturnType<typeof createSession> | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const { id, url } = report;

  // Strict Mode and a remount bring a new viewer, so a session belongs to a viewer, not to a ref.
  const onReady = (viewer: Viewer) => setSession(createSession(viewer, setSaveState));

  useEffect(() => {
    session?.open({ id, url }).catch(console.error); // show this to the user
  }, [session, id, url]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (session?.hasUnsaved()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [session]);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <p role="status">{saveState}</p>
      <PDFViewer {...config} onReady={onReady} style={{ flex: 1, minHeight: 0 }} />
    </div>
  );
}
```

- Don't create the session in a ref guarded by "only once": Strict Mode mounts the viewer twice, and
  the first `viewer` is closed by then.
- **Leaving the page inside your app** unmounts the viewer, and its calls then fail with
  `instance-closed`. Wait for `session.flush()` before you navigate.
- A reload within milliseconds of a change can still lose it: the `beforeunload` question is all you
  can do there.
- `[kernel] PluginError: a state update after the instance closed` in the console means the pen was still
  active when its document closed. No annotation is lost, and `activateDefaultTool()` before closing
  avoids it *(tested)*.
- `download()` clears the viewer's own unsaved flag even when your upload then fails, which is why
  the session keeps its own `dirty`.
- To start a report over, delete its stored copy. The original at `url` never changes.

## Only the annotations, as JSON

For when notes must live apart from a PDF that never changes. Install `@embedpdf/react` (same version)
for `AnnotationTransfer`, which also carries the drawings of stamps and attached files:

```ts
import { AnnotationTransfer } from '@embedpdf/react/annotation';

const annotation = viewer.forDocument(documentId).get('annotation');
const text = AnnotationTransfer.stringify(await annotation.export()); // store this

// in viewer.documents.onOpened, before you start listening for changes
await annotation.import(await AnnotationTransfer.parse(text), { history: false });
```

- Importing twice doesn't duplicate anything, and `history: false` keeps it out of Undo.
- **It can't store an edit or a deletion of an annotation that came with the PDF**: the original is
  back after a reload. If people may change those, store the whole PDF.
- The two traps are the same: listen to `onResynced` as well, and save before you switch.
