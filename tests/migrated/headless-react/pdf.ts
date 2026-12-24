import { localEngine } from '@embedpdf/engine';
import { annotationPlugin } from '@embedpdf/react/annotation';
import { historyPlugin } from '@embedpdf/react/history';
import { interactionPlugin } from '@embedpdf/react/interaction';
import { renderPlugin } from '@embedpdf/react/render';
import { createCapabilityToken, type OpenInput } from '@embedpdf/react/runtime';
import { searchPlugin } from '@embedpdf/react/search';
import { selectionPlugin } from '@embedpdf/react/selection';
import { stagePlugin, type StageCapability } from '@embedpdf/react/stage';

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
