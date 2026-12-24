<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { AnnotationTransfer, useAnnotation } from '@embedpdf/vue/annotation';
import { useDocumentId, useDocuments } from '@embedpdf/vue/runtime';
import { bundleFromV2 } from './v2-notes';

const id = useDocumentId().value!; // inside <DocumentGate>
const documents = useDocuments();
const annotation = useAnnotation();
const count = ref(0);
const mine = () => annotation.list().filter((note) => note.author === 'Rina' && note.subtype !== 'popup');

let saving = Promise.resolve();
function save() {
  count.value = mine().length;
  saving = saving
    .then(async () => {
      const bundle = await annotation.export({ refs: mine().map((note) => note.ref) });
      localStorage.setItem(`notes-v3:${id}`, AnnotationTransfer.stringify(bundle));
    })
    .catch(console.error);
}

const stops: (() => void)[] = [];
onMounted(async () => {
  const saved = localStorage.getItem(`notes-v3:${id}`);
  const old = localStorage.getItem(`notes:${id}`); // v2's JSON: read it, never write it
  if (saved) await annotation.import(await AnnotationTransfer.parse(saved), { history: false });
  else if (old) {
    const { bundle, skipped } = bundleFromV2(JSON.parse(old), documents.listPages(id));
    const { dropped } = await annotation.import(bundle, { history: false });
    if (skipped.length || dropped.length) console.warn('Not moved from v2:', skipped, dropped);
    save();
  }
  count.value = mine().length;
  stops.push(annotation.onCreated(save), annotation.onUpdated(save), annotation.onDeleted(save), annotation.onResynced(save));
});
onBeforeUnmount(() => stops.forEach((stop) => stop()));
</script>

<template>
  <p role="status">{{ count }} notes saved</p>
</template>
