import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Website on iPhones: the arzi page must scroll with the keyboard up (Arpit, 1-2 Dec).
 *
 * The app fills the screen and scrolls a box inside it; the page itself is told never to move. iPhone's
 * browser ignores that while the keyboard is up (WebKit bugs 153852 / 240860): the whole page becomes
 * movable by the keyboard's height, and a drag moves that page instead of the arzi. Earlier tries resized
 * only the app and left that page under it, so drags still went there.
 *
 * Now, while a text box has focus and the keyboard is up, the page itself (html, body) and the app are all
 * set to the visible height and kept at the top, so there is nothing else to move and the drag reaches
 * the arzi. Keyboard down: back to normal. Android Chrome already shrinks the page; nothing changes there.
 */
const DEV = process.env.EXPO_PUBLIC_APP_ENV === 'dev';

const typingIn = () => {
  const el = document.activeElement as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
};

export function useKeyboardFit() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const root = document.getElementById('root');
    if (!root) return;
    const html = document.documentElement;
    const body = document.body;
    const tall = () => Math.max(window.innerHeight, html.clientHeight);
    let full = tall();
    let up = false;
    // Dev site only: what the browser reports, to check on a real iPhone without guessing.
    let moves = 0;
    let target = '';
    const note = DEV ? document.createElement('div') : null;
    if (note) {
      note.setAttribute('aria-hidden', 'true');
      Object.assign(note.style, { position: 'fixed', left: '0', top: '0', zIndex: '99999', pointerEvents: 'none', font: '10px ui-monospace, monospace', color: '#fff', background: 'rgba(0,0,0,0.65)', padding: '1px 4px', display: 'none' });
      body.appendChild(note);
    }
    const show = () => {
      if (!note) return;
      const typing = typingIn();
      note.style.display = typing ? 'block' : 'none';
      if (!typing) return;
      const list = document.querySelector('[data-testid="arzi-scroll"]') as HTMLElement | null;
      note.textContent = `${up ? 'FIT' : 'off'} full${full} ih${window.innerHeight} ch${html.clientHeight} vv${Math.round(vv.height)}@${Math.round(vv.offsetTop)} sy${Math.round(window.scrollY)} list${list ? Math.round(list.scrollTop) : '-'} mv${moves} ${target}`;
    };
    const fit = () => {
      const typing = typingIn();
      if (!typing) full = tall();
      up = typing && full - vv.height > 80;
      const h = up ? `${Math.round(vv.height)}px` : '';
      html.style.height = body.style.height = root.style.height = h;
      if (up && (window.scrollY || vv.offsetTop)) window.scrollTo(0, 0);
      show();
    };
    // The keyboard slides in after focus: check again once it has settled.
    let later: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      fit();
      clearTimeout(later);
      later = setTimeout(fit, 400);
    };
    const moved = (e: TouchEvent) => {
      moves += 1;
      target = (e.target as HTMLElement | null)?.closest?.('[data-testid]')?.getAttribute('data-testid') ?? '';
      show();
    };
    const onScroll = () => (up ? fit() : show());
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', onScroll);
    window.addEventListener('scroll', onScroll);
    document.addEventListener('focusin', soon);
    document.addEventListener('focusout', soon);
    document.addEventListener('scroll', show, true);
    if (note) document.addEventListener('touchmove', moved, { passive: true, capture: true });
    fit();
    return () => {
      clearTimeout(later);
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', soon);
      document.removeEventListener('focusout', soon);
      document.removeEventListener('scroll', show, true);
      if (note) document.removeEventListener('touchmove', moved, { capture: true });
      html.style.height = body.style.height = root.style.height = '';
      note?.remove();
    };
  }, []);
}
