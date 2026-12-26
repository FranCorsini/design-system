import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRef, useRef, useState } from 'react';
import { MarkdownBody } from '../MarkdownBody/MarkdownBody';
import { Tooltip } from '../Tooltip/Tooltip';
import { expectNoA11yViolations } from '../_internal/axe';
import { durationMs } from '../_internal/motion';
import { ResultFullView } from './ResultFullView';
import type { ResultFullViewProps } from './ResultFullView';

const doc = (over: Partial<Extract<ResultFullViewProps, { kind: 'document' }>> = {}) => (
  <ResultFullView kind="document" open onExit={() => undefined} exitLabel="Exit full screen" exitShortcut="Esc" onClose={() => undefined} title="Launch plan" meta="Document, by Sam" closeLabel="Close the result" {...over}>
    {over.children ?? <p>the text</p>}
  </ResultFullView>
);
const page = (over: Partial<Extract<ResultFullViewProps, { kind: 'page' }>> = {}) => (
  <ResultFullView kind="page" isolated="Isolated page" open onExit={() => undefined} exitLabel="Exit full screen" onClose={() => undefined} title="Price page" closeLabel="Close the result" {...over}>
    <p>the page</p>
  </ResultFullView>
);
const exitButton = () => screen.getByRole('button', { name: 'Exit full screen' });
const closeButton = () => screen.getByRole('button', { name: 'Close the result' });
const esc = (node: Element, init: KeyboardEventInit = {}) => fireEvent.keyDown(node, { key: 'Escape', ...init });

describe('ResultFullView', () => {
  it('is a modal dialog named by the title, portalled, with the rest inert', () => {
    const { container, unmount } = render(<div>{doc()}</div>);
    const dialog = screen.getByRole('dialog', { name: 'Launch plan' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog.parentElement).toBe(document.body);
    expect(container).toHaveAttribute('inert');
    unmount();
    expect(container).not.toHaveAttribute('inert');
  });

  it('a document focuses its scrolling body, handed to the app', () => {
    const bodyRef = createRef<HTMLDivElement>();
    render(doc({ bodyRef }));
    expect(bodyRef.current).toHaveFocus();
    expect(bodyRef.current).toContainElement(screen.getByText('the text'));
  });

  it('a page focuses the exit button, never the X, and hands out the element of the page', () => {
    const bodyRef = createRef<HTMLDivElement>();
    render(page({ bodyRef }));
    expect(exitButton()).toHaveFocus();
    expect(bodyRef.current).toHaveClass('ds-result-full-view__page');
    expect(bodyRef.current).toHaveAttribute('tabindex', '0');
    expect(screen.getByText('Isolated page')).toBeInTheDocument();
  });

  it('keeps Tab inside: header, content, header again', async () => {
    const user = userEvent.setup();
    const bodyRef = createRef<HTMLDivElement>();
    render(
      <>
        <button type="button">behind</button>
        {page({ bodyRef, actions: <button type="button">Show in folder</button>, newVersion: 'There is a new version', updateLabel: 'Update' })}
      </>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Show in folder' })).toHaveFocus();
    await user.tab();
    expect(closeButton()).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Update' })).toHaveFocus();
    await user.tab();
    expect(bodyRef.current).toHaveFocus();
    await user.tab();
    expect(exitButton()).toHaveFocus();
    await user.tab({ shift: true });
    expect(bodyRef.current).toHaveFocus();
  });

  it('gives focus back to what opened it, or where the app asks', async () => {
    const user = userEvent.setup();
    function Host({ back }: { back: boolean }) {
      const [open, setOpen] = useState(false);
      const composer = useRef<HTMLInputElement>(null);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Enlarge
          </button>
          <input ref={composer} aria-label="composer" />
          {doc({ open, onExit: () => setOpen(false), returnFocus: back ? composer : undefined })}
        </>
      );
    }
    const { rerender } = render(<Host back={false} />);
    await user.click(screen.getByRole('button', { name: 'Enlarge' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Enlarge' })).toHaveFocus();
    rerender(<Host back />);
    await user.click(screen.getByRole('button', { name: 'Enlarge' }));
    await user.keyboard('{Escape}');
    expect(screen.getByRole('textbox', { name: 'composer' })).toHaveFocus();
  });

  it('Escape leaves once and reaches nothing behind; composing and handled ones are left alone', () => {
    const onExit = vi.fn();
    const outer = vi.fn();
    render(
      <div onKeyDown={outer}>
        {doc({ onExit, children: <input aria-label="field" onKeyDown={(e) => e.currentTarget.value === 'taken' && e.preventDefault()} /> })}
      </div>,
    );
    const field = screen.getByRole('textbox');
    esc(field, { isComposing: true });
    fireEvent.change(field, { target: { value: 'taken' } });
    esc(field);
    expect(onExit).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: '' } });
    outer.mockClear();
    esc(field);
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    esc(field, { repeat: true });
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('one Escape leaves also while a header tooltip is open', () => {
    const onExit = vi.fn();
    render(
      doc({
        onExit,
        actions: (
          <Tooltip content="Show in folder" forceOpen>
            <button type="button">Show</button>
          </Tooltip>
        ),
      }),
    );
    esc(screen.getByRole('button', { name: 'Show' }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('a new version has Update, after which focus is on the exit button', async () => {
    const onUpdate = vi.fn();
    const user = userEvent.setup();
    render(page({ newVersion: 'There is a new version', updateLabel: 'Update', onUpdate }));
    expect(screen.getByRole('status')).toHaveTextContent('There is a new version');
    await user.click(screen.getByRole('button', { name: 'Update' }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(exitButton()).toHaveFocus();
  });

  it('a stopped page: the message and its button replace the content, and take the focus the page had', () => {
    const bodyRef = createRef<HTMLDivElement>();
    const { rerender } = render(page({ bodyRef }));
    act(() => bodyRef.current!.focus());
    rerender(page({ bodyRef, status: 'message', message: { title: 'This page stopped responding.', actionLabel: 'Open it again' } }));
    expect(screen.queryByText('the page')).not.toBeInTheDocument();
    expect(bodyRef.current).toBeNull();
    expect(screen.getByRole('button', { name: 'Open it again' })).toHaveFocus();
    expect(screen.getByText('Isolated page')).toBeInTheDocument();
    rerender(page({ bodyRef }));
    expect(exitButton()).toHaveFocus();
  });

  it('orders exit, the actions and the X', () => {
    render(doc({ actions: <button type="button">Show in folder</button> }));
    const names = Array.from(document.querySelectorAll('.ds-result-full-view__actions button'), (b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(names).toEqual(['Exit full screen', 'Show in folder', 'Close the result']);
  });

  it('the exit button and Escape call onExit, the X calls onClose', async () => {
    const onExit = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(doc({ onExit, onClose }));
    await user.click(exitButton());
    await user.keyboard('{Escape}');
    expect(onExit).toHaveBeenCalledTimes(2);
    expect(onClose).not.toHaveBeenCalled();
    await user.click(closeButton());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onExit).toHaveBeenCalledTimes(2);
  });

  describe('ring of the content', () => {
    it.each(['click', 'Enter'])('none when opened by %s, nor after Space and the arrows', async (how) => {
      const user = userEvent.setup();
      const bodyRef = createRef<HTMLDivElement>();
      function Host() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button type="button" onClick={() => setOpen(true)}>
              Enlarge
            </button>
            {doc({ open, bodyRef })}
          </>
        );
      }
      render(<Host />);
      const enlarge = screen.getByRole('button', { name: 'Enlarge' });
      if (how === 'click') await user.click(enlarge);
      else {
        act(() => enlarge.focus());
        await user.keyboard('{Enter}');
      }
      expect(bodyRef.current).toHaveFocus();
      await user.keyboard(' {ArrowDown}{ArrowUp}');
      expect(bodyRef.current).not.toHaveClass('is-ringed');
    });

    it.each([
      ['document', doc],
      ['page', page],
    ] as const)('%s: after Tab and Shift+Tab back, and as it was after the window returns', async (_kind, view) => {
      const user = userEvent.setup();
      const bodyRef = createRef<HTMLDivElement>();
      render(view({ bodyRef }));
      act(() => closeButton().focus());
      await user.tab();
      expect(bodyRef.current).toHaveFocus();
      expect(bodyRef.current).toHaveClass('is-ringed');
      // The window goes and comes back: the element stays the active one.
      fireEvent.blur(bodyRef.current!);
      fireEvent.focus(bodyRef.current!);
      expect(bodyRef.current).toHaveClass('is-ringed');
      await user.tab();
      expect(bodyRef.current).not.toHaveClass('is-ringed');
      await user.tab({ shift: true });
      expect(bodyRef.current).toHaveClass('is-ringed');
    });

    it('none after the window returns to a box the app had focused', () => {
      const bodyRef = createRef<HTMLDivElement>();
      render(doc({ bodyRef }));
      fireEvent.blur(bodyRef.current!);
      fireEvent.keyDown(document.body, { key: 'Tab' });
      fireEvent.focus(bodyRef.current!);
      expect(bodyRef.current).not.toHaveClass('is-ringed');
    });

    it('pageFocused draws it around a page', () => {
      const bodyRef = createRef<HTMLDivElement>();
      const { rerender } = render(page({ bodyRef }));
      expect(bodyRef.current).not.toHaveClass('is-ringed');
      rerender(page({ bodyRef, pageFocused: true }));
      expect(bodyRef.current).toHaveClass('is-ringed');
    });
  });

  it('draws the banner above the page line', () => {
    render(page({ banner: <p>file gone</p> }));
    const line = screen.getByText('Isolated page');
    expect(screen.getByText('file gone').compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('the page')).toBeInTheDocument();
  });

  it('keeps the window buttons clear only when asked', () => {
    const { rerender } = render(doc());
    expect(screen.getByRole('banner', { hidden: true })).not.toHaveClass('has-window-inset');
    rerender(doc({ windowButtonsInset: true }));
    expect(screen.getByRole('banner', { hidden: true })).toHaveClass('has-window-inset');
  });

  describe('onOpened', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());
    const wait = () => act(() => void vi.advanceTimersByTime(durationMs('base') + durationMs('fast')));

    it('is called once, at the end of the fade', () => {
      const onOpened = vi.fn();
      render(page({ onOpened }));
      expect(onOpened).not.toHaveBeenCalled();
      fireEvent.animationEnd(screen.getByText('the page'));
      expect(onOpened).not.toHaveBeenCalled();
      fireEvent.animationEnd(screen.getByRole('dialog'));
      wait();
      expect(onOpened).toHaveBeenCalledTimes(1);
    });

    it('is called without any animation, and again at the next opening', () => {
      const onOpened = vi.fn();
      const { rerender } = render(page({ onOpened }));
      wait();
      expect(onOpened).toHaveBeenCalledTimes(1);
      rerender(page({ onOpened, open: false }));
      wait();
      rerender(page({ onOpened }));
      wait();
      expect(onOpened).toHaveBeenCalledTimes(2);
    });

    it('is not called after closing or unmounting before the end', () => {
      const onOpened = vi.fn();
      const { rerender } = render(page({ onOpened }));
      rerender(page({ onOpened, open: false }));
      wait();
      const second = render(page({ onOpened }));
      second.unmount();
      wait();
      expect(onOpened).not.toHaveBeenCalled();
    });
  });

  it('wideTables adds the look only when asked', () => {
    const { rerender, container } = render(<MarkdownBody>text</MarkdownBody>);
    expect(container.firstElementChild).toHaveClass('ds-markdown', { exact: true });
    rerender(<MarkdownBody wideTables>text</MarkdownBody>);
    expect(container.firstElementChild).toHaveClass('ds-markdown--wide-tables');
    expect(container.firstElementChild).not.toHaveAttribute('widetables');
  });

  it.each<[string, () => JSX.Element]>([
    ['document', () => doc({ working: true })],
    ['page', () => page({ newVersion: 'There is a new version', updateLabel: 'Update' })],
    ['message', () => page({ status: 'message', message: { title: 'This page stopped responding.', actionLabel: 'Open it again' } })],
  ])('passes axe: %s', async (_name, view) => {
    render(view());
    await expectNoA11yViolations(screen.getByRole('dialog'));
  });
});
