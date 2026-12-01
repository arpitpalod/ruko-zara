import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Website on phones (1 Dec, Arpit: with the keyboard up, the arzi page wouldn't scroll). iPhone browsers
 * don't shrink the page for the keyboard: they slide it up and the part under the keyboard can't be
 * reached. While the keyboard is up, this sizes the app to the part of the screen still visible, so the
 * page scrolls normally and the opinion box sits right above the keyboard. Android Chrome already shrinks
 * the page, so nothing changes there.
 */
export function useFitKeyboard() {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.visualViewport) return;
    const vv = window.visualViewport;
    const root = document.getElementById('root');
    const fit = () => {
      const up = window.innerHeight - vv.height > 80; // a keyboard, not a browser bar
      if (root) root.style.height = up ? `${Math.round(vv.height)}px` : '';
      if (up && window.scrollY) window.scrollTo(0, 0);
    };
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    fit();
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
      if (root) root.style.height = '';
    };
  }, []);
}
