import { useLayoutEffect, useRef, useState } from 'react';

/**
 * Whether an element got focus by Tab or Shift+Tab, for a ring that `:focus-visible` would also draw when the app places
 * the focus, or when a key is pressed after. Give `ref` to the element and draw the ring while `ringed`.
 */
export function useTabFocusRing<T extends HTMLElement>(): { ref: (node: T | null) => void; ringed: boolean } {
  const [node, setNode] = useState<T | null>(null);
  const [ringed, setRinged] = useState(false);
  const byTab = useRef(false);

  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const drop = () => {
      byTab.current = false;
      clearTimeout(timer);
    };
    const note = (event: KeyboardEvent) => {
      drop();
      if (event.key !== 'Tab' || event.ctrlKey || event.metaKey || event.altKey) return;
      byTab.current = true;
      // The focus this press moves comes at once: a later one is not from it.
      timer = setTimeout(drop, 0);
    };
    // On the window, to run before every listener on the document and below: a focus trap moves focus in its own.
    window.addEventListener('keydown', note, true);
    window.addEventListener('pointerdown', drop, true);
    return () => {
      drop();
      window.removeEventListener('keydown', note, true);
      window.removeEventListener('pointerdown', drop, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (!node) return undefined;
    // The window lost the focus, not the element: its return is not a new arrival.
    let away = false;
    const focus = () => {
      if (!away) setRinged(byTab.current);
      away = false;
    };
    const blur = () => {
      away = document.activeElement === node;
      if (!away) setRinged(false);
    };
    node.addEventListener('focus', focus);
    node.addEventListener('blur', blur);
    return () => {
      node.removeEventListener('focus', focus);
      node.removeEventListener('blur', blur);
      setRinged(false);
    };
  }, [node]);

  return { ref: setNode, ringed };
}
