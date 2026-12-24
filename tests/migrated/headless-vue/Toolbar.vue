<script setup lang="ts">
import { useHistory } from '@embedpdf/vue/history';
import { useInteraction, useInteractionState } from '@embedpdf/vue/interaction';
import { saveFile, useDocuments } from '@embedpdf/vue/runtime';
import { useSearch, useSearchState } from '@embedpdf/vue/search';
import { useStage, useStageState } from '@embedpdf/vue/stage';

const stage = useStage();
const { zoomLevel, currentPageIndex, pageCount } = useStageState();
const search = useSearch();
const { hitCount, activeHitIndex } = useSearchState();
const interaction = useInteraction();
const { activeToolId } = useInteractionState();
const history = useHistory();
const documents = useDocuments();

const find = (event: Event) => search.search({ text: (event.target as HTMLInputElement).value });
const toggle = (tool: string) => interaction.activateTool(activeToolId.value === tool ? 'pointer' : tool);
const download = async () => saveFile(await documents.download(), 'report.pdf');
</script>

<template>
  <div role="toolbar">
    <button @click="stage.zoomOut()">Zoom out</button>
    <output>{{ Math.round(zoomLevel * 100) }}%</output>
    <button @click="stage.zoomIn()">Zoom in</button>
    <button @click="stage.previousPage()">Previous page</button>
    <output>{{ currentPageIndex + 1 }} / {{ pageCount }}</output>
    <button @click="stage.nextPage()">Next page</button>
    <input type="search" aria-label="Search" @change="find" />
    <output>{{ hitCount ? activeHitIndex + 1 : 0 }} of {{ hitCount }}</output>
    <button @click="search.nextHit()">Next match</button>
    <button :aria-pressed="activeToolId === 'highlight'" @click="toggle('highlight')">Highlight</button>
    <button :aria-pressed="activeToolId === 'ink'" @click="toggle('ink')">Pen</button>
    <button @click="history.undo()">Undo</button>
    <button @click="download">Download</button>
  </div>
</template>
