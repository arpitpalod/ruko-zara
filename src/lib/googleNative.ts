import { GOOGLE_WEB_CLIENT_ID } from './googleConfig';

/**
 * Android: Google's account sheet (Credential Manager, via react-native-nitro-google-signin) → an ID token.
 * Returns null when they back out. The library is loaded only when someone taps the button, so a problem
 * in it can never stop the app from opening.
 */
let configured = false;

export async function googleIdToken(): Promise<string | null> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const g = require('react-native-nitro-google-signin') as typeof import('react-native-nitro-google-signin');
  const { GoogleOneTapSignIn, isSuccessResponse, isNoSavedCredentialFoundResponse, isCancelledResponse } = g;
  if (!configured) {
    GoogleOneTapSignIn.configure({ webClientId: GOOGLE_WEB_CLIENT_ID });
    configured = true;
  }
  await GoogleOneTapSignIn.checkPlayServices(true);
  let r = await GoogleOneTapSignIn.signIn();
  if (isNoSavedCredentialFoundResponse(r)) r = await GoogleOneTapSignIn.createAccount();
  if (isNoSavedCredentialFoundResponse(r)) r = await GoogleOneTapSignIn.presentExplicitSignIn();
  if (isSuccessResponse(r) && r.data?.idToken) return r.data.idToken;
  if (isCancelledResponse(r)) return null;
  throw new Error('Google sign-in did not finish');
}
