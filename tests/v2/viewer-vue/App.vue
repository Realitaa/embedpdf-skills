<script setup lang="ts">
import { ref } from 'vue';
import {
  PDFViewer,
  ScrollStrategy,
  ZoomMode,
  type AnnotationPlugin,
  type CommandsPlugin,
  type PDFViewerExpose,
  type PluginRegistry,
  type ScrollPlugin,
  type UIPlugin,
} from '@embedpdf/vue-pdf-viewer';

const viewer = ref<PDFViewerExpose | null>(null);
const notes = ref(0);
const page = ref(1);

function onReady(registry: PluginRegistry) {
  registry.getPlugin<AnnotationPlugin>('annotation')?.provides().onAnnotationEvent((event) => {
    if (event.type === 'create' && event.committed) notes.value++;
  });
  registry.getPlugin<ScrollPlugin>('scroll')?.provides().onPageChange((event) => (page.value = event.pageNumber));
  registry.getPlugin<CommandsPlugin>('commands')?.provides().registerCommand({
    id: 'acme.approve',
    label: 'Approve',
    icon: 'check',
    action: () => (notes.value += 100),
  });
  const ui = registry.getPlugin<UIPlugin>('ui')?.provides();
  const items = ui?.getSchema().toolbars['main-toolbar'].items ?? [];
  ui?.mergeSchema({
    toolbars: {
      'main-toolbar': {
        ...ui.getSchema().toolbars['main-toolbar'],
        items: [...items, { type: 'command-button', id: 'approve-button', commandId: 'acme.approve', variant: 'text' }],
      },
    },
  });
}

async function go(pageNumber: number) {
  const registry = await viewer.value?.registry;
  registry?.getPlugin<ScrollPlugin>('scroll')?.provides().scrollToPage({ pageNumber });
}
</script>

<template>
  <div style="height: 100vh; display: flex; flex-direction: column">
    <div>
      <button @click="go(2)">Go to page 2</button>
      <output>{{ notes }} notes</output>
      <output>page {{ page }}</output>
    </div>
    <PDFViewer
      ref="viewer"
      :config="{
        src: '/report.pdf',
        theme: { preference: 'dark', dark: { accent: { primary: '#7c3aed' } } },
        zoom: { defaultZoomLevel: ZoomMode.FitWidth },
        scroll: { defaultStrategy: ScrollStrategy.Vertical, defaultPageGap: 20 },
        annotations: { annotationAuthor: 'Rina' },
        export: { defaultFileName: 'quarterly.pdf' },
        disabledCategories: ['redaction', 'document-print'],
      }"
      :style="{ flex: '1', minHeight: '0' }"
      @ready="onReady"
    />
  </div>
</template>
