import { RefObject, useEffect, useRef, useState } from 'react';

const CLOSE_MS = 150;

/**
 * Keeps a dialog mounted while its close transition runs.
 * `phase` drives the `.is-open` / `.is-closing` classes from the transitions.dev modal recipe.
 */
export function usePresence(open: boolean, closeMs = CLOSE_MS) {
  const [mounted, setMounted] = useState(open);
  const [phase, setPhase] = useState<'open' | 'closing' | 'idle'>(open ? 'idle' : 'closing');

  useEffect(() => {
    if (open) {
      setMounted(true);
      const frame = requestAnimationFrame(() => setPhase('open'));
      return () => cancelAnimationFrame(frame);
    }
    setPhase('closing');
    const timer = window.setTimeout(() => setMounted(false), closeMs);
    return () => window.clearTimeout(timer);
  }, [open, closeMs]);

  const stateClass = phase === 'open' ? 'is-open' : phase === 'closing' ? 'is-closing' : '';
  return { mounted: mounted || open, stateClass };
}

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/** Focus the first field, trap Tab inside the dialog, close on Escape and restore focus afterwards. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, active: boolean, onEscape: () => void) {
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!active) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusFirst = () => {
      const preferred = ref.current?.querySelector<HTMLElement>('[data-autofocus]:not([disabled])');
      (preferred || ref.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    };
    focusFirst();
    // Fields may enable on the next render; retry once if focus is still outside.
    const frame = requestAnimationFrame(() => {
      if (!ref.current?.contains(document.activeElement) || document.activeElement?.getAttribute('aria-label') === 'ปิด') focusFirst();
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        onEscapeRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const all = Array.from(ref.current?.querySelectorAll<HTMLElement>(FOCUSABLE) || []);
      const visible = all.filter((el) => el.offsetParent !== null || el === document.activeElement);
      const focusable = visible.length ? visible : all;
      if (!focusable.length) return;
      const firstEl = focusable[0];
      const lastEl = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault();
        lastEl.focus();
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [active, ref]);
}
