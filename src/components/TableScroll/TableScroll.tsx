import { forwardRef, useLayoutEffect, useRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { cx } from '../_internal/refs';

export interface TableScrollProps extends HTMLAttributes<HTMLDivElement> {
  /** The accessible name of the box while it scrolls, for example "Table, scrolls sideways". */
  label: string;
  /** The `<table>`, and nothing else. */
  children: ReactNode;
}

/**
 * The box around a table that may not fit. The table stays a real table; while it is wider than the box, the box scrolls
 * sideways, is a Tab stop with the name `label`, and fades out on each side that hides something. A table that fits gets
 * none of these. `ref` and the other attributes go to the outer box.
 */
export const TableScroll = forwardRef<HTMLDivElement, TableScrollProps>(function TableScroll({ label, children, className, ...rest }, ref) {
  const view = useRef<HTMLDivElement>(null);
  // On every commit, since the table may be another one. It writes on the element, so no frame waits for React state. The
  // cleanup leaves the attributes: taking the tab stop off a focused box would drop the focus.
  useLayoutEffect(() => {
    const box = view.current;
    if (!box) return undefined;
    const set = (name: string, value: string | null) => {
      if (value === null) box.removeAttribute(name);
      else if (box.getAttribute(name) !== value) box.setAttribute(name, value);
    };
    const measure = () => {
      // One pixel of tolerance: widths and positions are rounded.
      const hidden = box.scrollWidth - box.clientWidth;
      const scrolls = hidden > 1;
      set('tabindex', scrolls ? '0' : null);
      set('role', scrolls ? 'region' : null);
      set('aria-label', scrolls ? label : null);
      set('data-fade-start', scrolls && box.scrollLeft > 1 ? '' : null);
      set('data-fade-end', scrolls && box.scrollLeft < hidden - 1 ? '' : null);
      // The height of the scrollbar, which the fade leaves out.
      box.style.setProperty('--_scrollbar', `${box.offsetHeight - box.clientHeight}px`);
    };
    measure();
    box.addEventListener('scroll', measure, { passive: true });
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    sizes?.observe(box);
    if (box.firstElementChild) sizes?.observe(box.firstElementChild);
    return () => {
      box.removeEventListener('scroll', measure);
      sizes?.disconnect();
    };
  });
  return (
    <div {...rest} ref={ref} className={cx('ds-table-scroll', className)}>
      <div ref={view} className="ds-table-scroll__view">{children}</div>
    </div>
  );
});
