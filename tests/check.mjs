// node check.mjs [version]: runs every test, against another EmbedPDF version if you name one, and
// writes out/check.json for report.mjs. `node check.mjs --links` checks only the docs links.
// Naming a version changes package.json and the lockfiles: don't commit that by accident.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const version = process.argv[2];
const linksOnly = version === '--links';
const pinned = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies['@embedpdf/engine'];
const failures = [];
mkdirSync('out', { recursive: true });

function run(command, { cwd = '.', env = {}, minutes = 5 } = {}) {
  console.log(`\n$ ${command}${cwd === '.' ? '' : `   (in ${cwd}/)`}`);
  const { status, stdout, stderr } = spawnSync(command, { shell: true, cwd, encoding: 'utf8', timeout: minutes * 60_000, env: { ...process.env, ...env }, maxBuffer: 1e8 });
  const output = (stdout + stderr).replace(/\x1b\[[\d;]*m/g, '');
  console.log(output.trim());
  return { ok: status === 0, output };
}
const fail = (name, output) => failures.push({ name, output: output.trim().split('\n').slice(-25).join('\n').slice(-2500) });
/** A failure counts only when it happens twice. */
function check(name, command, options) {
  if (run(command, options).ok) return true;
  const again = run(command, options);
  if (!again.ok) fail(name, again.output);
  return again.ok;
}
function finish() {
  writeFileSync('out/check.json', JSON.stringify({ version: linksOnly ? null : (version ?? pinned), pinned, failures }, null, 2));
  console.log(failures.length ? `\nFAILED: ${failures.map(({ name }) => name).join(', ')}` : '\nEverything passed');
  process.exit(failures.length ? 1 : 0);
}

check('Docs links', 'node links.mjs');
if (linksOnly) finish();

if (version && version !== pinned) {
  const install = (cwd) => {
    const { dependencies, devDependencies } = JSON.parse(readFileSync(`${cwd}/package.json`, 'utf8'));
    const names = Object.keys({ ...dependencies, ...devDependencies }).filter((name) => name.startsWith('@embedpdf/'));
    return check(`Install in tests/${cwd === '.' ? '' : cwd}`, `npm install --save-exact ${names.map((name) => `${name}@${version}`).join(' ')}`, { cwd });
  };
  if (![install('.'), install('angular')].every(Boolean)) finish();
}

run('node extract.mjs');
check('Engine in Node', 'node engine-node.mjs');

// Each type checker can't read the other framework's files, and says so. Those lines don't count.
function types(name, command, isError, foreign) {
  const { ok, output } = run(command);
  const lines = output.split('\n');
  const errors = lines.filter((line) => isError.test(line) && !foreign.test(line));
  if (errors.length) fail(name, errors.join('\n'));
  else if (!ok && !lines.some((line) => isError.test(line))) fail(name, output);
}
types('Types (vue-tsc)', 'npx vue-tsc -p . --pretty false', /error TS/, /Cannot find module '[^']*\.svelte'/);
types('Types (svelte-check)', 'npx svelte-check --tsconfig ./tsconfig.json --output machine', / ERROR /, /Cannot find module '[^']*\.vue'/);
const angular = check('Angular build', 'npm run build', { cwd: 'angular' });

const servers = [];
const serve = async (command, args, cwd, url) => {
  servers.push(spawn(command, args, { cwd, stdio: 'ignore' }));
  for (let i = 0; i < 60; i++) {
    if (await fetch(url).then((response) => response.ok, () => false)) return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  fail(`Server at ${url}`, 'did not start');
};
process.on('exit', () => servers.forEach((server) => server.kill()));
const vite = 'node_modules/vite/bin/vite.js';
await serve('node', [vite], '.', 'http://localhost:5199/');
await serve('node', [vite], 'v2', 'http://localhost:5200/headless-vue/');
if (angular) await serve('python3', ['-m', 'http.server', '5198', '-d', 'dist/browser'], 'angular', 'http://localhost:5198/');

if (check('v2 sample data', 'node make-data.mjs', { cwd: 'v2' })) check('embedpdf-migrate names, code and converter', 'node migrate.mjs');

// The browser: everything once, then only what failed again, one scenario at a time.
const failed = (output) => [...output.matchAll(/^FAIL ([\w-]+): (.*)$/gm)];
const SKIP = angular ? '' : 'angular'; // its build failed, and that is reported already
const first = run('node browser.mjs', { minutes: 25, env: { SKIP } });
if (!first.ok) {
  if (!failed(first.output).length) fail('Browser', first.output), finish(); // it crashed
  const hosts = [...new Set(failed(first.output).map(([, host]) => host))];
  const again = run(`node browser.mjs ${hosts.join(' ')}`, { minutes: 25, env: { SERIAL: '1' } });
  const still = failed(again.output);
  for (const host of new Set(still.map(([, host]) => host)))
    fail(`Browser: ${host}`, still.filter(([, name]) => name === host).map(([, , text]) => text).join('\n'));
  if (!again.ok && !still.length) fail('Browser', again.output);
}
finish();
