// node report.mjs: tells the owner about out/check.json in one GitHub issue, and only when there is
// news. Used by .github/workflows/embedpdf.yml. DRY_RUN=1 prints instead.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const { version, pinned, failures } = JSON.parse(readFileSync('out/check.json', 'utf8'));
const { GITHUB_REPOSITORY: repo, GITHUB_RUN_ID: id, DRY_RUN } = process.env;
const gh = (...args) => execFileSync('gh', [...args, '--repo', repo], { encoding: 'utf8' });
const write = (...args) => (DRY_RUN ? console.log('gh', ...args) : console.log(gh(...args)));

const isNew = version && version !== pinned;
const news = isNew || failures.length > 0;
const key = `<!-- state: ${JSON.stringify([isNew ? version : null, failures.map(({ name }) => name).sort()]).replaceAll('--', '- -')} -->`;
const subject = isNew ? `EmbedPDF ${version}` : 'The skills';
const title = failures.length ? `${subject}: ${failures.length} check${failures.length > 1 ? 's' : ''} failed` : `${subject}: every check passed`;
// Output of the tests goes in a code block, with a fence it can't close.
const block = (text) => `\`\`\`\`text\n${text.replaceAll('````', "'''")}\n\`\`\`\``;
const body = [
  key,
  isNew ? `EmbedPDF **${version}** is out. The skills were last checked by hand on **${pinned}**.` : `Checked on EmbedPDF ${pinned}, the version the skills name.`,
  failures.length ? `## Failed\n\n${failures.map(({ name, output }) => `### ${name}\n\n${block(output)}`).join('\n\n')}` : 'Every recipe, type check and docs link still works.',
  isNew &&
    `## To do\n\n${[
      failures.length && 'Fix what failed, in the skills or in the tests',
      'Read the [release notes](https://github.com/embedpdf/embed-pdf-viewer/releases) for things the skills should mention',
      `Change ${pinned} to ${version} in \`skills/\`, \`README.md\`, \`tests/README.md\`, and in \`package.json\` in \`tests/\` and \`tests/angular/\``,
    ].filter(Boolean).map((item) => `- [ ] ${item}`).join('\n')}`,
  `[Full log and screenshots](https://github.com/${repo}/actions/runs/${id}). This issue is updated by a weekly check, and closes itself when nothing is left to do.`,
].filter(Boolean).join('\n\n');

const label = 'embedpdf-check';
const [issue] = DRY_RUN && !repo ? [] : JSON.parse(gh('issue', 'list', '--label', label, '--state', 'open', '--limit', '1', '--json', 'number,body'));
if (!news) {
  if (issue) write('issue', 'close', String(issue.number), '--comment', `Nothing left to do: everything passes on ${pinned}, the newest version.`);
  else console.log('No news.');
} else if (issue?.body.includes(key)) {
  console.log(`No change since the last run: #${issue.number} already says it.`);
} else {
  writeFileSync('out/issue.md', body);
  if (DRY_RUN) console.log(`${title}\n\n${body}\n`);
  if (issue) {
    write('issue', 'edit', String(issue.number), '--title', title, '--body-file', 'out/issue.md');
    write('issue', 'comment', String(issue.number), '--body', `${title}. The description above is up to date.`); // an edit alone notifies nobody
  } else {
    write('label', 'create', label, '--force', '--description', 'From the weekly EmbedPDF check');
    write('issue', 'create', '--title', title, '--body-file', 'out/issue.md', '--label', label, '--assignee', repo?.split('/')[0]);
  }
}
