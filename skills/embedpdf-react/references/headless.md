# Headless in React

Tested on 3.10.0: scroll, zoom, thumbnails, search, highlight and download.

In the Next.js App Router, the file that renders `<Viewer>` starts with `'use client'`.

`pdf.ts`:

```ts
import { localEngine } from '@embedpdf/engine';
import { annotationPlugin } from '@embedpdf/react/annotation';
import { interactionPlugin } from '@embedpdf/react/interaction';
import { renderPlugin } from '@embedpdf/react/render';
import { createCapabilityToken } from '@embedpdf/react/runtime';
import { searchPlugin } from '@embedpdf/react/search';
import { selectionPlugin } from '@embedpdf/react/selection';
import { stagePlugin, type StageCapability } from '@embedpdf/react/stage';

// Once per app, outside any component: <Viewer> reads both once.
export const engine = localEngine();

// Thumbnails are a second Stage over the same document, so it needs a token of its own.
export const ThumbsToken = createCapabilityToken<StageCapability>('stage-thumbs');

export const plugins = [
  stagePlugin(),
  stagePlugin({
    id: 'stage-thumbs',
    token: ThumbsToken,
    interaction: false,
    zoomGestures: false,
    zoom: { pageWidth: 120 },
  }),
  renderPlugin(),
  interactionPlugin(),
  selectionPlugin(),
  searchPlugin(),
  annotationPlugin(),
];
```

`Reader.tsx`:

```tsx
import { AnnotationLayer } from '@embedpdf/react/annotation';
import { useInteraction, useInteractionState } from '@embedpdf/react/interaction';
import { RenderLayer } from '@embedpdf/react/render';
import { DocumentGate, saveFile, useDocuments, Viewer, type OpenInput } from '@embedpdf/react/runtime';
import { SearchLayer, useSearch, useSearchState } from '@embedpdf/react/search';
import { SelectionLayer } from '@embedpdf/react/selection';
import { Stage, useStage, useStageState } from '@embedpdf/react/stage';
import { engine, plugins, ThumbsToken } from './pdf';

// The local engine opens bytes, not URLs.
const source = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};
const initialDocuments = [{ source }];

export function Reader() {
  return (
    <Viewer engine={engine} plugins={plugins} initialDocuments={initialDocuments}>
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
        <DocumentGate fallback={<p>Loading…</p>}>
          <Toolbar />
          <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
            <Thumbnails />
            <Stage style={{ flex: 1, minWidth: 0 }}>
              {() => (
                <>
                  <RenderLayer />
                  <SearchLayer />
                  <SelectionLayer />
                  <AnnotationLayer />
                </>
              )}
            </Stage>
          </div>
        </DocumentGate>
      </div>
    </Viewer>
  );
}

// Hooks need <Viewer> above them, and <DocumentGate> when they need a document.
function Toolbar() {
  const stage = useStage();
  const { zoomLevel, currentPageIndex, pageCount } = useStageState();
  const search = useSearch();
  const { hitCount, activeHitIndex } = useSearchState();
  const interaction = useInteraction();
  const highlighting = useInteractionState((state) => state.activeToolId === 'highlight');
  const documents = useDocuments();

  return (
    <div role="toolbar">
      <button onClick={() => stage.zoomOut()}>Zoom out</button>
      <output>{Math.round(zoomLevel * 100)}%</output>
      <button onClick={() => stage.zoomIn()}>Zoom in</button>
      <button onClick={() => stage.previousPage()}>Previous page</button>
      <output>
        {currentPageIndex + 1} / {pageCount}
      </output>
      <button onClick={() => stage.nextPage()}>Next page</button>
      <input
        type="search"
        aria-label="Search"
        onChange={(event) => void search.search({ text: event.target.value })}
      />
      <output>
        {hitCount ? activeHitIndex + 1 : 0} of {hitCount}
      </output>
      <button onClick={() => search.nextHit()}>Next match</button>
      <button
        aria-pressed={highlighting}
        onClick={() => interaction.activateTool(highlighting ? 'pointer' : 'highlight')}
      >
        Highlight
      </button>
      <button onClick={async () => saveFile(await documents.download(), 'report.pdf')}>
        Download
      </button>
    </div>
  );
}

function Thumbnails() {
  const main = useStage();
  const current = useStageState((state) => state.currentPageIndex);

  return (
    <Stage token={ThumbsToken} style={{ width: 160 }}>
      {(page) => (
        <button
          aria-label={`Page ${page.pageIndex + 1}`}
          aria-current={page.pageIndex === current}
          onClick={() => main.goToPage(page.ref)}
          style={{ position: 'absolute', inset: 0, padding: 0, border: 0 }}
        >
          <RenderLayer thumbnail />
        </button>
      )}
    </Stage>
  );
}
```

- **A feature needs its plugin and, if it draws on the page, its layer.** Forgetting the layer gives
  no error, only nothing on screen. Selection and annotation also need `interactionPlugin()`.
- **Every plugin has the same hooks**: `useX()` (its API; never re-renders), `useXState(select?)`,
  `useXEvent(pick, handler)`, `useXSettings()`. Pick one value from the state to re-render less.
- **`engine` and `plugins` are read once.** Give `<Viewer>` a new `key` to change them.
- **Author of new annotations**: `identity={{ displayName }}` on `<Viewer>`; without it, it's empty.
- **Menu on selected text**: `<SelectionMenu>` from `/selection`, with
  `annotation.createFromSelection('highlight')`. See "Add a selection menu" in [text/selection.md](https://www.embedpdf.com/docs/headless/react/text/selection.md).
- **Menu on a selected highlight**: `<AnnotationMenu>` from `/annotation`. See "Add a menu" in [annotations/selecting.md](https://www.embedpdf.com/docs/headless/react/annotations/selecting.md).
- **Pen color**: `annotation.tools.updateDefaults('highlight', { color })`.
- **Locked or broken PDFs, files the user picks**: "Loading, errors and passwords" in
  [documents/opening.md](https://www.embedpdf.com/docs/headless/react/documents/opening.md).
