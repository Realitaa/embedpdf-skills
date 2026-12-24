// report.pdf comes with five annotations of its own; welcome.pdf has none
export const reports = [
  { id: 'r1', url: '/report.pdf' },
  { id: 'r2', url: '/welcome.pdf' },
];
declare global {
  interface Window {
    show(index: number): void;
  }
}
