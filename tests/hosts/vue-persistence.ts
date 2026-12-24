import { createApp, h, ref } from 'vue';
import ReportViewer from '../.generated/embedpdf-vue/persistence/ReportViewer.vue';
import { reports } from './reports';

export function mount(target: HTMLElement) {
  const index = ref(0);
  window.show = (next) => (index.value = next);
  createApp({ render: () => h(ReportViewer, { report: reports[index.value] }) }).mount(target);
}
