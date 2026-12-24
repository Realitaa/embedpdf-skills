# Tests

They run the code that people get: `extract.mjs` copies every named code block out of the skills, and
the tests use those files. Run by hand, for example when a new EmbedPDF version is out. Pinned to
EmbedPDF 3.10.0, and 2.15.1 for the migration.

Needs Node 22.18 or later, Python with `pypdf`, and Playwright with Chromium
(`npm i -g playwright && npx playwright install chromium`, then `export NODE_PATH=$(npm root -g)`).

```sh
./setup.sh            # once
node extract.mjs      # after every change to a skill
```

`node check.mjs` runs all of it, and `node check.mjs 3.11.0` runs it against another version. That second
form changes `package.json` and the lockfiles.

| What | How |
| :-- | :-- |
| Types | `npx vue-tsc -p .` and `npx svelte-check --tsconfig ./tsconfig.json`; each complains about the other's files only |
| Recipes in the browser | `npx vite`, and in `angular/`: `npm run build && npm start`; then `node browser.mjs`, or `node browser.mjs vue-persistence react-headless`. Two or three hosts at a time: more overload the machine and time out |
| Migrated apps | also `npx vite` in `v2/`; then `node browser.mjs v2-headless-vue migrated-headless-vue` |
| Engine in Node | `node engine-node.mjs` |
| Names, code and converter of `embedpdf-migrate` | in `v2/`, with its `npx vite` running: `node make-data.mjs`; then `node migrate.mjs` |
| Docs links and section names | `node links.mjs` |

- `hosts/`: small pages that mount one recipe each.
- `v2/`: three working apps on EmbedPDF v2. `migrated/`: the same apps after following the skill. Both
  must pass the same scenarios.
- Screenshots go to `out/`.

## Weekly check

[`embedpdf.yml`](../.github/workflows/embedpdf.yml) runs every Monday, and by hand from the Actions tab.
When npm has a newer EmbedPDF than `package.json` here, it runs `check.mjs` on it; otherwise it checks only the docs
links. `report.mjs` puts the result in one issue labelled `embedpdf-check`, and says nothing when nothing
changed. It never edits a skill: read the issue, fix what failed, then raise the version by hand.

How the skills did when an AI agent used them: [results.md](results.md).
