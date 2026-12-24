// node links.mjs: every docs link in the skills answers, and every section named next to one exists.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = '../skills';
const files = readdirSync(root, { recursive: true }).filter((name) => name.endsWith('.md'));
const pages = new Map(); // url -> [{ file, section }]
const add = (url, file, section) => pages.set(url, [...(pages.get(url) ?? []), { file, section }]);

for (const file of files) {
  const text = readFileSync(join(root, file), 'utf8');
  const fw = file.match(/^embedpdf-(\w+)/)[1];
  const headless = fw === 'vanilla' ? 'react' : fw === 'migrate' ? 'vue' : fw;
  for (const [, section, url] of text.matchAll(/(?:"([^"]+)"[\s\w]{0,12})?\[[^\]]*\]\((https:[^)]+)\)/g)) add(url.split('#')[0], file, section);
  // A page named in code: "Section" in `path/page.md`, and the lists under "Look things up"
  const viewer = `https://www.embedpdf.com/docs/viewer/${fw === 'migrate' ? 'vue' : fw}`;
  for (const [, section, page] of text.matchAll(/"([^"]+)"\s+in\s+`([\w/-]+)\.md`/g)) {
    const base = fw === 'engine' ? 'https://www.embedpdf.com/docs/engine' : page.startsWith('customize') ? viewer : `https://www.embedpdf.com/docs/headless/${headless}`;
    add(`${base}/${page}.md`, file, section);
  }
  const list = text.split(/^## .*Look things up.*$/m)[1]?.split(/^Offline/m)[0];
  for (const block of list?.split(/\n(?=- )/) ?? []) {
    const base = block.match(/`(https:[^`]*)\/<page>\.md`/)?.[1] ?? (fw === 'engine' && 'https://www.embedpdf.com/docs/engine');
    for (const [, url] of block.matchAll(/`(https:[^`<]+)`/g)) add(url, file);
    if (base) for (const [, page] of block.replace(/\([^)]*\)/g, '').matchAll(/`([a-z][\w/-]*)`/g)) add(`${base}/${page}.md`, file);
  }
}
let bad = 0;
await Promise.all([...pages].map(async ([url, uses]) => {
  const response = await fetch(url);
  const text = await response.text();
  for (const { file, section } of uses) {
    const problem = !response.ok ? response.status : section && !new RegExp(`^#+ .*${section.replace(/[^\w ]/g, '.')}`, 'mi').test(text) && `no section "${section}"`;
    if (problem) bad++, console.log(`${file}: ${url}: ${problem}`);
  }
}));
console.log(`${pages.size} pages checked, ${bad} problems`);
process.exitCode = bad ? 1 : 0;
