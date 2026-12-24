# Headless in Angular

Tested on 3.10.0: scroll, zoom, thumbnails, search, highlight and download.

Needs Angular 20.2 or later; works in zoneless apps. With Angular SSR nothing starts the engine on the
server. Put the reader in `@defer (on viewport)` with a `@placeholder` of the same height to keep it
out of the first download.

`pdf.ts`:

```ts
import type { StageCapability } from '@embedpdf/angular/stage';
import { createCapabilityToken } from '@embedpdf/angular/runtime';
import { localEngine } from '@embedpdf/engine';

// One engine for the app. It starts in the browser, on the first document.
export const engine = localEngine();

// Thumbnails are a second Stage over the same document, so it needs a token of its own.
export const ThumbsToken = createCapabilityToken<StageCapability>('stage-thumbs');
```

`reader.ts`:

```ts
import { Component } from '@angular/core';
import { EpdfAnnotationLayer, withAnnotation } from '@embedpdf/angular/annotation';
import { withInteraction } from '@embedpdf/angular/interaction';
import { EpdfRenderLayer, withRender } from '@embedpdf/angular/render';
import { EpdfDocumentGate, provideEmbedPdf, type OpenInput } from '@embedpdf/angular/runtime';
import { EpdfSearchLayer, withSearch } from '@embedpdf/angular/search';
import { EpdfSelectionLayer, withSelection } from '@embedpdf/angular/selection';
import { EpdfPageTemplate, EpdfStage, withStage } from '@embedpdf/angular/stage';
import { engine, ThumbsToken } from './pdf';
import { Thumbnails } from './thumbnails';
import { Toolbar } from './toolbar';

// The local engine opens bytes, not URLs.
const source = async (): Promise<OpenInput> => {
  const response = await fetch('/report.pdf');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return { kind: 'bytes', id: 'report', bytes: new Uint8Array(await response.arrayBuffer()) };
};

@Component({
  selector: 'app-reader',
  imports: [
    EpdfAnnotationLayer,
    EpdfDocumentGate,
    EpdfPageTemplate,
    EpdfRenderLayer,
    EpdfSearchLayer,
    EpdfSelectionLayer,
    EpdfStage,
    Thumbnails,
    Toolbar,
  ],
  providers: [
    provideEmbedPdf(
      { engine, initialDocuments: [{ source }] },
      withStage(),
      withStage({
        id: 'stage-thumbs',
        token: ThumbsToken,
        interaction: false,
        zoomGestures: false,
        zoom: { pageWidth: 120 },
      }),
      withRender(),
      withInteraction(), // selection and annotation need this
      withSelection(),
      withSearch(),
      withAnnotation(),
    ),
  ],
  host: { style: 'height: 100vh; display: flex; flex-direction: column' },
  template: `
    <ng-container *epdfDocumentGate="let document; fallback: loading">
      <app-toolbar />
      <div style="flex: 1; min-height: 0; display: flex">
        <app-thumbnails style="width: 160px" />
        <epdf-stage style="flex: 1; min-width: 0">
          <ng-template epdfPage>
            <epdf-render-layer />
            <epdf-search-layer />
            <epdf-selection-layer />
            <epdf-annotation-layer />
          </ng-template>
        </epdf-stage>
      </div>
    </ng-container>
    <ng-template #loading><p>Loading…</p></ng-template>
  `,
})
export class Reader {}
```

`toolbar.ts`:

```ts
import { Component, computed, inject } from '@angular/core';
import { EpdfInteraction } from '@embedpdf/angular/interaction';
import { EpdfDocuments, saveFile } from '@embedpdf/angular/runtime';
import { EpdfSearch } from '@embedpdf/angular/search';
import { EpdfStageRef } from '@embedpdf/angular/stage';

// Services need provideEmbedPdf() in a component above, and *epdfDocumentGate when they need a document.
@Component({
  selector: 'app-toolbar',
  template: `
    <div role="toolbar">
      <button (click)="stage.zoomOut()">Zoom out</button>
      <output>{{ percent() }}%</output>
      <button (click)="stage.zoomIn()">Zoom in</button>
      <button (click)="stage.previousPage()">Previous page</button>
      <output>{{ stage.currentPageIndex() + 1 }} / {{ stage.pageCount() }}</output>
      <button (click)="stage.nextPage()">Next page</button>
      <input #field type="search" aria-label="Search" (input)="search.search({ text: field.value })" />
      <output>{{ search.hitCount() ? search.activeHitIndex() + 1 : 0 }} of {{ search.hitCount() }}</output>
      <button (click)="search.nextHit()">Next match</button>
      <button [attr.aria-pressed]="highlighting()" (click)="toggleHighlight()">Highlight</button>
      <button (click)="download()">Download</button>
    </div>
  `,
})
export class Toolbar {
  protected readonly stage = inject(EpdfStageRef);
  protected readonly search = inject(EpdfSearch);
  private readonly interaction = inject(EpdfInteraction);
  private readonly documents = inject(EpdfDocuments);

  protected readonly percent = computed(() => Math.round(this.stage.zoomLevel() * 100));
  protected readonly highlighting = computed(() => this.interaction.activeToolId() === 'highlight');

  protected toggleHighlight() {
    this.interaction.activateTool(this.highlighting() ? 'pointer' : 'highlight');
  }

  protected async download() {
    saveFile(await this.documents.download(), 'report.pdf');
  }
}
```

`thumbnails.ts`:

```ts
import { Component, inject } from '@angular/core';
import { EpdfRenderLayer } from '@embedpdf/angular/render';
import { EpdfPageTemplate, EpdfStage, EpdfStageRef } from '@embedpdf/angular/stage';
import { ThumbsToken } from './pdf';

@Component({
  selector: 'app-thumbnails',
  imports: [EpdfPageTemplate, EpdfRenderLayer, EpdfStage],
  template: `
    <epdf-stage [token]="token" style="height: 100%">
      <ng-template epdfPage let-page>
        <button
          [attr.aria-label]="'Page ' + (page.pageIndex() + 1)"
          [attr.aria-current]="page.pageIndex() === main.currentPageIndex()"
          (click)="main.goToPage(page.pageIndex())"
          style="position: absolute; inset: 0; padding: 0; border: 0"
        >
          <epdf-render-layer [thumbnail]="true" />
        </button>
      </ng-template>
    </epdf-stage>
  `,
})
export class Thumbnails {
  protected readonly token = ThumbsToken;
  protected readonly main = inject(EpdfStageRef); // outside <epdf-stage>: the main view
}
```

- **A feature needs its `withX()` and, if it draws on the page, its layer** in `imports` and in the
  page template. Forgetting the layer gives no error, only nothing on screen. Selection and annotation
  also need `withInteraction()`.
- **Every feature has a service**: `inject(EpdfSearch)`, `inject(EpdfAnnotation)`, with its methods, its
  state as signals and its events as observables (`…$`). The Stage's is `EpdfStageRef`, or
  `#stage="epdfStage"` in a template.
- **The viewer belongs to the component that provides it** and everything in its template. A toolbar
  next to that component can't reach it: move `provideEmbedPdf()` up, or into the route's `providers`.
- **Setup mistakes throw `EPDF-1xx`**, with the fix: `EPDF-101` no `provideEmbedPdf()` above, `EPDF-102`
  its `withX()` is missing, `EPDF-103` a layer outside `<ng-template epdfPage>`, `EPDF-105` an engine
  call on the server. All of them: [errors.md](https://www.embedpdf.com/docs/headless/angular/errors.md).
- **The engine and the features are read once.** Create the providing component again to change them.
- **Author of new annotations**: `provideEmbedPdf({ engine, identity: { displayName } }, …)`; without it, it's empty.
- **Menu on selected text**: `epdf-selection-menu` from `/selection`, with
  `annotation.createFromSelection('highlight')`. See "Add a selection menu" in [text/selection.md](https://www.embedpdf.com/docs/headless/angular/text/selection.md).
- **Menu on a selected highlight**: `epdf-annotation-menu` from `/annotation`. See "Add a menu" in [annotations/selecting.md](https://www.embedpdf.com/docs/headless/angular/annotations/selecting.md).
- **Pen color**: `annotation.tools.updateDefaults('highlight', { color })`.
- **Locked or broken PDFs, files the user picks**: "Loading, errors and passwords" in
  [documents/opening.md](https://www.embedpdf.com/docs/headless/angular/documents/opening.md).
