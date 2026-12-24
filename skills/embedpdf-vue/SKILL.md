---
name: embedpdf-vue
description: Build PDF features in Vue 3 or Nuxt apps with EmbedPDF v3 (@embedpdf/viewer-vue, @embedpdf/vue, @embedpdf/engine). Use whenever a Vue project needs to show, review, annotate, highlight, comment on, search, fill in, sign, redact, save or download PDFs with EmbedPDF, when code imports any @embedpdf/* package, when an EmbedPDF viewer is blank, loses annotations or ignores its props, or when moving from EmbedPDF 2.x (@embedpdf/vue-pdf-viewer, @embedpdf/snippet, plugin registry) to 3.x, even if the user only says "PDF viewer" and EmbedPDF is already installed.
---

# EmbedPDF v3 for Vue

Unofficial skill. Behaviour marked *(tested)* was observed on 3.10.0.

## 1. Settle the version first

v3 (November 2026) renamed the packages and most of the API, and what you remember is probably v2.
Both majors are still on npm and v2 isn't marked deprecated, so installing the wrong one gives no
warning. Check `package.json`, then:

| You see | It is |
| :-- | :-- |
| `@embedpdf/viewer-vue`, `@embedpdf/vue`, `@embedpdf/engine` | v3: use this skill |
| `@embedpdf/vue-pdf-viewer`, `@embedpdf/snippet`, `@embedpdf/engines`, `@embedpdf/pdfium`, `@embedpdf/plugin-*/vue` | v2: don't mix in v3 code. Migrate only if asked, following the [guide](https://www.embedpdf.com/docs/viewer/vue/migrate.md) (it covers the ready-made viewer only) |
| nothing | new project: install v3 |

v2 habits that don't work in v3: a `:config` prop, `registry.getPlugin(x).provides()`,
`disabledCategories`, `usePdfiumEngine()`, `ZoomMode.FitWidth`.

## 2. Choose a layer

- **Viewer**, `npm i @embedpdf/viewer-vue`: complete UI in one tag. The default choice. Its bars,
  buttons, panels, theme and features are all configurable, and it accepts your own components.
- **Headless**, `npm i @embedpdf/vue @embedpdf/engine`: you draw the whole UI. Choose it only when
  the design can't be bars, panels and regions around the pages. Read
  [references/headless.md](references/headless.md).
- **Engine** alone, `@embedpdf/engine`: PDF work with no UI, in the browser or Node.

Keep all `@embedpdf/*` packages on the same version.

## 3. Viewer essentials

```vue
<script setup lang="ts">
import { shallowRef } from 'vue';
import { PDFViewer, type Viewer, type ViewerConfig } from '@embedpdf/viewer-vue';

defineProps<{ src: string | File }>();
const viewer = shallowRef<Viewer | null>(null);

const config: ViewerConfig = {
  identity: { displayName: 'Rina' },           // author of new annotations; otherwise it's null
  features: { redaction: false, 'documents.print': false },
  plugins: { stage: { zoom: { mode: 'fit-width' } } },
  commands: [{ id: 'acme:approve', label: 'Approve', icon: 'check', run: () => {} }],
  layout: (layout) => layout.add('acme:approve', { to: 'main', section: 'end' }),
};
</script>

<template>
  <PDFViewer :src="src" v-bind="config" style="height: 100%" @ready="viewer = $event" />
</template>
```

- **Give it a height.** It fills its box. In a flex layout: `flex: 1; min-height: 0`.
- **Hold `viewer` in a `shallowRef`**, not a `ref`, so Vue doesn't proxy it.
- **Only `src`, `theme`, `locale`, `features`, `readOnly`, `appState` and `fetch` are reactive.**
  Everything else is read once. An inline `:plugins="{…}"` is a new object each render and is
  ignored with a warning *(tested)*: use a constant, or remount with a new `:key`.
- **`ready` comes before the document.** `viewer.get('annotation')` there throws `not-ready`
  *(tested)*. Work inside `viewer.documents.onOpened(({ documentId }) => …)`, or use
  `viewer.watch(read, onChange, { immediate: true })`, which waits by itself.
- **`@document-change` also emits temporary ids** such as `pending:1` while loading *(tested)*.
  For storage keys take the id from `onOpened`: a URL source has its URL as id, a `File` its file
  name, so two uploads with the same name collide. Prefer your own record id.
- **`commands.execute()` never throws.** Check for `{ status: 'rejected', reason }`; a typo gives
  `not-found` *(tested)*.
- **Page indexes start at 0**: `viewer.get('stage').goToPage(0)`.
- **Files behind a login**: pass `fetch: (url, init) => fetch(url, { ...init, headers })`.
- **App state in toolbar buttons** goes through `:app-state` with a new object per change;
  commands read `({ appState })` in `enabled`, `active` and `run`.
- **Your own components** go in `<ToolbarItem id>`, `<Panel id>` or `<Region name>` inside
  `<PDFViewer>`. The first two also need a place in `layout` (`{ custom: id }`, `addPanel(id, …)`).
- Nuxt needs no `<ClientOnly>`.
- **Scope your `svg` CSS.** A global `svg { stroke: … }` also restyles what EmbedPDF draws on pages.
- **Not every language is built in**, Indonesian for one: see "A language of your own" in
  `customize/translations.md`.

## 4. Keeping people's work

Annotations live in the open document, in memory. Nothing is stored unless you store it, and this
is where most apps lose data:

- **Changing `src` replaces the document and discards unsaved annotations without asking**
  *(tested)*. Save before you switch.
- After a reload they're gone too, unless you restore them.

**Store the whole PDF by default**, from `viewer.documents.download(id)`: an API, or IndexedDB in a
browser-only app. It keeps everything, forms and signatures included. Use the annotation bundle
(`annotation.export()` as JSON) only when notes must live apart from the file, because edits and
deletions of annotations **already in the PDF** come back on reload *(tested)*.

Autosave has two traps, whichever you store *(tested)*:

- `onCreated`, `onUpdated` and `onDeleted` miss some changes: undoing a deletion fires none of them.
  Listen to `annotation.onResynced` and `documents.onUnsavedChangesChanged` too.
- Events fire after the engine is done, so on a quick switch no save is waiting yet. Always save
  before switching or closing.

[references/persistence.md](references/persistence.md) has tested code for both ways. Start from it.

`readOnly` leaves Undo and Redo working, so a "locked" document can still change: hide
`history:undo` and `history:redo` as well.

Two more ways to lose work, seen in apps built with this skill:

- A comment typed in the comments panel but not sent yet is gone when the document changes or
  reloads. Warn first.
- Two tabs on the same document overwrite each other's stored copy. Sync them or block the second.

## 5. Look things up, don't guess

Every docs page has a Markdown version. Fetch what you need rather than guessing
a name. Pages are long (up to 110 KB), so save one to a file, list its headings with `grep '^#'`, and
read only the section you need:

- Index: `https://www.embedpdf.com/llms/vue.txt`
- Viewer: `https://www.embedpdf.com/docs/viewer/vue/<page>.md`, with `setup`, `documents`,
  `code/viewer`, `code/plugins`, `features/turning-off`, `features/annotations`,
  `features/forms-and-signatures`, `customize/layout`, `customize/commands` (every built-in
  command id), `customize/components`, `customize/panels`, `customize/theming`
- Headless, whose plugin APIs are the same objects as `viewer.get(name)`:
  `https://www.embedpdf.com/docs/headless/vue/<page>.md`, with `annotations/with-code`,
  `annotations/saving`, `text/search`, `forms`, `viewing/stage`, `documents/saving`

Offline, read the `.d.ts` files in `node_modules/@embedpdf/*/dist`.

## 6. Check it in a browser

Type checks don't catch a zero-height viewer, a bad command id or lost annotations. Run
`vue-tsc`, then open the app and confirm: pages are visible, the console has no `[embedpdf]`
warnings, and an annotation survives both a reload and switching to another document and back.
