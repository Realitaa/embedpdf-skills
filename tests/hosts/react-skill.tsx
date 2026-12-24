import { createRoot } from 'react-dom/client';
import { Report } from '../.generated/embedpdf-react/skill/Report';

export const mount = (target: HTMLElement) => createRoot(target).render(<Report src="/report.pdf" />);
