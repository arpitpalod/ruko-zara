import { type ComponentRef, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GOOGLE_WEB_CLIENT_ID } from '../lib/googleConfig';

/**
 * Google's own "Continue with Google" button (Google Identity Services), drawn by Google on our page.
 * Signing in happens in Google's small window and hands back an ID token, so Google names our site
 * (arpitpalod.github.io) instead of the supabase.co address the redirect sign-in shows.
 * If Google's script can't load (blocked, offline), onUnavailable lets the screen fall back to the
 * redirect sign-in.
 */
type Gis = {
  accounts: {
    id: {
      initialize(o: Record<string, unknown>): void;
      renderButton(el: HTMLElement, o: Record<string, unknown>): void;
    };
  };
};

let loading: Promise<Gis> | null = null;
function loadGis(): Promise<Gis> {
  const w = window as unknown as { google?: Gis };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  if (loading) return loading;
  loading = new Promise<Gis>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    const timer = setTimeout(() => reject(new Error('Google did not load')), 10000);
    s.onload = () => {
      clearTimeout(timer);
      if (w.google?.accounts?.id) resolve(w.google);
      else reject(new Error('Google did not load'));
    };
    s.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Google did not load'));
    };
    document.head.appendChild(s);
  }).catch((e) => {
    loading = null; // try again next time the screen opens
    throw e;
  });
  return loading;
}

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');

export function GoogleWebButton({
  locale,
  disabled,
  onToken,
  onUnavailable,
}: {
  locale: string;
  disabled?: boolean;
  onToken: (token: string, nonce: string) => void;
  onUnavailable: () => void;
}) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const latest = useRef({ onToken, onUnavailable });
  latest.current = { onToken, onUnavailable };

  useEffect(() => {
    let gone = false;
    (async () => {
      try {
        const g = await loadGis();
        // A fresh nonce per screen: Google puts its hash in the token, Supabase checks it against the raw one.
        const nonce = hex(crypto.getRandomValues(new Uint8Array(16)));
        const hashed = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)));
        if (gone) return;
        const el = box.current as unknown as HTMLElement | null;
        if (!el) return;
        g.accounts.id.initialize({
          client_id: GOOGLE_WEB_CLIENT_ID,
          nonce: hashed,
          ux_mode: 'popup',
          auto_select: false,
          callback: (r: { credential?: string }) => {
            if (r.credential) latest.current.onToken(r.credential, nonce);
          },
        });
        el.innerHTML = '';
        g.accounts.id.renderButton(el, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'continue_with',
          logo_alignment: 'center',
          width: Math.max(200, Math.min(400, Math.round(el.getBoundingClientRect().width) || 320)),
          locale,
        });
      } catch {
        if (!gone) latest.current.onUnavailable();
      }
    })();
    return () => {
      gone = true;
    };
  }, [locale]);

  return (
    <View
      ref={box}
      testID="google-gis"
      pointerEvents={disabled ? 'none' : 'auto'}
      style={{ minHeight: 44, width: '100%', alignItems: 'center', opacity: disabled ? 0.6 : 1 }}
    />
  );
}
