import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Website on phones (1 Dec, Arpit: with the keyboard up, the arzi page wouldn't scroll). iPhone browsers
 * don't shrink the page for the keyboard: the page stays full height, part of it sits under the keyboard,
 * and a finger drag pans the whole page instead of scrolling the arzi. While someone is typing and the
 * keyboard is up, the app is pinned to exactly the part of the screen still visible, so the arzi scrolls
 * normally and the opinion box sits right above the keyboard. Android Chrome already shrinks the page, so
 * nothing changes there.
 *
 * 2 Dec, second try: the first version compared against window.innerHeight, which can shrink with the
 * keyboard too, so it may never have kicked in. Now it compares against the height before typing started,
 * and only while a text box has focus (pinch-zoom shrinks the visible part too).
 */
const DEV = process.env.EXPO_PUBLIC_APP_ENV === 'dev';

export function useFitKeyboard() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const root = document.getElementById('root');
    if (!root) return;
    const tall = () => Math.max(window.innerHeight, document.documentElement.clientHeight);
    let full = tall();
    const typing = () => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    };
    // Dev site only, for checking on a real iPhone: the sizes the browser reports while typing.
    const note = DEV ? document.createElement('div') : null;
    if (note) {
      note.setAttribute('aria-hidden', 'true');
      Object.assign(note.style, { position: 'fixed', left: '0', zIndex: '99999', pointerEvents: 'none', font: '10px ui-monospace, monospace', color: '#fff', background: 'rgba(0,0,0,0.6)', padding: '1px 4px', display: 'none' });
      document.body.appendChild(note);
    }
    const fit = () => {
      const on = typing();
      if (!on) full = tall();
      const up = on && full - vv.height > 80;
      const st = root.style;
      if (up) {
        st.position = 'fixed';
        st.left = '0';
        st.right = '0';
        st.top = `${Math.round(vv.offsetTop)}px`;
        st.height = `${Math.round(vv.height)}px`;
      } else {
        st.position = st.left = st.right = st.top = st.height = '';
      }
      if (note) {
        note.style.display = on ? 'block' : 'none';
        note.style.top = `${Math.round(vv.offsetTop)}px`;
        note.textContent = `kb ${up ? 'fit' : 'off'} · full ${full} · ih ${window.innerHeight} · ch ${document.documentElement.clientHeight} · vv ${Math.round(vv.height)}@${Math.round(vv.offsetTop)} · sy ${Math.round(window.scrollY)}`;
      }
    };
    // The keyboard slides in after focus; check again once it has settled.
    let later: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      fit();
      clearTimeout(later);
      later = setTimeout(fit, 400);
    };
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    document.addEventListener('focusin', soon);
    document.addEventListener('focusout', soon);
    fit();
    return () => {
      clearTimeout(later);
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
      document.removeEventListener('focusin', soon);
      document.removeEventListener('focusout', soon);
      root.style.position = root.style.left = root.style.right = root.style.top = root.style.height = '';
      note?.remove();
    };
  }, []);
}
