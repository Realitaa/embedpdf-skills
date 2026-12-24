# Headless

There's no official guide for this part. The names below come from the types of 2.15.1 and 3.10.0.
They are the same in React, Vue and Svelte. For the v3 page of a plugin, save
`https://www.embedpdf.com/docs/headless/<fw>/<page>.md` to a file and read the section you need; v2's docs stay at
`https://v2.embedpdf.com/docs/<fw>/headless/plugins/plugin-<name>`.

## The new shape

Rebuild the root component first; don't translate it line by line. Vue:

```vue
<!-- v2 -->
<script setup lang="ts">
const { engine, isLoading } = usePdfiumEngine();
const plugins = [
  createPluginRegistration(DocumentManagerPluginPackage, { initialDocuments: [{ url: '/report.pdf' }] }),
  createPluginRegistration(ViewportPluginPackage),
  createPluginRegistration(ScrollPluginPackage),
  createPluginRegistration(ZoomPluginPackage, { defaultZoomLevel: ZoomMode.FitWidth }),
  // …
];
</script>
<template>
  <EmbedPDF v-if="engine" :engine="engine" :plugins="plugins" v-slot="{ activeDocumentId: id }">
    <DocumentContent v-if="id" :document-id="id" v-slot="{ isLoaded }">
      <Viewport v-if="isLoaded" :document-id="id">
        <Scroller :document-id="id">
          <template #default="{ page }">
            <PagePointerProvider :document-id="id" :page-index="page.pageIndex">
              <RenderLayer :document-id="id" :page-index="page.pageIndex" />
              <SelectionLayer :document-id="id" :page-index="page.pageIndex" />
              <AnnotationLayer :document-id="id" :page-index="page.pageIndex" />
  <!-- … -->
```

`pdf.ts`:

```ts
import { localEngine } from '@embedpdf/engine';
import { annotationPlugin } from '@embedpdf/vue/annotation';
import { historyPlugin } from '@embedpdf/vue/history';
import { interactionPlugin } from '@embedpdf/vue/interaction';
import { renderPlugin } from '@embedpdf/vue/render';
import { createCapabilityToken, type OpenInput } from '@embedpdf/vue/runtime';
import { searchPlugin } from '@embedpdf/vue/search';
import { selectionPlugin } from '@embedpdf/vue/selection';
import { stagePlugin, type StageCapability } from '@embedpdf/vue/stage';

export const engine = localEngine();
export const ThumbsToken = createCapabilityToken<StageCapability>('stage-thumbs');

export const plugins = [
  stagePlugin({ zoom: { mode: 'fit-width' }, padding: 16, gap: 10 }), // v2's spacing
  stagePlugin({ id: 'stage-thumbs', token: ThumbsToken, interaction: false, zoomGestures: false, zoom: { pageWidth: 120 } }),
  renderPlugin(),
  interactionPlugin(),
  selectionPlugin(),
  historyPlugin(),
  // v2's colors, so new notes match the old ones
  annotationPlugin({
    tools: [
      { id: 'highlight', defaults: { color: '#ffcd45' } },
      { id: 'ink', defaults: { color: '#e44234', strokeWidth: 6 } },
    ],
  }),
  searchPlugin(),
];

export const report = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};
```

`App.vue`:

```vue
<script setup lang="ts">
import { AnnotationLayer, AnnotationMenu } from '@embedpdf/vue/annotation';
import { RenderLayer } from '@embedpdf/vue/render';
import { DocumentGate, Viewer } from '@embedpdf/vue/runtime';
import { SearchLayer } from '@embedpdf/vue/search';
import { SelectionLayer } from '@embedpdf/vue/selection';
import { Stage } from '@embedpdf/vue/stage';
import DeleteNote from './DeleteNote.vue';
import { engine, plugins, report } from './pdf';
import SavedNotes from './SavedNotes.vue';
import Thumbnails from './Thumbnails.vue';
import Toolbar from './Toolbar.vue';
</script>

<template>
  <Viewer
    :engine="engine"
    :plugins="plugins"
    :identity="{ displayName: 'Rina' }"
    :initial-documents="[{ source: report }]"
  >
    <DocumentGate>
      <template #fallback><p>Loading…</p></template>
      <div class="reader">
        <Toolbar />
        <SavedNotes />
        <div class="body">
          <Thumbnails />
          <Stage class="pages">
            <template #page>
              <RenderLayer />
              <SearchLayer />
              <SelectionLayer />
              <AnnotationLayer />
            </template>
            <template #overlay>
              <AnnotationMenu placement="bottom"><DeleteNote /></AnnotationMenu>
            </template>
          </Stage>
        </div>
      </div>
    </DocumentGate>
  </Viewer>
</template>
```

- The engine and the plugins are plain values at module level. There's no loading state for the engine:
  `<DocumentGate>` shows its fallback until the document is open.
- **The local engine opens bytes, not URLs**: fetch the file yourself, with your own headers.
- **`documentId` and `pageIndex` props are gone.** Components know their document and page from where
  they are. For a document that isn't the active one, wrap the UI in `<DocumentScope :id="…">`.
- `<Stage>` replaces `Viewport`, `Scroller`, `Rotate`, `ZoomGestureWrapper` and `PagePointerProvider`,
  scroll bars and gestures included.
- React passes the page layers as a function, `{(page) => <RenderLayer />}`, and Svelte as children.
- The author of annotations is `identity` on `<Viewer>`, not a setting of the annotation plugin.

## Packages

All from `@embedpdf/<fw>/<name>`, as `<name>Plugin()` in a plain array. Order doesn't matter, and a
missing dependency is reported at start.

| v2 package | v3 |
| :-- | :-- |
| `core`, `plugin-document-manager`, `plugin-export`, `plugin-print` | `runtime` (no plugin to add) |
| `plugin-viewport`, `plugin-scroll`, `plugin-zoom`, `plugin-spread`, `plugin-rotate` | `stage` |
| `plugin-render`, `plugin-tiling`, `plugin-capture` | `render` |
| `plugin-thumbnail` | a second `stagePlugin()` with its own token, see below |
| `plugin-interaction-manager`, `plugin-pan` | `interaction` |
| `plugin-bookmark` | `outline` |
| `plugin-ui` | your own components; `shell` and `toolbar` help with panels and overflow |
| `plugin-annotation`, `selection`, `search`, `history`, `commands`, `i18n`, `redaction`, `form`, `attachment`, `stamp`, `signature`, `view-manager` | the same name |

## Settings

| v2 | v3 |
| :-- | :-- |
| Zoom `defaultZoomLevel: ZoomMode.FitWidth` | `stagePlugin({ zoom: { mode: 'fit-width' } })`, also `'fit-page'`, `'automatic'` |
| Zoom `defaultZoomLevel: 1.2` | `stagePlugin({ zoom: { level: 0.9 } })`: multiply by 0.75 |
| Zoom `minZoom`, `maxZoom` | the same on `stagePlugin()`, multiplied by 0.75 |
| Scroll `defaultStrategy`, `defaultPageGap` | `stagePlugin({ layout: 'vertical', gap: 10 })` |
| Spread `defaultSpreadMode: SpreadMode.Odd` | `stagePlugin({ spread: 'odd' })` |
| Rotate `defaultRotation` | `stagePlugin({ viewRotation: 90 })` |
| Pan `defaultMode: 'always'` | `interactionPlugin({ defaultTool: 'pan' })` |
| Annotation `annotationAuthor` | `<Viewer :identity="{ displayName }">` |
| Annotation `selectAfterCreate`, `deactivateToolAfterCreate` | `annotationPlugin({ afterCreate: { select: true, tool: 'default' } })` |
| Viewport `viewportGap` | `stagePlugin({ padding: 16 })` |
| nothing set: v2's own highlighter and pen | other defaults in v3; for v2's look, set `tools` as in `pdf.ts` above |
| Export `defaultFileName` | the second argument of `saveFile(bytes, name)` |

## Hooks

v2: `const { provides, state } = useZoom(documentId)`, where `provides` can be `null`.
v3: `useStage()` for the methods, never `null`, and `useStageState()` for the state. Drop the `?.`.
In Vue, `useStageState()` gives one ref per value; in React and Svelte it's an object (in Svelte,
don't destructure it).

| v2 | v3 |
| :-- | :-- |
| `useZoom()`: `zoomIn()`, `zoomOut()` | `useStage()`: `zoomIn()`, `zoomOut()` |
| `requestZoom(1.5)`, `requestZoom(ZoomMode.FitPage)` | `zoomTo(1.125)`, `fitPage()`, `fitWidth()`, `fitAutomatic()` |
| `requestZoomBy(0.2)`, a step | `zoomBy(1.2)`, a factor |
| `state.currentZoomLevel` | `useStageState()`: `zoomLevel` |
| `useScroll()`: `scrollToPage({ pageNumber })` | `useStage()`: `goToPage(pageNumber - 1)` |
| `scrollToNextPage()`, `scrollToPreviousPage()` | `nextPage()`, `previousPage()` |
| `scrollToPage({ pageNumber, pageCoordinates })` | `reveal(…)`, see "Jump to an exact spot" in `viewing/stage.md` |
| `state.currentPage`, `state.totalPages` | `currentPageIndex` (from 0), `pageCount` |
| `onPageChange` | `useStageEvent((stage) => stage.onPageChanged, …)` |
| `useSpread()`: `setSpreadMode()`; `setScrollStrategy()` | `useStage()`: `updateSettings({ spread, layout })` |
| `useRotate()`: `rotateForward()`, `rotateBackward()` | `useStage()`: `rotateViewBy(90)`, `rotateViewBy(-90)` |
| `usePan()`: `togglePan()` | `useInteraction()`: `activateTool('pan')` |
| `useSearch()`: `searchAllPages(text)` | `useSearch()`: `search({ text, matchCase, wholeWord })` |
| `setFlags([MatchFlag.MatchCase])` | options of `search()` |
| `stopSearch()` | `clear()` |
| `nextResult()` and then `scrollToPage()` | `nextHit()`, `previousHit()`: they scroll by themselves |
| `state.total`, `state.activeResultIndex`, `state.loading` | `hitCount`, `activeHitIndex`, `status` |
| `state.results` | `listHits()` |
| `useAnnotation()`: `setActiveTool('ink')`, `setActiveTool(null)` | `useInteraction()`: `activateTool('ink')`, `activateTool('pointer')` |
| `state.activeToolId` | `useInteractionState()`: `activeToolId` |
| `setToolDefaults(tool, …)`, `addTool()` | `annotation.tools.updateDefaults(tool, …)`, `annotation.tools.register(…)`: see `annotations/tools.md` |
| `getSelectedAnnotation()`, `state.selectedUid` | `useAnnotationState()`: `selected`, a list |
| `selectAnnotation(page, id)`, `deselectAnnotation()` | `annotation.selection.select([ref])`, `annotation.selection.clear()` |
| `createAnnotation(pageIndex, object)` | `create(page, { subtype, … })` |
| `updateAnnotation(pageIndex, id, patch)` | `update(ref, patch)` |
| `deleteAnnotation(pageIndex, id)` | `delete(ref)`; for what's selected, `annotation.selection.delete()` |
| `getAnnotations()` | `list()` |
| `exportAnnotations()`, `importAnnotations()` | `export()`, `import()`, in another format: [saved-annotations.md](saved-annotations.md) |
| `onAnnotationEvent(({ type, committed }) => …)` | `onCreated`, `onUpdated`, `onDeleted`, `onResynced`; they fire once, when it's written |
| `commit()`, `autoCommit: false` | gone: changes are written as they happen |
| `useSelectionCapability()`: `getSelectedText()` | `useSelection()`: `readText()` |
| `copyToClipboard()` | `copySelection`, or Ctrl+C, which works by itself |
| `getFormattedSelection()` to make a highlight | `annotation.createFromSelection('highlight')` |
| `useHistoryCapability()`: `undo()`, `redo()` | `useHistory()`: `undo()`, `redo()`; state in `useHistoryState()` |
| `useExport()`: `download()` | `saveFile(await documents.download(), 'report.pdf')` with `useDocuments()` |
| `saveAsCopy()` | `documents.download()`: a `Uint8Array` |
| `usePrint()`: `print()` | `useDocuments()`: `print()` |
| `useDocumentManagerCapability()`: `openDocumentUrl()`, `openDocumentBuffer()` | `useDocuments()`: `open({ kind: 'bytes', id, bytes }, { name })` |
| `openFileDialog()` | an `<input type="file">` of your own, then `open()` |
| `closeDocument(id)`, `setActiveDocument(id)`, `retryDocument(id)` | `close(id)`, `setActive(id)`, `retry(id)` |
| `useOpenDocuments()`, `useActiveDocument()` | `useDocumentsState()`: `documents`, `activeId` |
| `useBookmarkCapability()`: `getBookmarks()` | `useOutline()`: `ensureLoaded()`, `listRows()`, `activate()` |
| `useRedaction()`: `commitAllPending()` | `useRedaction()`: `applyAll()`, then `documents.download({ mode: 'rewrite' })` |
| `useRenderCapability()`: `renderPage()` | `useRender()`: `renderPage(page, { width })` |

## Components

| v2 | v3 |
| :-- | :-- |
| `EmbedPDF`, `DocumentContent` | `Viewer`, `DocumentGate` |
| `Viewport`, `Scroller`, `Rotate`, `ZoomGestureWrapper`, `PagePointerProvider`, `GlobalPointerProvider` | `Stage` |
| `RenderLayer`, `TilingLayer` | `RenderLayer`: remove `TilingLayer`, tiles are built in |
| `SearchLayer`, `SelectionLayer`, `AnnotationLayer`, `RedactionLayer` | the same names; redaction marks are drawn by `AnnotationLayer` |
| the `selection-menu` slot or prop of `AnnotationLayer` | `AnnotationMenu`, in the Stage's `overlay` |
| the `selection-menu` slot or prop of `SelectionLayer` | `SelectionMenu`, in the Stage's `overlay` |
| `ThumbnailsPane`, `ThumbImg` | `Stage` with a token, and `<RenderLayer thumbnail />` |
| `MarqueeZoom`, `MarqueeCapture` | `activateTool('zoom')`, `activateTool('snapshot')` with `SnapshotLayer` |
| `Download`, `PrintFrame`, `CopyToClipboard` | nothing to mount |

Your own drawing on a page multiplied positions by the scale. Now the page converts:
`page.transform.toPixels(point)`.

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

## Not in v3

- Adding or removing a password: `setDocumentEncryption()`, `removeEncryption()`.
- Loading a big file in parts (`mode: 'range-request'`), and `maxDocuments`.
- The engine on the main thread, and its `log`.
- `zoomStep` and `zoomRanges`: zooming steps through round levels.
- `Viewport` gates, and `getMetrics()` of scroll and viewport. For your own overlay, use
  `pageRectToViewport()` or `<Anchored>`.
