<!-- Keeps the notes in localStorage, and puts them back when the document opens. -->
<script setup lang="ts">
import { useAnnotation, type AnnotationTransferItem } from '@embedpdf/plugin-annotation/vue';
import { onBeforeUnmount, ref, watch } from 'vue';

const props = defineProps<{ documentId: string }>();
const { provides: annotation } = useAnnotation(() => props.documentId);
const count = ref(0);
const key = () => `notes:${props.documentId}`;
let stop: (() => void) | undefined;

watch(
  annotation,
  (api) => {
    stop?.();
    if (!api) return;
    let restored = false;
    const save = () =>
      api.exportAnnotations().wait((items) => {
        const notes = items.filter(({ annotation }) => annotation.author === 'Rina');
        localStorage.setItem(key(), JSON.stringify(notes));
        count.value = notes.length;
      }, console.error);
    stop = api.onAnnotationEvent((event) => {
      if (event.type === 'loaded' && !restored) {
        restored = true;
        const saved: AnnotationTransferItem[] = JSON.parse(localStorage.getItem(key()) ?? '[]');
        api.importAnnotations(saved);
        count.value = saved.length;
      } else if (event.type !== 'loaded' && event.committed) save();
    });
  },
  { immediate: true },
);
onBeforeUnmount(() => stop?.());
</script>

<template>
  <p role="status">{{ count }} notes saved</p>
</template>
