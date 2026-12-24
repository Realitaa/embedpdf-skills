import { createApp } from 'vue';
import Reader from '../.generated/embedpdf-vue/headless/Reader.vue';

export const mount = (target: HTMLElement) => createApp(Reader).mount(target);
