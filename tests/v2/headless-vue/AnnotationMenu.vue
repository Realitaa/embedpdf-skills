<script setup lang="ts">
import { useAnnotation } from '@embedpdf/plugin-annotation/vue';

const props = defineProps<{ documentId: string; context: any; rect: any; menuWrapperProps: any }>();
const { provides: annotation } = useAnnotation(() => props.documentId);

function remove() {
  const { pageIndex, id } = props.context.annotation.object;
  annotation.value?.deleteAnnotation(pageIndex, id);
}
</script>

<template>
  <div v-bind="menuWrapperProps">
    <button :style="{ position: 'absolute', top: `${rect.size.height + 8}px`, pointerEvents: 'auto' }" @click="remove">
      Delete note
    </button>
  </div>
</template>
