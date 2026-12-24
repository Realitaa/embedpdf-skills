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
