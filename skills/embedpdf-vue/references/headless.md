# Headless in Vue

Tested on 3.10.0: scroll, zoom, thumbnails, search, highlight and download.

Nuxt needs no `<ClientOnly>`: nothing starts the engine on the server.

`pdf.ts`:

```ts
import { localEngine } from '@embedpdf/engine';
import { annotationPlugin } from '@embedpdf/vue/annotation';
import { interactionPlugin } from '@embedpdf/vue/interaction';
import { renderPlugin } from '@embedpdf/vue/render';
import { createCapabilityToken } from '@embedpdf/vue/runtime';
import { searchPlugin } from '@embedpdf/vue/search';
import { selectionPlugin } from '@embedpdf/vue/selection';
import { stagePlugin, type StageCapability } from '@embedpdf/vue/stage';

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

`Reader.vue`:

```vue
<script setup lang="ts">
import { AnnotationLayer } from '@embedpdf/vue/annotation';
import { RenderLayer } from '@embedpdf/vue/render';
import { DocumentGate, Viewer, type OpenInput } from '@embedpdf/vue/runtime';
import { SearchLayer } from '@embedpdf/vue/search';
import { SelectionLayer } from '@embedpdf/vue/selection';
import { Stage } from '@embedpdf/vue/stage';
import { engine, plugins } from './pdf';
import Thumbnails from './Thumbnails.vue';
import Toolbar from './Toolbar.vue';

// The local engine opens bytes, not URLs.
const source = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};
</script>

<template>
  <Viewer :engine="engine" :plugins="plugins" :initial-documents="[{ source }]">
    <div style="height: 100vh; display: flex; flex-direction: column">
      <DocumentGate>
        <template #fallback><p>Loading…</p></template>
        <Toolbar />
        <div style="flex: 1; min-height: 0; display: flex">
          <Thumbnails />
          <Stage style="flex: 1; min-width: 0">
            <template #page>
              <RenderLayer />
              <SearchLayer />
              <SelectionLayer />
              <AnnotationLayer />
            </template>
          </Stage>
        </div>
      </DocumentGate>
    </div>
  </Viewer>
</template>
```

`Toolbar.vue`:

```vue
<!-- Composables need <Viewer> above them, and <DocumentGate> when they need a document. -->
<script setup lang="ts">
import { computed } from 'vue';
import { useInteraction, useInteractionState } from '@embedpdf/vue/interaction';
import { saveFile, useDocuments } from '@embedpdf/vue/runtime';
import { useSearch, useSearchState } from '@embedpdf/vue/search';
import { useStage, useStageState } from '@embedpdf/vue/stage';

const stage = useStage();
const { zoomLevel, currentPageIndex, pageCount } = useStageState(); // one ref per value
const search = useSearch();
const { hitCount, activeHitIndex } = useSearchState();
const interaction = useInteraction();
const { activeToolId } = useInteractionState();
const highlighting = computed(() => activeToolId.value === 'highlight');
const documents = useDocuments();

const find = (event: Event) => search.search({ text: (event.target as HTMLInputElement).value });
const download = async () => saveFile(await documents.download(), 'report.pdf');
</script>

<template>
  <div role="toolbar">
    <button @click="stage.zoomOut()">Zoom out</button>
    <output>{{ Math.round(zoomLevel * 100) }}%</output>
    <button @click="stage.zoomIn()">Zoom in</button>
    <button @click="stage.previousPage()">Previous page</button>
    <output>{{ currentPageIndex + 1 }} / {{ pageCount }}</output>
    <button @click="stage.nextPage()">Next page</button>
    <input type="search" aria-label="Search" @input="find" />
    <output>{{ hitCount ? activeHitIndex + 1 : 0 }} of {{ hitCount }}</output>
    <button @click="search.nextHit()">Next match</button>
    <button
      :aria-pressed="highlighting"
      @click="interaction.activateTool(highlighting ? 'pointer' : 'highlight')"
    >
      Highlight
    </button>
    <button @click="download">Download</button>
  </div>
</template>
```

`Thumbnails.vue`:

```vue
<script setup lang="ts">
import { RenderLayer } from '@embedpdf/vue/render';
import { Stage, useStage, useStageState } from '@embedpdf/vue/stage';
import { ThumbsToken } from './pdf';

const main = useStage();
const { currentPageIndex } = useStageState();
</script>

<template>
  <Stage :token="ThumbsToken" style="width: 160px">
    <template #page="{ page }">
      <button
        :aria-label="`Page ${page.pageIndex + 1}`"
        :aria-current="page.pageIndex === currentPageIndex"
        style="position: absolute; inset: 0; padding: 0; border: 0"
        @click="main.goToPage(page.ref)"
      >
        <RenderLayer thumbnail />
      </button>
    </template>
  </Stage>
</template>
```

- **A feature needs its plugin and, if it draws on the page, its layer.** Forgetting the layer gives
  no error, only nothing on screen. Selection and annotation also need `interactionPlugin()`.
- **Every plugin has the same composables**: `useX()` (its API), `useXState()` (one ref per value),
  `useXEvent(pick, handler)`, `useXSettings()`.
- **Don't take methods out of the API**: call `search.nextHit()`, never `const { nextHit } = useSearch()`.
  Taking refs out of `useXState()` is fine.
- **Reads named `get…`, `list…`, `is…`, `has…` or `can…` are reactive** in templates and `computed`.
- **`engine` and `plugins` are read once.** Give `<Viewer>` a new `:key` to change them.
- **Author of new annotations**: `:identity="{ displayName }"` on `<Viewer>`; without it, it's empty.
- **Menu on selected text**: `<SelectionMenu>` from `/selection`, with
  `annotation.createFromSelection('highlight')`. See "Add a selection menu" in [text/selection.md](https://www.embedpdf.com/docs/headless/vue/text/selection.md).
- **Menu on a selected highlight**: `<AnnotationMenu>` from `/annotation`. See "Add a menu" in [annotations/selecting.md](https://www.embedpdf.com/docs/headless/vue/annotations/selecting.md).
- **Pen color**: `annotation.tools.updateDefaults('highlight', { color })`.
- **Locked or broken PDFs, files the user picks**: "Loading, errors and passwords" in
  [documents/opening.md](https://www.embedpdf.com/docs/headless/vue/documents/opening.md).
