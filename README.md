# EmbedPDF agent skills (unofficial)

[Agent skills](https://skills.sh) that help AI coding agents build PDF features with
[EmbedPDF](https://www.embedpdf.com) v3. They aren't made or endorsed by the EmbedPDF team.

## Skills

| Skill | For | Status |
| :-- | :-- | :-- |
| [`embedpdf-vue`](skills/embedpdf-vue/SKILL.md) | Vue 3 and Nuxt: ready-made viewer, headless components, saving annotations | Available |
| [`embedpdf-react`](skills/embedpdf-react/SKILL.md) | React and Next.js | Available |
| `embedpdf-svelte` | Svelte and SvelteKit | Planned |
| [`embedpdf-angular`](skills/embedpdf-angular/SKILL.md) | Angular 20.2+ | Available |
| [`embedpdf-vanilla`](skills/embedpdf-vanilla/SKILL.md) | Plain HTML and JavaScript, or any stack without its own package | Available |
| [`embedpdf-engine`](skills/embedpdf-engine/SKILL.md) | The PDF engine without a UI, in Node or the browser | Available |
| [`embedpdf-migrate`](skills/embedpdf-migrate/SKILL.md) | Moving a project from v2 to v3, stored annotations included | Available |

Each framework skill covers both the viewer and the headless components, so an app needs only one.

## Install

```sh
npx skills add Realitaa/embedpdf-skills --skill embedpdf-vue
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

## Versions

Tested with EmbedPDF 3.10.0. EmbedPDF releases often: if something here no longer matches, trust the
[official docs](https://www.embedpdf.com/docs) and please open an issue.

## License

MIT
