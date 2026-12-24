# Headless in Vue

Tested on 3.10.0 (scroll, zoom, search, highlight).

```vue
<script setup lang="ts">
import { localEngine } from '@embedpdf/engine';
import { DocumentGate, Viewer, type OpenInput } from '@embedpdf/vue/runtime';
import { Stage, stagePlugin } from '@embedpdf/vue/stage';
import { RenderLayer, renderPlugin } from '@embedpdf/vue/render';
import { interactionPlugin } from '@embedpdf/vue/interaction';
import { SelectionLayer, selectionPlugin } from '@embedpdf/vue/selection';
import { SearchLayer, searchPlugin } from '@embedpdf/vue/search';
import { AnnotationLayer, annotationPlugin } from '@embedpdf/vue/annotation';
import Toolbar from './Toolbar.vue';

const engine = localEngine(); // once per app; share it between viewers
const plugins = [
  stagePlugin(), renderPlugin(), interactionPlugin(),
  selectionPlugin(), searchPlugin(), annotationPlugin(),
];
// The local engine opens bytes, not URLs.
const source = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};
</script>

<template>
  <div style="height: 100vh; display: flex; flex-direction: column">
    <Viewer :engine="engine" :plugins="plugins" :initial-documents="[{ source }]">
      <DocumentGate>
        <template #fallback><p>Loading…</p></template>
        <Toolbar />
        <Stage style="flex: 1; min-height: 0">
          <template #page>
            <RenderLayer /><SearchLayer /><SelectionLayer /><AnnotationLayer />
          </template>
        </Stage>
      </DocumentGate>
    </Viewer>
  </div>
</template>
```

```vue
<!-- Toolbar.vue: must sit inside <Viewer>, and inside <DocumentGate> if it needs a document -->
<script setup lang="ts">
import { useStage, useStageState } from '@embedpdf/vue/stage';
import { useSearch, useSearchState } from '@embedpdf/vue/search';
import { useInteraction, useInteractionState } from '@embedpdf/vue/interaction';
import { saveFile, useDocuments } from '@embedpdf/vue/runtime';

const stage = useStage();
const { zoomLevel } = useStageState();
const search = useSearch();
const { hitCount, activeHitIndex } = useSearchState();
const interaction = useInteraction();
const { activeToolId } = useInteractionState();
const documents = useDocuments();
const download = async () => saveFile(await documents.download(), 'report.pdf');
</script>

<template>
  <button @click="stage.zoomOut()">−</button> {{ Math.round(zoomLevel * 100) }}%
  <button @click="stage.zoomIn()">+</button>
  Page {{ stage.getCurrentPageIndex() + 1 }} / {{ stage.getPageCount() }}
  <input @input="search.search({ text: ($event.target as HTMLInputElement).value })" />
  <button @click="search.nextHit()">Next</button> {{ hitCount ? activeHitIndex + 1 : 0 }} / {{ hitCount }}
  <button @click="interaction.activateTool(activeToolId === 'highlight' ? 'pointer' : 'highlight')">
    Highlight
  </button>
  <button @click="download">Download</button>
</template>
```

- **A feature needs its plugin and, if it draws on the page, its layer.** Forgetting the layer
  gives no error, only nothing on screen.
- **Selection and annotation need `interactionPlugin()`.**
- **Every plugin has the same composables**: `useX()` (API), `useXState()` (one ref per value),
  `useXEvent()`, `useXSettings()`.
- **Don't take methods out of the API**: call `search.nextHit()`, never `const { nextHit } = useSearch()`.
  Taking refs out of `useXState()` is fine.
- **Reads named `get…`, `list…`, `is…`, `has…` or `can…` are reactive** in templates and `computed`.
- **`engine` and `plugins` are read once.** Remount `<Viewer>` with a new `:key` to change them.
- **Thumbnails are a second Stage** over the same document, with its own token:
  `const ThumbsToken = createCapabilityToken<StageCapability>('stage-thumbs')` (from
  `@embedpdf/vue/runtime`, type from `/stage`), a second `stagePlugin({ id: 'stage-thumbs', token:
  ThumbsToken, interaction: false, zoomGestures: false, zoom: { pageWidth: 132 } })`, then
  `<Stage :token="ThumbsToken">` with `<RenderLayer thumbnail />` in its `#page="{ page }"` slot, and
  `useStage().goToPage(page.ref)` on click. See
  [viewing/stage.md](https://www.embedpdf.com/docs/headless/vue/viewing/stage.md).
- **Menu on selected text**: `<SelectionMenu>` from `/selection`, with
  `annotation.createFromSelection('highlight')`. See "Add a selection menu" in
  [text/selection.md](https://www.embedpdf.com/docs/headless/vue/text/selection.md).
- **Menu on a selected highlight**: `<AnnotationMenu>` from `/annotation`. See "Add a menu" in
  [annotations/selecting.md](https://www.embedpdf.com/docs/headless/vue/annotations/selecting.md).
- **Pen color**: `annotation.tools.updateDefaults('highlight', { color })`.
- **Locked or broken PDFs**: the `#locked` and `#error` slots of `<DocumentGate>`. See "Loading,
  errors and passwords" in [documents/opening.md](https://www.embedpdf.com/docs/headless/vue/documents/opening.md).
