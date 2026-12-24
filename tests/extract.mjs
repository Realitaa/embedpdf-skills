// Writes every named code block of the skills to .generated/<skill>/<page>/<file>, so the tests
// run the code people get. A block is named by a line before it with only `file.ext`:
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = join(import.meta.dirname, '..', 'skills');
const out = join(import.meta.dirname, '.generated');
// Angular has its own toolchain, and imports resolve from there.
const angular = join(import.meta.dirname, 'angular/src/generated');
for (const folder of [out, angular]) rmSync(folder, { recursive: true, force: true });

for (const file of readdirSync(root, { recursive: true }).filter((name) => name.endsWith('.md'))) {
  const [skill, ...rest] = file.split('/');
  const page = rest.at(-1).replace('.md', '').toLowerCase();
  const text = readFileSync(join(root, file), 'utf8');
  for (const [, name, code] of text.matchAll(/^`([\w./-]+\.\w+)`:\n\n```\w+\n([\s\S]*?)^```/gm)) {
    const target = skill === 'embedpdf-angular' ? join(angular, page, name) : join(out, skill, page, name);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, code);
  }
}
