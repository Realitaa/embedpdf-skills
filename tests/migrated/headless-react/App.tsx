import { AnnotationLayer } from '@embedpdf/react/annotation';
import { useHistory } from '@embedpdf/react/history';
import { useInteraction, useInteractionState } from '@embedpdf/react/interaction';
import { RenderLayer } from '@embedpdf/react/render';
import { DocumentGate, saveFile, useDocuments, Viewer } from '@embedpdf/react/runtime';
import { SearchLayer, useSearch, useSearchState } from '@embedpdf/react/search';
import { SelectionLayer } from '@embedpdf/react/selection';
import { Stage, useStage, useStageState } from '@embedpdf/react/stage';
import { engine, plugins, report, ThumbsToken } from './pdf';

export function App() {
  return (
    <Viewer engine={engine} plugins={plugins} identity={{ displayName: 'Rina' }} initialDocuments={[{ source: report }]}>
      <DocumentGate fallback={<p>Loading…</p>}>
        <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
          <Toolbar />
          <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
            <Thumbnails />
            <Stage style={{ flex: 1, minWidth: 0, background: '#eef1f4' }}>
              {() => (
                <>
                  <RenderLayer />
                  <SearchLayer />
                  <SelectionLayer />
                  <AnnotationLayer />
                </>
              )}
            </Stage>
          </div>
        </div>
      </DocumentGate>
    </Viewer>
  );
}

function Toolbar() {
  const stage = useStage();
  const { zoomLevel, currentPageIndex, pageCount } = useStageState();
  const search = useSearch();
  const { hitCount, activeHitIndex } = useSearchState();
  const interaction = useInteraction();
  const highlighting = useInteractionState().activeToolId === 'highlight';
  const history = useHistory();
  const documents = useDocuments();

  return (
    <div role="toolbar">
      <button onClick={() => stage.zoomOut()}>Zoom out</button>
      <output>{Math.round(zoomLevel * 100)}%</output>
      <button onClick={() => stage.zoomIn()}>Zoom in</button>
      <button onClick={() => stage.previousPage()}>Previous page</button>
      <output>
        {currentPageIndex + 1} / {pageCount}
      </output>
      <button onClick={() => stage.nextPage()}>Next page</button>
      <input type="search" aria-label="Search" onChange={(event) => search.search({ text: event.target.value })} />
      <output>
        {hitCount ? activeHitIndex + 1 : 0} of {hitCount}
      </output>
      <button onClick={() => search.nextHit()}>Next match</button>
      <button aria-pressed={highlighting} onClick={() => interaction.activateTool(highlighting ? 'pointer' : 'highlight')}>
        Highlight
      </button>
      <button onClick={() => history.undo()}>Undo</button>
      <button onClick={async () => saveFile(await documents.download(), 'report.pdf')}>Download</button>
    </div>
  );
}

function Thumbnails() {
  const main = useStage();
  return (
    <Stage token={ThumbsToken} style={{ width: 160 }}>
      {(page) => (
        <button
          aria-label={`Page ${page.pageIndex + 1}`}
          style={{ position: 'absolute', inset: 0, padding: 0, border: 0 }}
          onClick={() => main.goToPage(page.ref)}
        >
          <RenderLayer thumbnail />
        </button>
      )}
    </Stage>
  );
}
