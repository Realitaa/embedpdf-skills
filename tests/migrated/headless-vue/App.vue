<script setup lang="ts">
import { AnnotationLayer, AnnotationMenu } from '@embedpdf/vue/annotation';
import { RenderLayer } from '@embedpdf/vue/render';
import { DocumentGate, Viewer } from '@embedpdf/vue/runtime';
import { SearchLayer } from '@embedpdf/vue/search';
import { SelectionLayer } from '@embedpdf/vue/selection';
import { Stage } from '@embedpdf/vue/stage';
import DeleteNote from './DeleteNote.vue';
import { engine, plugins, report } from './pdf';
import SavedNotes from './SavedNotes.vue';
import Thumbnails from './Thumbnails.vue';
import Toolbar from './Toolbar.vue';
</script>

<template>
  <Viewer
    :engine="engine"
    :plugins="plugins"
    :identity="{ displayName: 'Rina' }"
    :initial-documents="[{ source: report }]"
  >
    <DocumentGate>
      <template #fallback><p>Loading…</p></template>
      <div class="reader">
        <Toolbar />
        <SavedNotes />
        <div class="body">
          <Thumbnails />
          <Stage class="pages">
            <template #page>
              <RenderLayer />
              <SearchLayer />
              <SelectionLayer />
              <AnnotationLayer />
            </template>
            <template #overlay>
              <AnnotationMenu placement="bottom"><DeleteNote /></AnnotationMenu>
            </template>
          </Stage>
        </div>
      </div>
    </DocumentGate>
  </Viewer>
</template>

<style>
.reader { height: 100vh; display: flex; flex-direction: column; font-family: sans-serif; }
.body { flex: 1; min-height: 0; display: flex; }
.pages { flex: 1; min-width: 0; background: #eef1f4; }
</style>
