import { localEngine } from '@embedpdf/engine';
import { annotationPlugin } from '@embedpdf/vue/annotation';
import { historyPlugin } from '@embedpdf/vue/history';
import { interactionPlugin } from '@embedpdf/vue/interaction';
import { renderPlugin } from '@embedpdf/vue/render';
import { createCapabilityToken, type OpenInput } from '@embedpdf/vue/runtime';
import { searchPlugin } from '@embedpdf/vue/search';
import { selectionPlugin } from '@embedpdf/vue/selection';
import { stagePlugin, type StageCapability } from '@embedpdf/vue/stage';

export const engine = localEngine();
export const ThumbsToken = createCapabilityToken<StageCapability>('stage-thumbs');

export const plugins = [
  stagePlugin({ zoom: { mode: 'fit-width' }, padding: 16, gap: 10 }), // v2's spacing
  stagePlugin({ id: 'stage-thumbs', token: ThumbsToken, interaction: false, zoomGestures: false, zoom: { pageWidth: 120 } }),
  renderPlugin(),
  interactionPlugin(),
  selectionPlugin(),
  historyPlugin(),
  // v2's colors, so new notes match the old ones
  annotationPlugin({
    tools: [
      { id: 'highlight', defaults: { color: '#ffcd45' } },
      { id: 'ink', defaults: { color: '#e44234', strokeWidth: 6 } },
    ],
  }),
  searchPlugin(),
];

export const report = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};
