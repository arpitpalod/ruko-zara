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
    const fit = () => {
      const typing = typingIn();
      if (!typing) full = tall();
      up = typing && full - vv.height > 80;
      const h = up ? `${Math.round(vv.height)}px` : '';
      html.style.height = body.style.height = root.style.height = h;
      if (up && (window.scrollY || vv.offsetTop)) window.scrollTo(0, 0);
    };
    // The keyboard slides in after focus: check again once it has settled.
    let later: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      fit();
      clearTimeout(later);
      later = setTimeout(fit, 400);
    };
    const onScroll = () => {
      if (up) fit();
    };
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', onScroll);
    window.addEventListener('scroll', onScroll);
    document.addEventListener('focusin', soon);
    document.addEventListener('focusout', soon);
    fit();
    return () => {
      clearTimeout(later);
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('focusin', soon);
      document.removeEventListener('focusout', soon);
      html.style.height = body.style.height = root.style.height = '';
    };
  }, []);
}
