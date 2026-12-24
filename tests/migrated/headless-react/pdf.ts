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
  stagePlugin({ zoom: { mode: 'fit-width' } }),
  stagePlugin({ id: 'stage-thumbs', token: ThumbsToken, interaction: false, zoomGestures: false, zoom: { pageWidth: 120 } }),
  renderPlugin(),
  interactionPlugin(),
  selectionPlugin(),
  historyPlugin(),
  annotationPlugin(),
  searchPlugin(),
];

export const report = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};
