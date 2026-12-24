import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ReportViewer } from '../.generated/embedpdf-react/persistence/ReportViewer';
import { reports } from './reports';

function Host() {
  const [index, setIndex] = useState(0);
  window.show = setIndex;
  return <ReportViewer report={reports[index]} />;
}
export const mount = (target: HTMLElement) =>
  createRoot(target).render(<StrictMode><Host /></StrictMode>);
