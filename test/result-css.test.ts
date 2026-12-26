import { readSrc, rule } from './css-helpers';

/** Stylesheet contracts for results beside the chat: jsdom does not paint, so these prove what is declared. */
describe('result card, preview and picture ring (stylesheet contract)', () => {
  const card = readSrc('components/ResultCard/ResultCard.css');
  const preview = readSrc('components/ResultPreview/ResultPreview.css');

  it('the card is as wide as its token, and the title covers it', () => {
    expect(rule(card, '.ds-result-card')).toContain('max-width: var(--size-result-card)');
    expect(rule(card, '.ds-result-card__open::after')).toContain('inset: 0');
    expect(rule(card, '.ds-result-card__more')).toContain('position: relative');
  });

  it('the hidden view keeps its layout, so its scroll position stays', () => {
    expect(preview).toMatch(/\.ds-result-preview__result\.ds-tab-panel\[hidden\] \{\s*visibility: hidden;\s*content-visibility: hidden;/);
    expect(rule(preview, '.ds-result-preview__body')).toContain('overflow: auto');
  });

  it('a skeleton waits for the spinner delay, and a full body leaves the resize handle free', () => {
    expect(rule(preview, '.ds-result-preview__loading')).toContain('var(--motion-delay-spinner)');
    expect(rule(preview, '.ds-result-preview__body--fill')).toContain('margin-inline-start: var(--space-12)');
  });

  it('a full body always keeps the room for the ring, so focus does not change its size', () => {
    expect(preview).toMatch(/__body--fill \{[^}]*padding: var\(--focus-width\);\s*background: var\(--color-bg-page\);/);
    expect(preview).not.toContain('margin-block: var(--focus-width)');
    expect(preview).toMatch(/__body--fill\.is-ringed \{[^}]*outline-offset: var\(--focus-offset-inset\)/);
  });

  it('the ring of the open picture is 2 px, 2 px outside the stage', () => {
    const css = readSrc('components/Picture/Picture.css');
    expect(css).toContain('outline: var(--border-width-ring) solid var(--color-border-selected)');
    expect(css).toContain('outline-offset: var(--space-2)');
  });
});

describe('result full view and wide tables (stylesheet contract)', () => {
  const view = readSrc('components/ResultFullView/ResultFullView.css');
  const markdown = readSrc('components/MarkdownBody/MarkdownBody.css');

  it('covers the window at the view level, and only the header moves the window', () => {
    expect(rule(view, '.ds-result-full-view')).toContain('z-index: var(--z-view)');
    expect(rule(view, '.ds-result-full-view')).toContain('background: var(--color-bg-page)');
    expect(rule(view, '.ds-result-full-view__head')).toContain('-webkit-app-region: drag');
    expect(view).toMatch(/__head \[role="button"\] \{ -webkit-app-region: no-drag;/);
  });

  it('the page line is one line of a fixed height, with the new version after the sentence', () => {
    expect(rule(view, '.ds-result-full-view__page-line')).toContain('height: var(--size-tabstrip)');
    expect(rule(view, '.ds-result-full-view__page-line')).toContain('white-space: nowrap');
    expect(view).toContain('.ds-result-full-view__page-line { justify-content: flex-start; column-gap: var(--space-24); }');
    expect(view).toContain('margin-inline-start: 0; }');
  });

  it('keeps the room for the ring around a page at all times, and rings only by class', () => {
    expect(rule(view, '.ds-result-full-view__page')).toContain('padding: var(--focus-width)');
    expect(rule(view, '.ds-result-full-view__page')).toContain('background: var(--color-bg-page)');
    expect(view).toMatch(/__page:focus-visible \{ outline: none; \}/);
    expect(view).not.toContain('margin: var(--focus-width)');
    expect(view).toMatch(/__page\.is-ringed \{\s*outline: var\(--focus-width\) solid var\(--color-focus-ring\);\s*outline-offset: var\(--focus-offset-inset\);/);
  });

  it('a wide document is measured against the scrolling body, only when asked', () => {
    expect(rule(view, '.ds-result-full-view__scroll')).toContain('container-type: inline-size');
    expect(rule(view, '.ds-result-full-view__scroll')).toContain('scrollbar-gutter: stable');
    expect(rule(markdown, '.ds-markdown--wide-tables[data-wide]')).toContain('100cqi - var(--space-40) - var(--space-40)');
    expect(rule(markdown, '.ds-markdown--wide-tables[data-wide]')).toContain('var(--size-measure-wide)');
    expect(markdown).toContain('.ds-markdown table { display: block; max-width: 100%;');
  });

  it('fades only, one frame with reduced motion', () => {
    expect(rule(view, '.ds-result-full-view')).toContain('ds-fade-in var(--motion-duration-base) var(--motion-easing-appear)');
    expect(view).toMatch(/prefers-reduced-motion[\s\S]*animation-duration: var\(--motion-duration-frame\)/);
  });
});
