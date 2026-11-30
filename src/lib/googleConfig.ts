/**
 * Google sign-in without the supabase.co address (30 Nov): Google's own button on the website and the
 * Android account sheet both give us an ID token, which Supabase checks. The web client ID is public by
 * design (it's in every Google sign-in link); the client secret stays in Supabase only.
 * Set at build time from the repository variable EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID.
 */
export const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

/**
 * Android: on only in builds made with EXPO_PUBLIC_ANDROID_GOOGLE=1, i.e. once Google Cloud has the
 * Android client for this app's signing key (otherwise Google refuses and the button would only fail).
 */
export const androidGoogleOn = process.env.EXPO_PUBLIC_ANDROID_GOOGLE === '1' && GOOGLE_WEB_CLIENT_ID !== '';
