import type { AnnotationBundle, PageRef } from '@embedpdf/engine';

type Page = { index: number; ref: PageRef; size: { width: number; height: number } };

// v2 stored numbers where v3 has names.
const KINDS: Record<number, string> = {
  1: 'text', 3: 'free-text', 4: 'line', 5: 'square', 6: 'circle', 7: 'polygon', 8: 'polyline',
  9: 'highlight', 10: 'underline', 11: 'squiggly', 12: 'strikeout', 15: 'ink',
};
const LINE_ENDINGS = ['none', 'square', 'circle', 'diamond', 'open-arrow', 'closed-arrow', 'butt',
  'r-open-arrow', 'r-closed-arrow', 'slash'];
const FONTS = ['courier', 'courier-bold', 'courier-bold-oblique', 'courier-oblique', 'helvetica',
  'helvetica-bold', 'helvetica-bold-oblique', 'helvetica-oblique', 'times-roman', 'times-bold',
  'times-bold-italic', 'times-italic'];

const boxOf = ({ origin, size }: any) => ({ x: origin.x, y: origin.y, width: size.width, height: size.height });
const quadOf = (rect: any) => {
  const { x, y, width, height } = boxOf(rect);
  return {
    upperLeft: { x, y },
    upperRight: { x: x + width, y },
    lowerLeft: { x, y: y + height },
    lowerRight: { x: x + width, y: y + height },
  };
};

/**
 * Turns what v2's exportAnnotations() gave, as stored JSON, into a bundle for v3's import().
 * `pages` are the pages of the open document. Look at `skipped`: stamps, images and links are there.
 */
export function bundleFromV2(items: { annotation: any }[], pages: readonly Page[]) {
  const skipped = items.filter(({ annotation: a }) => !KINDS[a.type] || !pages[a.pageIndex]);
  const kept = items.filter((item) => !skipped.includes(item)).map((item) => item.annotation);
  // Numbers of our own, only to connect replies: the import gives every note its real ref.
  const refs = new Map(kept.map((a, i) => [a.id, { kind: 'objectNumber', page: pages[a.pageIndex].ref, objectNumber: 1_000_000 + i }]));

  const data = kept.map((a) => {
    const subtype = KINDS[a.type];
    const drawn = {
      color: a.strokeColor,
      interiorColor: a.color === 'transparent' ? null : a.color,
      strokeWidth: a.strokeWidth,
      borderStyle: a.strokeStyle === 2 ? 'dashed' : 'solid',
      dashArray: a.strokeStyle === 2 ? (a.strokeDashArray ?? [3]) : null,
    };
    const placed = { box: boxOf(a.unrotatedRect ?? a.rect), rotation: a.rotation || null };
    const ends = a.lineEndings && {
      start: LINE_ENDINGS[a.lineEndings.start] ?? 'none',
      end: LINE_ENDINGS[a.lineEndings.end] ?? 'none',
    };
    const shapes: Record<string, () => object> = {
      'text': () => ({ color: a.strokeColor ?? a.color, icon: 'comment' }),
      'free-text': () => ({
        ...placed,
        color: a.strokeColor ?? '#000000',
        interiorColor: a.color && a.color !== 'transparent' ? a.color : null,
        strokeWidth: a.strokeWidth ?? 0,
        fontFamily: FONTS[a.fontFamily] ?? 'helvetica',
        fontSize: a.fontSize,
        fontColor: a.fontColor,
        textAlign: ['left', 'center', 'right'][a.textAlign] ?? 'left',
        verticalAlign: ['top', 'middle', 'bottom'][a.verticalAlign] ?? 'top',
        ...(a.calloutLine && { calloutLine: a.calloutLine, lineEnding: LINE_ENDINGS[a.lineEnding] ?? 'none' }),
      }),
      'line': () => ({ ...drawn, linePoints: a.linePoints, lineEndings: ends }),
      'polyline': () => ({ ...drawn, vertices: a.vertices, lineEndings: ends }),
      'polygon': () => ({ ...drawn, vertices: a.vertices }),
      'square': () => ({ ...drawn, ...placed }),
      'circle': () => ({ ...drawn, ...placed }),
      'ink': () => ({ color: a.strokeColor ?? a.color, strokeWidth: a.strokeWidth, inkList: a.inkList.map((line: any) => line.points) }),
    };
    const markup = () => ({ color: a.strokeColor ?? a.color, quadPoints: a.segmentRects.map(quadOf) });
    const to = refs.get(a.inReplyToId);
    const all = {
      subtype,
      ref: refs.get(a.id),
      page: pages[a.pageIndex].ref,
      nm: a.id, // the same note is never imported twice
      rect: boxOf(a.rect),
      author: a.author ?? null,
      createdAt: a.created ?? null,
      modifiedAt: a.modified ?? a.created ?? null,
      contents: a.contents ?? null,
      subject: a.subject ?? null,
      opacity: a.opacity ?? 1,
      reply: to ? { to, type: a.replyType === 2 ? 'group' : 'reply' } : null,
      print: true,
      ...Object.fromEntries((a.flags ?? []).map((flag: string) => [flag, true])),
      ...(shapes[subtype] ?? markup)(),
    };
    // A key without a value is left to v3's default.
    return Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));
  });

  const bundle = {
    format: 'embedpdf/annotations',
    version: 1,
    pages: pages.map((page) => ({ page: page.ref, position: page.index, size: page.size })),
    items: data.map((item) => ({ data: item, resources: {} })),
    resources: {},
  } as unknown as AnnotationBundle;
  return { bundle, skipped };
}
