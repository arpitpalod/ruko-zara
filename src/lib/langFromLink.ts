import type { Lang } from './i18n';

/**
 * Someone opening a shared arzi link for the first time gets the sharer's language (?lang= on the link,
 * matching the WhatsApp message), else English (9 Dec, Arpit: English is the default; before, Hindi phones
 * got Hindi and everyone else Hinglish). Returns null for any other page (English there too).
 */
export function langFromLink(pathname: string, search: string, phoneLang: string | undefined): Lang | null {
  if (!/\/request\/[^/]+\/?$/.test(pathname)) return null;
  const asked = new URLSearchParams(search).get('lang');
  if (asked === 'en' || asked === 'hi' || asked === 'hinglish') return asked;
  void phoneLang;
  return 'en';
}
