// Makes one note of every kind with the real v2 plugins, and gives back what a v2 app would have
// stored: the JSON of exportAnnotations(), and the saved PDF to compare with.
import type { PluginRegistry } from '@embedpdf/core';
import { EmbedPDF } from '@embedpdf/core/vue';
import { usePdfiumEngine } from '@embedpdf/engines/vue';
import type { AnnotationPlugin } from '@embedpdf/plugin-annotation/vue';
import type { ExportPlugin } from '@embedpdf/plugin-export/vue';
import { createApp, h } from 'vue';
import { plugins } from '../headless-vue/plugins';

const rect = (x: number, y: number, width: number, height: number) => ({ origin: { x, y }, size: { width, height } });
const drawn = { opacity: 0.8, strokeWidth: 3, strokeColor: '#112233', color: '#ddeeff', strokeStyle: 1, flags: ['print'] };
const made = [
  ...[9, 10, 11, 12].map((type, i) => ({ type, rect: rect(72, 300 + i * 20, 200, 28), segmentRects: [rect(72, 300 + i * 20, 200, 12), rect(72, 316 + i * 20, 90, 12)], strokeColor: '#ffcd45', color: '#ffcd45', opacity: 0.9, contents: `mark ${type}` })),
  { type: 15, rect: rect(300, 300, 60, 40), inkList: [{ points: [{ x: 305, y: 305 }, { x: 330, y: 330 }, { x: 355, y: 310 }] }, { points: [{ x: 305, y: 335 }, { x: 350, y: 335 }] }], strokeColor: '#aa0000', color: '#aa0000', opacity: 1, strokeWidth: 4 },
  { type: 5, rect: rect(400, 300, 80, 50), ...drawn },
  { type: 6, rect: rect(400, 360, 80, 50), ...drawn, strokeStyle: 2, strokeDashArray: [6, 3] },
  { type: 3, rect: rect(300, 420, 200, 50), contents: 'Free text é', fontFamily: 5, fontSize: 14, fontColor: '#333333', textAlign: 1, verticalAlign: 1, opacity: 1, color: '#ffffcc', backgroundColor: '#ffffcc' },
  { type: 4, rect: rect(100, 480, 100, 40), linePoints: { start: { x: 105, y: 485 }, end: { x: 195, y: 515 } }, lineEndings: { start: 0, end: 4 }, ...drawn },
  { type: 8, rect: rect(100, 530, 100, 40), vertices: [{ x: 105, y: 535 }, { x: 150, y: 565 }, { x: 195, y: 535 }], lineEndings: { start: 0, end: 5 }, ...drawn },
  { type: 7, rect: rect(220, 530, 100, 40), vertices: [{ x: 225, y: 535 }, { x: 270, y: 565 }, { x: 315, y: 535 }], ...drawn },
  { type: 1, rect: rect(500, 100, 24, 24), contents: 'A comment', color: '#ffcd45', strokeColor: '#ffcd45', opacity: 1 },
  { type: 1, rect: rect(500, 100, 24, 24), contents: 'A reply', color: '#ffcd45', strokeColor: '#ffcd45', opacity: 1, inReplyToId: 'note-11', replyType: 1 },
  { type: 5, rect: rect(396.7, 596.7, 86.6, 86.6), unrotatedRect: rect(400, 615, 80, 50), rotation: 30, ...drawn },
];

async function onInitialized(registry: PluginRegistry) {
  await registry.pluginsReady();
  const annotation = registry.getPlugin<AnnotationPlugin>('annotation')!.provides();
  const exporter = registry.getPlugin<ExportPlugin>('export')!.provides();
  await new Promise<void>((done) => annotation.onAnnotationEvent((event) => event.type === 'loaded' && done()));
  const created = new Date('2026-03-04T05:06:07Z');
  made.forEach((data, i) =>
    annotation.createAnnotation(0, { id: `note-${i}`, pageIndex: 0, author: i ? 'Rina' : 'Budi', created, ...data } as never),
  );
  await new Promise((done) => setTimeout(done, 1500));
  const all = await annotation.exportAnnotations().toPromise();
  const notes = all.filter((item) => item.annotation.id.startsWith('note-'));
  const pdf = new Uint8Array(await exporter.saveAsCopy().toPromise());
  Object.assign(window, { all: all.map((item) => [item.annotation.type, item.annotation.id]), made: { json: JSON.stringify(notes), pdf: btoa(pdf.reduce((text, byte) => text + String.fromCharCode(byte), '')) } });
}

createApp({
  setup() {
    const { engine } = usePdfiumEngine({ wasmUrl: `${location.origin}/pdfium.wasm` });
    return () => engine.value && h(EmbedPDF, { engine: engine.value, plugins, onInitialized });
  },
}).mount('#app');
