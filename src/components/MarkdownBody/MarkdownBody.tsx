import { forwardRef, useCallback, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, MutableRefObject, Ref } from 'react';
import { tokens } from '../../tokens';
import { cx, mergeRefs } from '../_internal/refs';
import { markAmounts } from './amounts';

const px = (token: { value: string }) => parseFloat(token.value);

/** The widest table of the body with no cell squeezed, kept as the column width once it passes the usual one. */
function widen(root: HTMLElement, widest: MutableRefObject<number>) {
  const width = root.getBoundingClientRect().width;
  let needed = 0;
  root.querySelectorAll<HTMLTableElement>('.ds-table-scroll__view > table').forEach((table) => {
    // A table in a list or a quote needs its indentation too.
    const indent = Math.max(0, width - table.closest('.ds-table-scroll')!.getBoundingClientRect().width);
    const before = { width: table.style.width, minWidth: table.style.minWidth };
    table.style.width = 'max-content';
    table.style.minWidth = '0';
    needed = Math.max(needed, table.getBoundingClientRect().width + indent);
    Object.assign(table.style, before);
  });
  // Half a pixel of rounding neither widens the column nor adds a step.
  if (needed - 0.5 <= px(tokens.size.measure) - 2 * px(tokens.space['16'])) return;
  const step = px(tokens.space['40']);
  widest.current = Math.max(widest.current, Math.ceil((needed - 0.5) / step) * step);
  // Not a class: React writes `className` over.
  root.dataset.wide = '';
  root.style.setProperty('--_wide', `${widest.current}px`);
}

export interface MarkdownBodyProps extends HTMLAttributes<HTMLDivElement> {
  /** Leaves out the body's own first `<h1>`: in the decision record dialog it is the dialog title. */
  hideFirstHeading?: boolean;
  /**
   * Draws a `<span class="ds-markdown ds-markdown--inline">` for short text inside a line (a card title or body, a tab):
   * only inline elements (strong, em, code, a) keep their look, block elements flow inline with no margins, and
   * lists, code blocks, tables, rules and images are left out. Font and colour come from the parent, so a line clamp works.
   */
  inline?: boolean;
  /**
   * The column grows to its widest table, so that text and tables keep the same two edges: up to `size.measure-wide` and
   * to its container less `space.40` on each side, centred; while mounted it never shrinks back. Only tables in a
   * `TableScroll` count, and a table that still does not fit scrolls there. The container is the nearest ancestor with
   * `container-type: inline-size` (`ResultFullView` has one). Ignored with `inline`.
   */
  wideTables?: boolean;
}

/**
 * The look of rendered Markdown: paragraphs, headings, lists, inline code, code blocks, quotes, tables, rules and
 * links, in `type.body` on the page. It takes already rendered content (elements) as children: the design system has
 * no Markdown parser, so the app renders safely (https links only, no images, raw HTML as text) and passes the result.
 * Put each table of a document in a `TableScroll`: a bare `<table>` scrolls by itself, with no fade and no name.
 * A table cell that is only an amount ("€ 18,00", "25 %", "12 kg") stays on one line.
 */
export const MarkdownBody = forwardRef<HTMLDivElement, MarkdownBodyProps>(function MarkdownBody({ hideFirstHeading = false, inline = false, wideTables = false, className, ...rest }, ref) {
  const body = useRef<HTMLDivElement>(null);
  // Tables are left out of the inline form, so only the block form looks for amounts.
  useLayoutEffect(() => (body.current && !inline ? markAmounts(body.current) : undefined), [inline]);
  // The column of `wideTables`. It is written on the element, so it is final within the commit that brings a table, and a
  // parent's layout effect can rely on it.
  const widest = useRef(0);
  const measure = useCallback(() => {
    if (body.current && wideTables && !inline) widen(body.current, widest);
  }, [inline, wideTables]);
  useLayoutEffect(measure, [measure, rest.children]);
  // Changes React does not tell, and fonts that arrive late.
  useLayoutEffect(() => {
    const root = body.current;
    if (!root || inline || !wideTables) return undefined;
    let live = true;
    const content = new MutationObserver(measure);
    content.observe(root, { childList: true, subtree: true, characterData: true });
    if (document.fonts && document.fonts.status !== 'loaded') void document.fonts.ready.then(() => live && measure());
    return () => {
      live = false;
      content.disconnect();
    };
  }, [inline, wideTables, measure]);
  if (inline) return <span {...rest} ref={ref as unknown as Ref<HTMLSpanElement>} className={cx('ds-markdown', 'ds-markdown--inline', className)} />;
  return <div {...rest} ref={mergeRefs(body, ref)} className={cx('ds-markdown', hideFirstHeading && 'ds-markdown--no-h1', wideTables && 'ds-markdown--wide-tables', className)} />;
});
