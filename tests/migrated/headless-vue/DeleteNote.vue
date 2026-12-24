<script setup lang="ts">
import { useAnnotation } from '@embedpdf/vue/annotation';

const annotation = useAnnotation();
</script>

<template>
  <button @click="annotation.selection.delete()">Delete note</button>
</template>
