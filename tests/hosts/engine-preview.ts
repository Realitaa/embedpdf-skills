import { openPreview } from '../.generated/embedpdf-engine/browser/preview';

export async function mount(target: HTMLElement) {
  const img = document.createElement('img');
  const out = document.createElement('output');
  target.append(out, img);
  const response = await fetch('/report.pdf');
  const preview = await openPreview(await response.blob());
  const aborted = new AbortController();
  const first = preview.show(1, img, 300, aborted.signal);
  aborted.abort();
  await first; // must not throw
  const skipped = !img.src;
  await preview.show(1, img, 400);
  await preview.show(0, img, 500);
  await img.decode();
  const matches = [];
  for await (const batch of preview.search('growth')) matches.push(...batch);
  out.textContent = JSON.stringify({ skipped, pages: preview.pageCount, matches: matches.length, snippet: matches[0]?.snippet?.match, width: img.naturalWidth, css: img.clientWidth });
}
