import { EmbedPDF } from '@embedpdf/core/react';
import { usePdfiumEngine } from '@embedpdf/engines/react';
import { AnnotationLayer, useAnnotation } from '@embedpdf/plugin-annotation/react';
import { DocumentContent } from '@embedpdf/plugin-document-manager/react';
import { useExport } from '@embedpdf/plugin-export/react';
import { useHistoryCapability } from '@embedpdf/plugin-history/react';
import { PagePointerProvider } from '@embedpdf/plugin-interaction-manager/react';
import { RenderLayer } from '@embedpdf/plugin-render/react';
import { Scroller, useScroll } from '@embedpdf/plugin-scroll/react';
import { SearchLayer, useSearch } from '@embedpdf/plugin-search/react';
import { SelectionLayer } from '@embedpdf/plugin-selection/react';
import { ThumbImg, ThumbnailsPane } from '@embedpdf/plugin-thumbnail/react';
import { Viewport } from '@embedpdf/plugin-viewport/react';
import { useZoom } from '@embedpdf/plugin-zoom/react';
import { plugins } from './plugins';

export function App() {
  const { engine, isLoading } = usePdfiumEngine({ wasmUrl: `${location.origin}/pdfium.wasm` });
  if (isLoading || !engine) return <p>Loading the PDF engine…</p>;
  return (
    <EmbedPDF engine={engine} plugins={plugins}>
      {({ activeDocumentId: id }) =>
        id && (
          <DocumentContent documentId={id}>
            {({ isLoaded }) => (isLoaded ? <Reader id={id} /> : <p>Loading…</p>)}
          </DocumentContent>
        )
      }
    </EmbedPDF>
  );
}

function Reader({ id }: { id: string }) {
  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Toolbar id={id} />
      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        <Thumbnails id={id} />
        <Viewport documentId={id} style={{ flex: 1, minWidth: 0, background: '#eef1f4' }}>
          <Scroller
            documentId={id}
            renderPage={({ pageIndex }) => (
              <PagePointerProvider documentId={id} pageIndex={pageIndex}>
                <RenderLayer documentId={id} pageIndex={pageIndex} style={{ pointerEvents: 'none' }} />
                <SearchLayer documentId={id} pageIndex={pageIndex} />
                <SelectionLayer documentId={id} pageIndex={pageIndex} />
                <AnnotationLayer documentId={id} pageIndex={pageIndex} />
              </PagePointerProvider>
            )}
          />
        </Viewport>
      </div>
    </div>
  );
}

function Toolbar({ id }: { id: string }) {
  const { provides: zoom, state: zoomState } = useZoom(id);
  const { provides: scroll, state: scrollState } = useScroll(id);
  const { provides: search, state: searchState } = useSearch(id);
  const { provides: annotation, state: annotationState } = useAnnotation(id);
  const { provides: exporter } = useExport(id);
  const { provides: history } = useHistoryCapability();
  const find = (text: string) => (text ? search?.searchAllPages(text) : search?.stopSearch());
  const nextMatch = () => {
    const result = searchState.results[search?.nextResult() ?? -1];
    if (result) scroll?.scrollToPage({ pageNumber: result.pageIndex + 1 });
  };
  const highlighting = annotationState.activeToolId === 'highlight';

  return (
    <div role="toolbar">
      <button onClick={() => zoom?.zoomOut()}>Zoom out</button>
      <output>{Math.round(zoomState.currentZoomLevel * 100)}%</output>
      <button onClick={() => zoom?.zoomIn()}>Zoom in</button>
      <button onClick={() => scroll?.scrollToPreviousPage()}>Previous page</button>
      <output>
        {scrollState.currentPage} / {scrollState.totalPages}
      </output>
      <button onClick={() => scroll?.scrollToNextPage()}>Next page</button>
      <input type="search" aria-label="Search" onChange={(event) => find(event.target.value)} />
      <output>
        {searchState.total ? searchState.activeResultIndex + 1 : 0} of {searchState.total}
      </output>
      <button onClick={nextMatch}>Next match</button>
      <button aria-pressed={highlighting} onClick={() => annotation?.setActiveTool(highlighting ? null : 'highlight')}>
        Highlight
      </button>
      <button onClick={() => history?.undo()}>Undo</button>
      <button onClick={() => exporter?.download()}>Download</button>
    </div>
  );
}

function Thumbnails({ id }: { id: string }) {
  const { provides: scroll } = useScroll(id);
  return (
    <ThumbnailsPane documentId={id} style={{ width: 160 }}>
      {(meta) => (
        <button
          key={meta.pageIndex}
          aria-label={`Page ${meta.pageIndex + 1}`}
          style={{ position: 'absolute', top: meta.top, height: meta.wrapperHeight, width: '100%', padding: 0, border: 0 }}
          onClick={() => scroll?.scrollToPage({ pageNumber: meta.pageIndex + 1 })}
        >
          <div style={{ width: meta.width, height: meta.height, margin: '0 auto' }}>
            <ThumbImg documentId={id} meta={meta} />
          </div>
        </button>
      )}
    </ThumbnailsPane>
  );
}
