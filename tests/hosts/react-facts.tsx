import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PDFViewer } from '@embedpdf/viewer-react';

declare global {
  interface Window {
    seen: string[];
    setSrc(src: string): void;
  }
}
window.seen = [];

/** `src` can change, `plugins` is inline on purpose, and every id is written down. */
function Facts() {
  const [src, setSrc] = useState('/welcome.pdf');
  window.setSrc = setSrc;
  return (
    <PDFViewer
      src={src}
      plugins={{ stage: { spread: src === '/welcome.pdf' ? 'none' : 'odd' } }}
      onReady={(viewer) => {
        try {
          viewer.get('annotation');
        } catch (error) {
          window.seen.push((error as { code: string }).code);
        }
      }}
      onDocumentChange={(id) => window.seen.push(String(id))}
      style={{ height: '100%' }}
    />
  );
}
export const mount = (target: HTMLElement) =>
  createRoot(target).render(<Facts />);
