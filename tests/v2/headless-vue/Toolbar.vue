<script setup lang="ts">
import { useAnnotation } from '@embedpdf/plugin-annotation/vue';
import { useExport } from '@embedpdf/plugin-export/vue';
import { useHistoryCapability } from '@embedpdf/plugin-history/vue';
import { useScroll } from '@embedpdf/plugin-scroll/vue';
import { useSearch } from '@embedpdf/plugin-search/vue';
import { useZoom } from '@embedpdf/plugin-zoom/vue';

const props = defineProps<{ documentId: string }>();
const id = () => props.documentId;

const { provides: zoom, state: zoomState } = useZoom(id);
const { provides: scroll, state: scrollState } = useScroll(id);
const { provides: search, state: searchState } = useSearch(id);
const { provides: annotation, state: annotationState } = useAnnotation(id);
const { provides: exporter } = useExport(id);
const { provides: history } = useHistoryCapability();

function find(event: Event) {
  const text = (event.target as HTMLInputElement).value;
  if (text) search.value?.searchAllPages(text);
  else search.value?.stopSearch();
}
function nextMatch() {
  const index = search.value?.nextResult() ?? -1;
  const result = searchState.value.results[index];
  if (result) scroll.value?.scrollToPage({ pageNumber: result.pageIndex + 1 });
}
const toggle = (tool: string) =>
  annotation.value?.setActiveTool(annotationState.value.activeToolId === tool ? null : tool);
</script>

<template>
  <div role="toolbar">
    <button @click="zoom?.zoomOut()">Zoom out</button>
    <output>{{ Math.round(zoomState.currentZoomLevel * 100) }}%</output>
    <button @click="zoom?.zoomIn()">Zoom in</button>
    <button @click="scroll?.scrollToPreviousPage()">Previous page</button>
    <output>{{ scrollState.currentPage }} / {{ scrollState.totalPages }}</output>
    <button @click="scroll?.scrollToNextPage()">Next page</button>
    <input type="search" aria-label="Search" @change="find" />
    <output>{{ searchState.total ? searchState.activeResultIndex + 1 : 0 }} of {{ searchState.total }}</output>
    <button @click="nextMatch">Next match</button>
    <button :aria-pressed="annotationState.activeToolId === 'highlight'" @click="toggle('highlight')">Highlight</button>
    <button :aria-pressed="annotationState.activeToolId === 'ink'" @click="toggle('ink')">Pen</button>
    <button @click="history?.undo()">Undo</button>
    <button @click="exporter?.download()">Download</button>
  </div>
</template>
