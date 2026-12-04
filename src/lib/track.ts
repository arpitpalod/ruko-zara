import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, Platform } from 'react-native';
import type { Api } from './types';

/**
 * Our own event log (30 Nov): where people leave between opening the app and posting.
 * Fixed event names with small fixed details: never typed text, emails or anything that names a person.
 * A random id kept on the phone ("visitor") and one per app open ("session"); the account is added by
 * the server when there is one. Batched every few seconds; failures are ignored: tracking never gets
 * in the way. The database accepts only these names (public.track in supabase/history/events.sql).
 */
export type EventName =
  | 'app_open'
  | 'language_picked'
  | 'interests_done'
  | 'interests_skipped'
  | 'feed_seen'
  | 'vote_open'
  | 'vote_cast'
  | 'guest_limit'
  | 'next_card'
  | 'nudge_ask'
  | 'login_open'
  | 'login_method'
  | 'login_done'
  | 'new_open'
  | 'new_field'
  | 'post_sent'
  | 'post_failed'
  | 'share_tap'
  // 4 Dec (Arpit: "log this and everything you can"); the database accepts these since
  // supabase/history/more_events.sql.
  | 'learn_shown'
  | 'learn_done'
  | 'arzi_open'
  | 'opinion_sent'
  | 'opinion_failed'
  | 'report_sent'
  | 'block_done'
  | 'theme_switch'
  | 'tab_open'
  | 'decide_answer'
  | 'deck_empty'
  | 'install_tap'
  | 'update_tap'
  | 'logout'
  | 'account_deleted';

type Props = Record<string, string | number | boolean | null | undefined>;
export type TrackEvent = { n: EventName; p: Record<string, string | number | boolean | null> };
type Sender = (visitor: string, session: string, events: TrackEvent[]) => Promise<void>;

const VISITOR = 'rz.visitor';
const ID = /^[a-z0-9]{8,40}$/;
const rand = () => {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 20; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return s;
};

const session = rand();
let visitor: string | null = null;
let returning = false;
let ready: Promise<void> | null = null;
let send: Sender | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const queue: TrackEvent[] = [];
const done = new Set<string>();

/** Small, plain details only: numbers, true/false, short words. */
export function cleanProps(p: Props): TrackEvent['p'] {
  const out: TrackEvent['p'] = {};
  for (const [k, v] of Object.entries(p)) {
    if (!/^[a-z_]{1,20}$/.test(k) || v === undefined) continue;
    out[k] = typeof v === 'string' ? v.slice(0, 40) : v;
  }
  return out;
}

function start(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      try {
        const v = await AsyncStorage.getItem(VISITOR);
        if (v && ID.test(v)) {
          visitor = v;
          returning = true;
        } else {
          visitor = rand();
          await AsyncStorage.setItem(VISITOR, visitor);
        }
      } catch {
        visitor = visitor ?? rand(); // storage blocked: counted as new each time
      }
    })();
  }
  return ready;
}

/** Whether this phone has opened the app before. */
export async function isReturning(): Promise<boolean> {
  await start();
  return returning;
}

export function setTrackSender(s: Sender) {
  send = s;
}

export function track(n: EventName, p: Props = {}) {
  queue.push({ n, p: cleanProps(p) });
  if (queue.length >= 20) void flush();
  else if (!timer) timer = setTimeout(() => void flush(), 4000);
}

/** Once per app open, e.g. the first time a field gets filled in. */
export function trackOnce(key: string, n: EventName, p: Props = {}) {
  if (done.has(key)) return;
  done.add(key);
  track(n, p);
}

export async function flush(): Promise<void> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (!queue.length || !send) return;
  await start();
  const batch = queue.splice(0, 25);
  try {
    await send(visitor!, session, batch);
  } catch {
    // never mind: a lost event is better than a broken screen
  }
  if (queue.length && !timer) timer = setTimeout(() => void flush(), 4000);
}

// Send what's waiting when the app goes to the background or the tab is hidden.
if (Platform.OS === 'web') {
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void flush();
    });
  }
} else {
  AppState.addEventListener('change', (s) => {
    if (s !== 'active') void flush();
  });
}

/** How the next vote is being cast (drag, button, key, on the arzi page...), added to its vote_cast event. */
let nextVote: Props = {};
export function noteVote(p: Props) {
  nextVote = p;
}

/** Sends what's waiting now, but never waits more than `ms` (e.g. before the page reloads). */
export function flushSoon(ms = 800): Promise<void> {
  return Promise.race([flush(), new Promise<void>((r) => setTimeout(r, ms))]);
}

/** A short code for an error, never its text. */
export function errorCode(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e ?? '');
  if (m.includes('ABUSE_BLOCKED')) return 'abuse';
  if (m.includes('CONTACT_BLOCKED')) return 'contact';
  if (m.includes('PERSON_BLOCKED')) return 'person';
  if (m.includes('LINK_NOT_ALLOWED')) return 'link_not_allowed';
  if (m.includes('Daily limit')) return 'daily_limit';
  if (m.includes('GUEST_VOTE_LIMIT')) return 'guest_limit';
  if (m.includes('VOTE_TOO_FAST')) return 'too_fast';
  if (/captcha/i.test(m)) return 'captcha';
  if (/network|fetch|timeout|offline/i.test(m)) return 'network';
  return 'other';
}

/** The app's server calls, with the events that belong to them (votes, posts, sign-ins). */
export function withEvents(base: Api): Api {
  return {
    ...base,
    async vote(id, v, reason) {
      try {
        const how = nextVote;
        nextVote = {};
        await base.vote(id, v, reason);
        track('vote_cast', { ...how, side: v === 'approve' ? 'yes' : 'no', reason: reason ?? null });
      } catch (e) {
        nextVote = {};
        if (errorCode(e) === 'guest_limit') track('guest_limit');
        throw e;
      }
    },
    async comment(id, body) {
      try {
        await base.comment(id, body);
        track('opinion_sent');
      } catch (e) {
        track('opinion_failed', { code: errorCode(e) });
        throw e;
      }
    },
    async report(type, id, reason) {
      await base.report(type, id, reason);
      track('report_sent', { what: type });
    },
    async block(userId) {
      await base.block(userId);
      track('block_done');
    },
    async setOutcome(id, o) {
      await base.setOutcome(id, o);
      track('decide_answer', { answer: o });
    },
    async signOut() {
      const u = await base.signOut();
      track('logout');
      return u;
    },
    async deleteAccount() {
      const u = await base.deleteAccount();
      track('account_deleted');
      return u;
    },
    async create(r) {
      try {
        const id = await base.create(r);
        track('post_sent', { link: !!r.link, category: r.category ?? null });
        return id;
      } catch (e) {
        track('post_failed', { code: errorCode(e) });
        throw e;
      }
    },
    async verifyEmailCode(email, code, mode) {
      const u = await base.verifyEmailCode(email, code, mode);
      track('login_done', { method: 'email' });
      return u;
    },
    async signInWithGoogleToken(token, nonce) {
      const u = await base.signInWithGoogleToken(token, nonce);
      track('login_done', { method: 'google' });
      return u;
    },
    async signInWithGoogle(returnTo) {
      const r = await base.signInWithGoogle(returnTo);
      if (r !== 'redirecting') track('login_done', { method: 'google' });
      return r;
    },
  };
}
