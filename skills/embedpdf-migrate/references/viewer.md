# The ready-made viewer

The official guide maps every key, plugin, theme color, toolbar id and permission, and it's good. Save
the one for your framework to a file, list its headings with `grep '^#'`, and read the parts you use:

`https://www.embedpdf.com/docs/viewer/<fw>/migrate.md`, with `react`, `vue`, `svelte`, `angular` or `vanilla`

| The app has | Section of the guide |
| :-- | :-- |
| a `config` | "The config, key by key", "Plugin settings" |
| `registry`, `getPlugin(…).provides()` | "From code" |
| `theme` | "Theme" |
| `registerCommand`, `mergeSchema`, `registerIcon` | "Buttons and the toolbar" |
| `disabledCategories` | "Turn features on and off" |
| `permissions` | "Permissions" |
| `wasmUrl`, a CSP | "Security and self-hosting" |
| `mode: 'range-request'`, `maxDocuments`, protect, theme events | "Not in 3.0" |

## A whole component, before and after

Vue; the config is the same object in every framework.

```vue
<!-- v2 -->
<script setup lang="ts">
import { ref } from 'vue';
import { PDFViewer, ZoomMode, type PluginRegistry, type AnnotationPlugin, type CommandsPlugin,
  type ScrollPlugin, type UIPlugin } from '@embedpdf/vue-pdf-viewer';

const viewer = ref();
function onReady(registry: PluginRegistry) {
  registry.getPlugin<AnnotationPlugin>('annotation')?.provides().onAnnotationEvent((event) => {
    if (event.type === 'create' && event.committed) notes.value++;
  });
  registry.getPlugin<ScrollPlugin>('scroll')?.provides().onPageChange((event) => (page.value = event.pageNumber));
  registry.getPlugin<CommandsPlugin>('commands')?.provides().registerCommand({
    id: 'acme.approve', label: 'Approve', icon: 'check', action: () => approve(),
  });
  // …and mergeSchema() to put it in the toolbar
}
async function go(pageNumber: number) {
  const registry = await viewer.value.registry;
  registry.getPlugin<ScrollPlugin>('scroll').provides().scrollToPage({ pageNumber });
}
</script>

<template>
  <PDFViewer ref="viewer" @ready="onReady" :config="{
    src: '/report.pdf',
    theme: { preference: 'dark', dark: { accent: { primary: '#7c3aed' } } },
    zoom: { defaultZoomLevel: ZoomMode.FitWidth },
    annotations: { annotationAuthor: 'Rina' },
    export: { defaultFileName: 'quarterly.pdf' },
    disabledCategories: ['redaction', 'document-print'],
  }" />
</template>
```

`App.vue`:

```vue
<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { PDFViewer, type Viewer, type ViewerConfig } from '@embedpdf/viewer-vue';

const viewer = shallowRef<Viewer | null>(null);
const notes = ref(0);
const page = ref(1);

const config: ViewerConfig = {
  documents: [{ src: '/report.pdf', name: 'quarterly.pdf' }],
  theme: { preference: 'dark', dark: { accent: '#7c3aed' } },
  identity: { displayName: 'Rina' },
  features: { redaction: false, 'documents.print': false, measurement: true, 'forms.building': true, snapshots: true },
  plugins: { stage: { zoom: { mode: 'fit-width' }, layout: 'vertical', gap: 20 } },
  commands: [{ id: 'acme:approve', label: 'Approve', icon: 'check', run: () => void (notes.value += 100) }],
  layout: (layout) => layout.add('acme:approve', { to: 'main', section: 'end' }),
};

function onReady(ready: Viewer) {
  viewer.value = ready;
  ready.documents.onOpened(({ documentId }) => {
    const opened = ready.forDocument(documentId);
    opened.get('annotation').onCreated(() => notes.value++);
    opened.get('stage').onPageChanged((event) => (page.value = event.pageIndex + 1));
  });
}
</script>

<template>
  <div style="height: 100vh; display: flex; flex-direction: column">
    <div>
      <button @click="viewer?.get('stage').goToPage(1)">Go to page 2</button>
      <output>{{ notes }} notes</output>
      <output>page {{ page }}</output>
    </div>
    <PDFViewer v-bind="config" style="flex: 1; min-height: 0" @ready="onReady" />
  </div>
</template>
```

## What trips people up

- **`onReady` comes before the document.** v2 code that subscribed to plugins there goes inside
  `documents.onOpened`; `viewer.get('annotation')` straight in `onReady` throws `not-ready` *(tested)*.
- **`run` must return nothing or a promise**: `() => void count++`, not `() => count++`, in TypeScript.
- **Custom command ids**: v3's own use a colon, `acme:approve`.
- **A button of yours shows its icon only.** For the label, place it as
  `{ command: 'acme:approve', variants: ['icon+label', 'icon'] }`.
- **The name of the download** is the document's `name`, set in `documents`, not with `src`.
- **`src` now follows its prop.** Changing it replaces the document and discards unsaved annotations,
  where v2 ignored the change *(tested)*. Save first.
- Turn back on what v2 showed by default, if people used it:
  `features: { measurement: true, redaction: true, 'forms.building': true, snapshots: true }`.
