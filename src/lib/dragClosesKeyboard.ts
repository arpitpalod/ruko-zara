import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Website on phones. Opened from the deck's opinions button, the arzi page starts with the keyboard up,
 * and on an iPhone the page then wouldn't scroll at all (1-2 Dec, Arpit), while the same page scrolls
 * fine when opened by tapping the card (no keyboard). Two tries at resizing the app around the keyboard
 * didn't help. So, like Instagram's comments: dragging the page up or down closes the keyboard, and the
 * page then scrolls as usual. A drag that starts on the box you're typing in doesn't count.
 *
 * iPhone can also leave the page shifted up after the keyboard closes; that shift is undone.
 */
const DEV = process.env.EXPO_PUBLIC_APP_ENV === 'dev';

const typingIn = () => {
  const el = document.activeElement as HTMLElement | null;
  return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable) ? el : null;
};

export function useDragClosesKeyboard() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    let start: { x: number; y: number } | null = null;
    const down = (e: TouchEvent) => {
      const el = typingIn();
      const t = e.touches[0];
      start = el && t && e.touches.length === 1 && !el.contains(e.target as Node) ? { x: t.clientX, y: t.clientY } : null;
    };
    const move = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!start || !t) return;
      const dy = Math.abs(t.clientY - start.y);
      if (dy > 10 && dy > Math.abs(t.clientX - start.x)) {
        start = null;
        typingIn()?.blur();
      }
    };
    let later: ReturnType<typeof setTimeout> | undefined;
    const out = () => {
      clearTimeout(later);
      later = setTimeout(() => {
        if (!typingIn() && window.scrollY) window.scrollTo(0, 0);
        show();
      }, 80);
    };
    // Dev site only, for checking on a real iPhone: the sizes the browser reports while typing.
    const vv = window.visualViewport;
    const note = DEV ? document.createElement('div') : null;
    if (note) {
      note.setAttribute('aria-hidden', 'true');
      Object.assign(note.style, { position: 'fixed', left: '0', top: '0', zIndex: '99999', pointerEvents: 'none', font: '10px ui-monospace, monospace', color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '1px 4px', display: 'none' });
      document.body.appendChild(note);
    }
    const show = () => {
      if (!note) return;
      const on = !!typingIn();
      note.style.display = on ? 'block' : 'none';
      note.style.top = `${Math.round(vv?.offsetTop ?? 0)}px`;
      note.textContent = `kb ih ${window.innerHeight} · ch ${document.documentElement.clientHeight} · vv ${Math.round(vv?.height ?? 0)}@${Math.round(vv?.offsetTop ?? 0)} · sy ${Math.round(window.scrollY)}`;
    };
    const opts = { passive: true, capture: true } as const;
    document.addEventListener('touchstart', down, opts);
    document.addEventListener('touchmove', move, opts);
    document.addEventListener('focusout', out);
    document.addEventListener('focusin', show);
    vv?.addEventListener('resize', show);
    vv?.addEventListener('scroll', show);
    return () => {
      clearTimeout(later);
      document.removeEventListener('touchstart', down, opts);
      document.removeEventListener('touchmove', move, opts);
      document.removeEventListener('focusout', out);
      document.removeEventListener('focusin', show);
      vv?.removeEventListener('resize', show);
      vv?.removeEventListener('scroll', show);
      note?.remove();
    };
  }, []);
}
