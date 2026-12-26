import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useTabFocusRing } from './tab-focus';

function Box({ shown = true }: { shown?: boolean }) {
  const { ref, ringed } = useTabFocusRing<HTMLDivElement>();
  return (
    <>
      <button type="button">before</button>
      {shown ? <div ref={ref} tabIndex={0} data-testid="box" className={ringed ? 'is-ringed' : ''} /> : null}
      <button type="button">after</button>
    </>
  );
}
const box = () => screen.getByTestId('box');
const before = () => screen.getByRole('button', { name: 'before' });

describe('useTabFocusRing', () => {
  it('rings after Tab and after Shift+Tab, and not once focus has left', async () => {
    const user = userEvent.setup();
    render(<Box />);
    await user.tab();
    await user.tab();
    expect(box()).toHaveClass('is-ringed');
    await user.tab();
    expect(box()).not.toHaveClass('is-ringed');
    await user.tab({ shift: true });
    expect(box()).toHaveClass('is-ringed');
  });

  it('does not ring for a click, for focus placed by code, or for keys pressed after', async () => {
    const user = userEvent.setup();
    render(<Box />);
    await user.click(box());
    expect(box()).not.toHaveClass('is-ringed');
    act(() => before().focus());
    await user.keyboard('{Enter}');
    act(() => box().focus());
    await user.keyboard(' {ArrowDown}');
    expect(box()).not.toHaveClass('is-ringed');
  });

  it.each([{ ctrlKey: true }, { metaKey: true }, { altKey: true }])('ignores Tab with %o', (modifier) => {
    render(<Box />);
    fireEvent.keyDown(before(), { key: 'Tab', ...modifier });
    act(() => box().focus());
    expect(box()).not.toHaveClass('is-ringed');
  });

  it('forgets a Tab that moved nothing', () => {
    vi.useFakeTimers();
    render(<Box />);
    fireEvent.keyDown(before(), { key: 'Tab' });
    act(() => void vi.advanceTimersByTime(1));
    act(() => box().focus());
    expect(box()).not.toHaveClass('is-ringed');
    vi.useRealTimers();
  });

  it('keeps its state while the window is away, with a ring or without', async () => {
    const user = userEvent.setup();
    render(<Box />);
    const leaveWindow = () => {
      // The element stays the active one.
      fireEvent.blur(box());
      fireEvent.keyDown(document.body, { key: 'Tab' });
      fireEvent.focus(box());
    };
    act(() => box().focus());
    leaveWindow();
    expect(box()).not.toHaveClass('is-ringed');
    act(() => before().focus());
    await user.tab();
    expect(box()).toHaveClass('is-ringed');
    fireEvent.blur(box());
    fireEvent.focus(box());
    expect(box()).toHaveClass('is-ringed');
  });

  it('starts again when the element is replaced', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Box />);
    await user.tab();
    await user.tab();
    rerender(<Box shown={false} />);
    rerender(<Box />);
    expect(box()).not.toHaveClass('is-ringed');
  });
});
