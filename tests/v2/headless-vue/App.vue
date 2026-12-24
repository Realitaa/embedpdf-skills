<script setup lang="ts">
import { EmbedPDF } from '@embedpdf/core/vue';
import { usePdfiumEngine } from '@embedpdf/engines/vue';
import { AnnotationLayer } from '@embedpdf/plugin-annotation/vue';
import { DocumentContent } from '@embedpdf/plugin-document-manager/vue';
import { PagePointerProvider } from '@embedpdf/plugin-interaction-manager/vue';
import { RenderLayer } from '@embedpdf/plugin-render/vue';
import { Scroller } from '@embedpdf/plugin-scroll/vue';
import { SearchLayer } from '@embedpdf/plugin-search/vue';
import { SelectionLayer } from '@embedpdf/plugin-selection/vue';
import { Viewport } from '@embedpdf/plugin-viewport/vue';
import AnnotationMenu from './AnnotationMenu.vue';
import { plugins } from './plugins';
import SavedNotes from './SavedNotes.vue';
import Thumbnails from './Thumbnails.vue';
import Toolbar from './Toolbar.vue';

const { engine, isLoading } = usePdfiumEngine({ wasmUrl: `${location.origin}/pdfium.wasm` });
</script>

<template>
  <p v-if="isLoading || !engine">Loading the PDF engine…</p>
  <EmbedPDF v-else :engine="engine" :plugins="plugins" v-slot="{ activeDocumentId: id }">
    <DocumentContent v-if="id" :document-id="id" v-slot="{ isLoaded }">
      <div v-if="isLoaded" class="reader">
        <Toolbar :document-id="id" />
        <SavedNotes :document-id="id" />
        <div class="body">
          <Thumbnails :document-id="id" />
          <Viewport :document-id="id" class="pages">
            <Scroller :document-id="id">
              <template #default="{ page }">
                <PagePointerProvider :document-id="id" :page-index="page.pageIndex">
                  <RenderLayer :document-id="id" :page-index="page.pageIndex" style="pointer-events: none" />
                  <SearchLayer :document-id="id" :page-index="page.pageIndex" />
                  <SelectionLayer :document-id="id" :page-index="page.pageIndex" />
                  <AnnotationLayer :document-id="id" :page-index="page.pageIndex">
                    <template #selection-menu="menu">
                      <AnnotationMenu v-if="menu.selected" v-bind="menu" :document-id="id" />
                    </template>
                  </AnnotationLayer>
                </PagePointerProvider>
              </template>
            </Scroller>
          </Viewport>
        </div>
      </div>
      <p v-else>Loading…</p>
    </DocumentContent>
  </EmbedPDF>
</template>

<style>
.reader { height: 100vh; display: flex; flex-direction: column; font-family: sans-serif; }
.body { flex: 1; min-height: 0; display: flex; }
.pages { flex: 1; min-width: 0; background: #eef1f4; }
</style>
