import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Reader } from '../.generated/embedpdf-react/headless/Reader';

export const mount = (target: HTMLElement) =>
  createRoot(target).render(<StrictMode><Reader /></StrictMode>);
