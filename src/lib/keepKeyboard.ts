import { Platform } from 'react-native';

/**
 * Opening an arzi page with the opinion box ready to type (1 Dec, Arpit). iPhone browsers open the
 * keyboard only for a focus made during the tap itself, and the arzi page's box appears a moment later.
 * So the tap focuses an invisible box first (the keyboard comes up), and the opinion box takes the focus
 * over when it appears. On the phone app, the box's own autoFocus is enough.
 */
let dummy: HTMLInputElement | null = null;

export function holdKeyboard() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  releaseKeyboard();
  const el = document.createElement('input');
  el.setAttribute('aria-hidden', 'true');
  el.tabIndex = -1;
  // 16px so iPhone doesn't zoom in; off to the side and invisible.
  el.style.cssText = 'position:fixed;top:0;left:-100px;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px';
  document.body.appendChild(el);
  el.focus();
  dummy = el;
  setTimeout(releaseKeyboard, 4000); // never left behind
}

export function releaseKeyboard() {
  dummy?.remove();
  dummy = null;
}
