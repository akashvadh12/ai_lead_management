'use client';

/** Browser text measurer: lays text out with the real font and the renderer's CSS. */

import type { MeasurableText, TextMeasurer } from './measure.ts';
import { textBlocksHtml, textBoxAttrs, textBoxCss, textStyleCss } from './text.ts';
import { PX } from './units.ts';

/**
 * Measures inside [doc] (usually an off-screen iframe that already has the font CSS and has
 * finished loading fonts). Call `dispose` when done.
 */
export function createDomMeasurer(doc: Document, fontFamily: string): TextMeasurer & { dispose: () => void } {
  const style = doc.createElement('style');
  style.textContent = `${textBoxCss()}\n.measure-root{position:absolute;left:-10000px;top:0;visibility:hidden}`;
  doc.head.appendChild(style);
  const root = doc.createElement('div');
  root.className = 'measure-root';
  doc.body.appendChild(root);
  const cache = new Map<string, number>();
  return {
    height(el: MeasurableText, widthMm: number) {
      const html = `<div ${textBoxAttrs(el)} style="width:${widthMm}mm;${textStyleCss(el.style, fontFamily)}">${textBlocksHtml(el.blocks)}</div>`;
      const hit = cache.get(html);
      if (hit !== undefined) return hit;
      root.innerHTML = html;
      const h = (root.firstElementChild as HTMLElement).getBoundingClientRect().height * PX;
      cache.set(html, h);
      return h;
    },
    dispose() {
      root.remove();
      style.remove();
    },
  };
}
