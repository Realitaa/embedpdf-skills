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
