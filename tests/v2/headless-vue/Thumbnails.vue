<script setup lang="ts">
import { useScroll } from '@embedpdf/plugin-scroll/vue';
import { ThumbImg, ThumbnailsPane } from '@embedpdf/plugin-thumbnail/vue';

const props = defineProps<{ documentId: string }>();
const { provides: scroll, state } = useScroll(() => props.documentId);
</script>

<template>
  <ThumbnailsPane :document-id="documentId" style="width: 160px">
    <template #default="{ meta }">
      <button
        :key="meta.pageIndex"
        :aria-label="`Page ${meta.pageIndex + 1}`"
        :aria-current="state.currentPage === meta.pageIndex + 1"
        :style="{ position: 'absolute', top: `${meta.top}px`, height: `${meta.wrapperHeight}px`, width: '100%', padding: 0, border: 0 }"
        @click="scroll?.scrollToPage({ pageNumber: meta.pageIndex + 1 })"
      >
        <div :style="{ width: `${meta.width}px`, height: `${meta.height}px`, margin: '0 auto' }">
          <ThumbImg :document-id="documentId" :meta="meta" />
        </div>
      </button>
    </template>
  </ThumbnailsPane>
</template>
