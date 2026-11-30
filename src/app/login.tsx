import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { GoogleButton } from '../components/GoogleButton';
import { GoogleWebButton } from '../components/GoogleWebButton';
import { Button, Field } from '../components/ui';
import { friendly } from '../lib/errors';
import { api, isDemo } from '../lib/api';
import { GOOGLE_WEB_CLIENT_ID } from '../lib/googleConfig';
import { googleIdToken } from '../lib/googleNative';
import { useT } from '../lib/i18n';
import { LEGAL, WEB_BASE, openLink } from '../lib/legal';
import { GOOGLE_FAILED } from '../lib/googleReturn';
import { googleOn, loginFromKind, loginReturnUrl } from '../lib/loginReturn';
import { useSession } from '../lib/session';
import { M, R, T } from '../lib/theme';
import type { CodeMode, User } from '../lib/types';
import { track } from '../lib/track';

/** Email login with a one-time code. An anonymous user keeps their requests and votes. */
export default function Login() {
  const { user, setUser } = useSession();
  const { t, lang } = useT();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<CodeMode | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [googleErr, setGoogleErr] = useState<string | null>(null); // shown right under the Google button

  const clean = email.trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);

  const send = async () => {
    if (!validEmail || busy) return;
    track('login_method', { method: 'email' });
    setBusy(true);
    setErr(null);
    try {
      setMode(await api.sendEmailCode(clean));
      setCode('');
    } catch (e: any) {
      setErr(friendly(e, t));
    } finally {
      setBusy(false);
    }
  };

  // Google: a guest's account gets the Google sign-in added, so their votes and arzi stay theirs.
  // Website: Google's own button (it names our site, not supabase.co); the redirect sign-in stays as the
  // fallback if Google's script can't load. Android: Google's account sheet.
  const showGoogle = googleOn(isDemo, user.isAdmin);
  const [gisFailed, setGisFailed] = useState(false);
  const gis = Platform.OS === 'web' && !isDemo && GOOGLE_WEB_CLIENT_ID !== '' && !gisFailed; // everyone since 30 Nov
  const finishGoogle = (u: User) => {
    setUser(u);
    router.back();
  };
  const googleToken = async (token: string, nonce?: string) => {
    track('login_method', { method: 'google' });
    setBusy(true);
    setGoogleErr(null);
    try {
      finishGoogle(await api.signInWithGoogleToken(token, nonce));
    } catch (e: any) {
      setGoogleErr(friendly(e, t));
      setBusy(false);
    }
  };
  useEffect(() => {
    track('login_open', { from: loginFromKind() });
  }, []);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.sessionStorage.getItem(GOOGLE_FAILED)) return;
    window.sessionStorage.removeItem(GOOGLE_FAILED);
    setGoogleErr(t('login.googleFailed'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const google = async () => {
    if (busy) return;
    track('login_method', { method: 'google' });
    setBusy(true);
    setGoogleErr(null);
    try {
      if (Platform.OS !== 'web') {
        const token = await googleIdToken();
        if (!token) return setBusy(false); // they backed out of Google's sheet
        return finishGoogle(await api.signInWithGoogleToken(token));
      }
      const r = await api.signInWithGoogle(loginReturnUrl(new URL(WEB_BASE).pathname));
      if (r === 'redirecting') return; // off to Google; the page comes back signed in
      finishGoogle(r);
    } catch (e: any) {
      setGoogleErr(friendly(e, t));
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!mode || code.length < 6 || busy) return;
    setBusy(true);
    setErr(null);
    try {
      setUser(await api.verifyEmailCode(clean, code, mode));
      router.back();
    } catch (e: any) {
      setErr(friendly(e, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
        <Text style={s.h}>{showGoogle ? t('login.titleSignIn') : t('login.title')}</Text>
        <Text style={s.p}>{showGoogle ? t('login.whySignIn') : t('login.why')}</Text>

        {!mode ? (
          <>
            {showGoogle ? (
              <>
                {gis ? (
                  <GoogleWebButton
                    locale={lang === 'hi' ? 'hi' : 'en'}
                    disabled={busy}
                    onToken={googleToken}
                    onUnavailable={() => setGisFailed(true)}
                  />
                ) : (
                  <GoogleButton label={t('login.google')} onPress={google} disabled={busy} />
                )}
                {googleErr ? <Text style={s.err}>{googleErr}</Text> : null}
                <Text style={s.or}>{t('login.orEmail')}</Text>
              </>
            ) : null}
            <Field
              value={email}
              onChangeText={setEmail}
              placeholder={t('login.emailPh')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              onSubmitEditing={send}
            />
            <Btn label={busy ? t('common.sending') : t('login.send')} onPress={send} disabled={!validEmail || busy} />
            <Text style={s.legal}>
              {t('legal.consent')}{' '}
              <Text style={s.legalLink} onPress={() => openLink(LEGAL.terms)}>
                {t('legal.terms')}
              </Text>
              {' · '}
              <Text style={s.legalLink} onPress={() => openLink(LEGAL.privacy)}>
                {t('legal.privacy')}
              </Text>
            </Text>
          </>
        ) : (
          <>
            <Text style={s.p}>
              {t('login.sent', { email: clean })}
              {isDemo ? t('login.demo') : ''}
            </Text>
            {mode === 'login' ? (
              <Text style={s.note}>{t('login.existing')}</Text>
            ) : null}
            <Field
              style={s.code}
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 10))}
              placeholder={t('login.codePh')}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              onSubmitEditing={verify}
            />
            <Btn label={busy ? t('login.checking') : t('login.verify')} onPress={verify} disabled={code.length < 6 || busy} />
            <View style={s.row}>
              <Button label={t('login.changeEmail')} variant="text" onPress={() => setMode(null)} />
              <Button label={t('login.resend')} variant="text" onPress={send} disabled={busy} />
            </View>
          </>
        )}

        {err ? <Text style={s.err}>{err}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Btn({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  return <Button label={label} onPress={onPress} disabled={disabled} size="lg" block style={{ minHeight: 56 }} />;
}

const s = StyleSheet.create({
  wrap: { padding: 20, gap: 16 },
  h: { ...T.headline, color: M.onSurface },
  p: { ...T.body, color: M.onSurfaceVariant },
  note: { ...T.bodySmall, fontSize: 14, lineHeight: 20, color: M.onPrimaryContainer, backgroundColor: M.primaryContainer, padding: 12, borderRadius: R.md, overflow: 'hidden' },
  code: { fontSize: 24, lineHeight: 30, letterSpacing: 6, textAlign: 'center', fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  err: { ...T.body, color: M.no },
  legal: { ...T.bodySmall, fontSize: 12, color: M.onSurfaceVariant, textAlign: 'center' },
  or: { ...T.bodySmall, color: M.onSurfaceVariant, textAlign: 'center' },
  legalLink: { color: M.primary, fontWeight: '700', textDecorationLine: 'underline' },
});
