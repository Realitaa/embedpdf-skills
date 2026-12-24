# EmbedPDF Skills

Agent skills that teach AI coding agents to build PDF features with [EmbedPDF](https://www.embedpdf.com) v3: show, annotate, search, fill in, sign, redact and save PDFs.

EmbedPDF v3 renamed its packages and most of its API. The v2 packages are still on npm without a deprecation warning, so an agent working from memory can easily install the wrong version or call methods that no longer exist. These skills give it the current names, tested code, and warnings about the mistakes that lose people's work.

This is an unofficial project, not made or endorsed by the EmbedPDF team.

[Skills](#skills) · [Install](#install) · [Usage](#usage) · [What the skills cover](#what-the-skills-cover) · [Testing](#testing) · [FAQ](#faq)

## Skills

Pick the one for your stack. Most projects need only one.

| Skill | Pick it for | Viewer | Headless |
| :-- | :-- | :-: | :-: |
| [`embedpdf-react`](skills/embedpdf-react/SKILL.md) | React and Next.js | Yes | Yes |
| [`embedpdf-vue`](skills/embedpdf-vue/SKILL.md) | Vue 3 and Nuxt | Yes | Yes |
| [`embedpdf-svelte`](skills/embedpdf-svelte/SKILL.md) | Svelte 5 and SvelteKit | Yes | Yes |
| [`embedpdf-angular`](skills/embedpdf-angular/SKILL.md) | Angular 20.2 or later | Yes | Yes |
| [`embedpdf-vanilla`](skills/embedpdf-vanilla/SKILL.md) | Plain HTML and JavaScript, or a stack without its own package, such as Laravel, Django or WordPress | Yes | No |

**Viewer** is EmbedPDF's ready-made interface, which you configure. **Headless** gives you the parts to draw your own; EmbedPDF has no headless package for plain JavaScript.

Two more skills cover work outside a single framework:

| Skill | Pick it for |
| :-- | :-- |
| [`embedpdf-engine`](skills/embedpdf-engine/SKILL.md) | Working on PDF files from code, without a viewer, in Node or the browser: extract text, highlight, fill in forms, redact, render pages |
| [`embedpdf-migrate`](skills/embedpdf-migrate/SKILL.md) | Moving a project from EmbedPDF v2 to v3, including annotations stored as JSON |

## Install

Run this in your project and choose from the list:

```sh
npx skills add Realitaa/embedpdf-skills
```

Or name the skills you want:

```sh
npx skills add Realitaa/embedpdf-skills --skill embedpdf-react
npx skills add Realitaa/embedpdf-skills --skill embedpdf-vue embedpdf-migrate
```

Add `-g` to install for all your projects. The [skills CLI](https://github.com/vercel-labs/skills) puts the files where your agent reads them.

To update or remove a skill:

```sh
npx skills update embedpdf-react
npx skills remove embedpdf-react
```

You can also copy a folder from [`skills/`](skills) into your agent's skills folder by hand.

## Usage

Ask for what you need as usual. The agent loads a skill when the task matches its description, for example:

| You ask | Skill |
| :-- | :-- |
| "Add a page where mentors can highlight and comment on a PDF report, and keep their notes after a reload." | The one for your framework |
| "Build a PDF reader with our own toolbar, thumbnails and search." | The one for your framework |
| "Write a script that redacts a client's name in these PDFs." | `embedpdf-engine` |
| "Upgrade our EmbedPDF from v2 to v3 without losing the saved annotations." | `embedpdf-migrate` |

If the agent doesn't pick it up, name the skill in your request.

## What the skills cover

**Framework skills**

- Telling v2 from v3, and choosing between viewer, headless and engine
- Setting up the viewer: toolbar, features, theme, your own components
- Saving annotations so they survive a reload or a switch to another document
- Building your own interface with the headless components (not in `embedpdf-vanilla`)
- Framework details, such as Strict Mode in React or bundle budgets in Angular

**`embedpdf-engine`**

- Opening, searching, annotating and saving files, in Node and the browser
- Redaction that really removes the text, and saving without breaking signatures
- Filling in forms and turning pages into images

**`embedpdf-migrate`**

- v2 names and their v3 replacements, for the viewer and for headless apps
- Changes that give no error, such as zoom levels and page numbers
- A converter for annotations that v2 exported as JSON, and a list of what v3 no longer has

For everything else, the skills point the agent to the right page of the [official docs](https://www.embedpdf.com/docs) instead of copying it.

## Testing

Tested with EmbedPDF 3.10.0, and 2.15.1 for the migration.

- **The code in the skills runs.** The tests extract the recipes from the skill files and run them in Chromium or Node.
- **Every skill was tried by an AI agent** on a small project with a short prompt. The projects worked, with one known limit: a change made right before a page reload can still be lost.

Only `embedpdf-vue` was also compared with working without a skill, on two tasks. It took less time and fewer tokens on the harder task, made little difference on the simpler one, and didn't raise quality in either. The numbers are in [tests/results.md](tests/results.md), and how to run the tests is in [tests/README.md](tests/README.md).

## FAQ

<details>
<summary><strong>Which agents does it work with?</strong></summary>

Any agent that supports the `SKILL.md` format. So far the skills have been tried with Claude Code only.

</details>

<details>
<summary><strong>Do I need the engine skill as well as a framework skill?</strong></summary>

Only if you also process PDFs without showing them, for example in a script or on a server. The framework skills already cover the engine setup that a headless app needs.

</details>

<details>
<summary><strong>Does it work with EmbedPDF v2?</strong></summary>

No. The skills write v3 code. If your project is still on v2, `embedpdf-migrate` helps you move it.

</details>

<details>
<summary><strong>What if a newer EmbedPDF version behaves differently?</strong></summary>

Trust the official docs, and please open an [issue](https://github.com/Realitaa/embedpdf-skills/issues) with the version you use.

</details>

## License

[MIT](LICENSE)
