import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { expectNoA11yViolations } from '../_internal/axe';
import { TableScroll } from './TableScroll';

// jsdom has no layout: the widths and the position are what the test says.
const size = { scrollWidth: 0, clientWidth: 0, scrollLeft: 0 };
let resize: () => void = () => undefined;

beforeEach(() => {
  Object.assign(size, { scrollWidth: 300, clientWidth: 300, scrollLeft: 0 });
  for (const key of ['scrollWidth', 'clientWidth', 'scrollLeft'] as const) vi.spyOn(Element.prototype, key, 'get').mockImplementation(() => size[key]);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const ui = (
  <TableScroll label="Table, scrolls sideways">
    <table>
      <tbody>
        <tr><td>Cell</td></tr>
      </tbody>
    </table>
  </TableScroll>
);
const view = (container: HTMLElement) => container.querySelector<HTMLElement>('.ds-table-scroll__view')!;

describe('TableScroll', () => {
  it('a table that fits has no stop, role, name or fade, also with a pixel of rounding', () => {
    size.scrollWidth = 301;
    const { container } = render(ui);
    for (const name of ['tabindex', 'role', 'aria-label', 'data-fade-start', 'data-fade-end']) expect(view(container)).not.toHaveAttribute(name);
    expect(screen.queryByRole('region')).toBeNull();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('a table that scrolls is a named region and a Tab stop, and stops being one when it fits again', () => {
    size.scrollWidth = 900;
    const { container } = render(ui);
    const region = screen.getByRole('region', { name: 'Table, scrolls sideways' });
    expect(region).toBe(view(container));
    expect(region).toHaveAttribute('tabindex', '0');
    region.focus();
    size.scrollWidth = 300;
    act(() => resize());
    expect(region).not.toHaveAttribute('tabindex');
    expect(region).not.toHaveAttribute('role');
    expect(region).not.toHaveAttribute('aria-label');
  });

  it('fades only the side that hides something: at the start, in the middle and at the end', () => {
    size.scrollWidth = 900;
    const { container } = render(ui);
    const at = (left: number) => {
      size.scrollLeft = left;
      fireEvent.scroll(view(container));
      return [view(container).hasAttribute('data-fade-start'), view(container).hasAttribute('data-fade-end')];
    };
    expect(at(0)).toEqual([false, true]);
    expect(at(300)).toEqual([true, true]);
    expect(at(599.5)).toEqual([true, false]);
  });

  it('keeps the focus through a new render, and gives the ref and attributes to the outer box', () => {
    size.scrollWidth = 900;
    const ref = createRef<HTMLDivElement>();
    const element = (name: string) => (
      <TableScroll label="Table" ref={ref} className="extra" data-testid={name}>
        <table />
      </TableScroll>
    );
    const { container, rerender } = render(element('a'));
    expect(ref.current).toBe(container.firstElementChild);
    expect(ref.current).toHaveClass('ds-table-scroll', 'extra');
    view(container).focus();
    rerender(element('b'));
    expect(screen.getByTestId('b')).toBe(ref.current);
    expect(document.activeElement).toBe(view(container));
  });

  it('works with no ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    size.scrollWidth = 900;
    const { container, unmount } = render(ui);
    expect(view(container)).toHaveAttribute('tabindex', '0');
    unmount();
  });

  it('has no detectable accessibility violations when it scrolls', async () => {
    size.scrollWidth = 900;
    const { container } = render(ui);
    await expectNoA11yViolations(container);
  });
});

describe('TableScroll (CSS contract)', () => {
  const css = readFileSync(join(__dirname, 'TableScroll.css'), 'utf8');
  it('scrolls sideways only, masks the table and not the scrollbar, and draws the ring outside the mask', () => {
    expect(css).toContain('.ds-table-scroll__view { overflow: auto hidden; }');
    expect(css).toContain('mask-size: 100% calc(100% - var(--_scrollbar)), 100% var(--_scrollbar);');
    expect(css).toContain('var(--space-40)');
    expect(css).toContain('.ds-table-scroll__view::-webkit-scrollbar { width: var(--size-scrollbar-width); height: var(--size-scrollbar-width);');
    expect(css).toContain('.ds-table-scroll:has(> .ds-table-scroll__view:focus-visible)::after');
    expect(css).toContain('.ds-table-scroll__view:focus-visible { outline: none; }');
    expect(css).not.toMatch(/\d+px/);
  });
});
