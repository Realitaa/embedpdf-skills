# The engine in the browser

Tested on 3.10.0 with Vite. webpack 5, Rollup, Parcel and Next.js need no configuration either: the
worker and the WebAssembly are part of the package. Nothing is fetched from a CDN.

If you find yourself drawing pages, selection and a toolbar with this, stop: the headless packages
(`@embedpdf/react`, `vue`, `svelte`, `angular`) and the ready-made viewer already do that on the same
engine.

`preview.ts`:

```ts
import { EngineError, EngineErrorCode, localEngine } from '@embedpdf/engine';

// At module level is safe, on a server too: nothing starts until the first open().
const engine = localEngine();

export async function openPreview(file: Blob) {
  const doc = await engine.open({ kind: 'bytes', bytes: await file.arrayBuffer() });
  const { pages } = await doc.pages.list();
  let free = () => {};

  return {
    pageCount: pages.length,

    /** Draws a page into an <img>, sharp on any screen. */
    async show(index: number, img: HTMLImageElement, cssWidth: number, signal?: AbortSignal) {
      const { ref, rotation } = pages[index];
      const rendering = doc.page(ref).render.image({
        viewport: { kind: 'width', width: Math.round(cssWidth * devicePixelRatio) },
        rotation,
      });
      try {
        const image = await (signal ? rendering.abortWith(signal) : rendering);
        const { url, revoke } = await image.objectUrl();
        free(); // the picture shown before
        free = revoke;
        img.src = url;
        img.style.width = `${cssWidth}px`;
      } catch (error) {
        if (!EngineError.is(error, EngineErrorCode.Aborted)) throw error;
      }
    },

    /** Matches with the words around them, batch by batch. Stop the loop to stop the search. */
    async *search(text: string) {
      let cursor: string | undefined;
      do {
        const { matches, nextCursor } = await doc.search.query({ text, snippets: true, cursor });
        yield matches;
        cursor = nextCursor ?? undefined;
      } while (cursor);
    },

    async close() {
      free();
      await doc.close();
    },
  };
}
```

- **Free what you show**: every `objectUrl()` needs its `revoke()`, every document its `close()`.
- **Every call can be cancelled**, but only on the promise the call returned: `rendering.abort()` or
  `abortWith(signal)`, not after a `.then()`.
- **Next.js App Router**: the component that opens documents needs `'use client'`.
- **A strict Content Security Policy** or an old bundler may refuse the worker. Host the files yourself:
  [self-hosting](https://www.embedpdf.com/docs/viewer/react/self-hosting.md).
