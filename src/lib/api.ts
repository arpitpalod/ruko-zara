import type { Api } from './types';
import { mockApi } from './mockApi';
import { createSupabaseApi } from './supabaseApi';
import { flush, setTrackSender, withEvents } from './track';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** No Supabase keys in .env → app runs on local demo data. */
export const isDemo = !url || !key;
const base: Api = isDemo ? mockApi : createSupabaseApi(url!, key!);
setTrackSender((v, s, events) => base.track(v, s, events));
/** The server calls, sending their events (votes, posts, sign-ins) to our event log on the way. */
export const api: Api = withEvents(base);
// Demo build: let the browser tests send waiting events right away.
if (isDemo) (globalThis as unknown as { __rzFlush?: () => Promise<void> }).__rzFlush = flush;
