# Trial runs

How the skills did when an AI agent used them. Each run was one Claude Opus agent with a short prompt,
the way a person would write it. The checks were fixed before the runs. One run per case is a hint, not
proof.

## Every skill once

No comparison run, so this shows that the skills work, not that they beat working without them.

| Skill | Task | Tokens, time |
| :-- | :-- | :-- |
| `embedpdf-react` | Report review app | 157k, 7m47s |
| `embedpdf-svelte` | Report review app | 220k, 10m14s |
| `embedpdf-angular` | Report review app | 189k, 9m24s |
| `embedpdf-vanilla` | Page to read and annotate a PDF | 148k, 7m28s |
| `embedpdf-engine` | Script that highlights a word | 72k, 41s |
| `embedpdf-migrate` | Headless Vue app from v2 to v3 | 135k, 5m53s |

Every result passed its checks. For the review apps these were saved annotations after a reload and a
quick switch, deletions and their undo, status and authors.

An extra test, not one of the checks, found a limit in all three review apps: reloading the page within
milliseconds of a change loses that change.

The runs also found mistakes in the skills, which are fixed in the published versions.

## `embedpdf-vue`, with and without

The same prompt with and without the skill, one run per cell. "v2" is the second draft of the skill, not
EmbedPDF v2. The published version adds a few notes made after this comparison.

| Task | Without the skill | With the skill (v2) |
| :-- | :-- | :-- |
| Report review app with saved annotations | passed 10 of 11 checks, 273k tokens, 12m33s | passed the same 10, 170k tokens, 7m02s |
| Custom PDF reader | passed all checks, 189k tokens, 5m52s | passed all checks, 182k tokens, 6m15s |

The skill saved effort on the harder task and made no real difference on the simpler one. It didn't raise
quality in either.
