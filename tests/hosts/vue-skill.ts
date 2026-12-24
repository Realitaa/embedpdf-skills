import { createApp } from 'vue';
import Report from '../.generated/embedpdf-vue/skill/Report.vue';

export const mount = (target: HTMLElement) => createApp(Report, { src: '/report.pdf' }).mount(target);
