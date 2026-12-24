# EmbedPDF agent skills (unofficial)

[![skills.sh](https://skills.sh/b/Realitaa/embedpdf-skills)](https://skills.sh/Realitaa/embedpdf-skills)

[Agent skills](https://skills.sh) that help AI coding agents build PDF features with
[EmbedPDF](https://www.embedpdf.com) v3. They aren't made or endorsed by the EmbedPDF team.

## Skills

| Skill | For | Status |
| :-- | :-- | :-- |
| [`embedpdf-vue`](skills/embedpdf-vue/SKILL.md) | Vue 3 and Nuxt: ready-made viewer, headless components, saving annotations | Available |
| [`embedpdf-react`](skills/embedpdf-react/SKILL.md) | React and Next.js | Available |
| [`embedpdf-svelte`](skills/embedpdf-svelte/SKILL.md) | Svelte 5 and SvelteKit | Available |
| [`embedpdf-angular`](skills/embedpdf-angular/SKILL.md) | Angular 20.2+ | Available |
| [`embedpdf-vanilla`](skills/embedpdf-vanilla/SKILL.md) | Plain HTML and JavaScript, or any stack without its own package | Available |
| [`embedpdf-engine`](skills/embedpdf-engine/SKILL.md) | The PDF engine without a UI, in Node or the browser | Available |
| [`embedpdf-migrate`](skills/embedpdf-migrate/SKILL.md) | Moving a project from v2 to v3, stored annotations included | Available |

Each framework skill covers both the viewer and the headless components, so an app needs only one.
`embedpdf-vanilla` covers the viewer only: there are no headless components for plain JavaScript.

## Install

```sh
npx skills add Realitaa/embedpdf-skills                        # choose from a list
npx skills add Realitaa/embedpdf-skills --skill embedpdf-vue   # or name one
```

## Does `embedpdf-vue` help?

A small comparison with the same short prompt, one run per cell, on one Claude Opus model. Take it
as a hint, not proof.

| Task | Without the skill | With the skill (v2) |
| :-- | :-- | :-- |
| Report review app with saved annotations | passed 10 of 11 checks, 273k tokens, 12m33s | passed the same 10, 170k tokens, 7m02s |
| Custom PDF reader | passed all checks, 189k tokens, 5m52s | passed all checks, 182k tokens, 6m15s |

So it saved effort on the harder task and made no real difference on the simpler one. It didn't
raise quality in either. The published version adds a few notes made after this comparison.

## How the other skills were tried

One Claude Opus run per skill, with a short prompt and no comparison run, so this shows that they work,
not that they beat working without them. Every result passed the checks set before it: saved
annotations after a reload and a quick switch, deletions and their undo, status, authors.

| Skill | Task | Tokens, time |
| :-- | :-- | :-- |
| `embedpdf-react` | Report review app | 157k, 7m47s |
| `embedpdf-svelte` | Report review app | 220k, 10m14s |
| `embedpdf-angular` | Report review app | 189k, 9m24s |
| `embedpdf-vanilla` | Page to read and annotate a PDF | 148k, 7m28s |
| `embedpdf-engine` | Script that highlights a word | 72k, 41s |
| `embedpdf-migrate` | Headless Vue app from v2 to v3 | 135k, 5m53s |

One limit remains in the apps: reloading the page within milliseconds of a change can lose that change.
The runs also found mistakes in the skills, which are fixed in the published versions.

The code in the skills is tested too: see [tests](tests/README.md).

## Versions

Tested with EmbedPDF 3.10.0. EmbedPDF releases often: if something here no longer matches, trust the
[official docs](https://www.embedpdf.com/docs) and please open an issue.

## License

MIT
