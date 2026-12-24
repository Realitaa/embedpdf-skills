# Headless in Svelte

Tested on 3.10.0: scroll, zoom, thumbnails, search, highlight and download.

Needs Svelte 5.29 or later. In SvelteKit, render the headless viewer in the browser only: behind
`{#if browser}` (from `$app/environment`), or with `export const ssr = false` in the page's
`+page.ts`.

`pdf.ts`:

```ts
import { localEngine } from '@embedpdf/engine';
import { annotationPlugin } from '@embedpdf/svelte/annotation';
import { interactionPlugin } from '@embedpdf/svelte/interaction';
import { renderPlugin } from '@embedpdf/svelte/render';
import { createCapabilityToken } from '@embedpdf/svelte/runtime';
import { searchPlugin } from '@embedpdf/svelte/search';
import { selectionPlugin } from '@embedpdf/svelte/selection';
import { stagePlugin, type StageCapability } from '@embedpdf/svelte/stage';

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

`Reader.svelte`:

```svelte
<script lang="ts" module>
  import { type OpenInput } from '@embedpdf/svelte/runtime';

  // The local engine opens bytes, not URLs.
  const source = async (): Promise<OpenInput> => {
    const response = await fetch('/report.pdf');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
  };
</script>

<script lang="ts">
  import { AnnotationLayer } from '@embedpdf/svelte/annotation';
  import { RenderLayer } from '@embedpdf/svelte/render';
  import { DocumentGate, Viewer } from '@embedpdf/svelte/runtime';
  import { SearchLayer } from '@embedpdf/svelte/search';
  import { SelectionLayer } from '@embedpdf/svelte/selection';
  import { Stage } from '@embedpdf/svelte/stage';
  import { engine, plugins } from './pdf';
  import Thumbnails from './Thumbnails.svelte';
  import Toolbar from './Toolbar.svelte';
</script>

<Viewer {engine} {plugins} initialDocuments={[{ source }]}>
  <div style="height: 100vh; display: flex; flex-direction: column">
    <DocumentGate>
      {#snippet fallback()}<p>Loading…</p>{/snippet}
      <Toolbar />
      <div style="flex: 1; min-height: 0; display: flex">
        <Thumbnails />
        <Stage style="flex: 1; min-width: 0">
          <RenderLayer />
          <SearchLayer />
          <SelectionLayer />
          <AnnotationLayer />
        </Stage>
      </div>
    </DocumentGate>
  </div>
</Viewer>
```

`Toolbar.svelte`:

```svelte
<!-- These functions need <Viewer> above them, and <DocumentGate> when they need a document. -->
<script lang="ts">
  import { useInteraction, useInteractionState } from '@embedpdf/svelte/interaction';
  import { saveFile, useDocuments } from '@embedpdf/svelte/runtime';
  import { useSearch, useSearchState } from '@embedpdf/svelte/search';
  import { useStage, useStageState } from '@embedpdf/svelte/stage';

  const stage = useStage();
  const search = useSearch();
  const interaction = useInteraction();
  const documents = useDocuments();
  // Reactive objects: read their fields where you use them, don't destructure.
  const view = useStageState();
  const found = useSearchState();
  const tool = useInteractionState();
  const highlighting = $derived(tool.activeToolId === 'highlight');
</script>

<div role="toolbar" tabindex="-1">
  <button onclick={() => stage.zoomOut()}>Zoom out</button>
  <output>{Math.round(view.zoomLevel * 100)}%</output>
  <button onclick={() => stage.zoomIn()}>Zoom in</button>
  <button onclick={() => stage.previousPage()}>Previous page</button>
  <output>{view.currentPageIndex + 1} / {view.pageCount}</output>
  <button onclick={() => stage.nextPage()}>Next page</button>
  <input
    type="search"
    aria-label="Search"
    oninput={(event) => search.search({ text: event.currentTarget.value })}
  />
  <output>{found.hitCount ? found.activeHitIndex + 1 : 0} of {found.hitCount}</output>
  <button onclick={() => search.nextHit()}>Next match</button>
  <button
    aria-pressed={highlighting}
    onclick={() => interaction.activateTool(highlighting ? 'pointer' : 'highlight')}
  >
    Highlight
  </button>
  <button onclick={async () => saveFile(await documents.download(), 'report.pdf')}>Download</button>
</div>
```

`Thumbnails.svelte`:

```svelte
<script lang="ts">
  import { RenderLayer } from '@embedpdf/svelte/render';
  import { Stage, useStage, useStageState } from '@embedpdf/svelte/stage';
  import { ThumbsToken } from './pdf';

  const main = useStage();
  const view = useStageState();
</script>

<Stage token={ThumbsToken} style="width: 160px">
  {#snippet children(page)}
    <button
      aria-label={`Page ${page.pageIndex + 1}`}
      aria-current={page.pageIndex === view.currentPageIndex}
      onclick={() => main.goToPage(page.ref)}
      style="position: absolute; inset: 0; padding: 0; border: 0"
    >
      <RenderLayer thumbnail />
    </button>
  {/snippet}
</Stage>
```

- **A feature needs its plugin and, if it draws on the page, its layer.** Forgetting the layer gives
  no error, only nothing on screen. Selection and annotation also need `interactionPlugin()`.
- **Every plugin has the same functions**: `useX()` (its API), `useXState()` (one reactive object),
  `useXEvent(pick, handler)`, `useXSettings()`. Call them while the component is created.
- **Don't destructure `useXState()`**: `const { hitCount } = useSearchState()` reads it once and never
  updates. Read `found.hitCount` where you use it. Don't take methods out of `useX()` either.
- **Don't name that object `state`** in a component that uses `$state`: Svelte then reads `$state` as
  a store called `state`.
- **Reads named `get…`, `list…`, `is…`, `has…` or `can…` are reactive** in markup, `$derived` and
  `$effect`. For a read you want once inside an effect, use `untrack`.
- **`engine` and `plugins` are read once.** Wrap `<Viewer>` in `{#key …}` to change them.
- **Author of new annotations**: `identity={{ displayName }}` on `<Viewer>`; without it, it's empty.
- **Menu on selected text**: `<SelectionMenu>` from `/selection`, with
  `annotation.createFromSelection('highlight')`. See "Add a selection menu" in [text/selection.md](https://www.embedpdf.com/docs/headless/svelte/text/selection.md).
- **Menu on a selected highlight**: `<AnnotationMenu>` from `/annotation`. See "Add a menu" in [annotations/selecting.md](https://www.embedpdf.com/docs/headless/svelte/annotations/selecting.md).
- **Pen color**: `annotation.tools.updateDefaults('highlight', { color })`.
- **Locked or broken PDFs, files the user picks**: "Loading, errors and passwords" in
  [documents/opening.md](https://www.embedpdf.com/docs/headless/svelte/documents/opening.md).
