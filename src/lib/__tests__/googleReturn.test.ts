import { alreadyTaken, googleOutcome } from '../googleReturn';

const q = (s: string) => new URLSearchParams(s);

describe('coming back from Google', () => {
  it('a slow sign-in (over 5 minutes) keeps the person as they were', () => {
    expect(googleOutcome(q('error=invalid_request&error_code=bad_oauth_state&error_description=OAuth+state+has+expired'))).toBe('failed');
  });
  it('switches only when that Google account is already someone else\'s', () => {
    expect(googleOutcome(q('error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user'))).toBe('switch');
    expect(googleOutcome(q('error=invalid_request&error_code=email_exists'))).toBe('switch');
  });
  it('cancelling on Google is quiet; other errors say so', () => {
    expect(googleOutcome(q('error=access_denied'))).toBe('cancelled');
    expect(googleOutcome(q('error=server_error&error_description=Unexpected'))).toBe('failed');
  });
  it('no error, nothing to do', () => {
    expect(googleOutcome(q('code=abc'))).toBeNull();
  });
});


describe('Google token sign-in: when to switch to the existing account', () => {
  it('switches only when that Google account is already someone else\'s', () => {
    expect(alreadyTaken({ code: 'identity_already_exists', message: 'Identity is already linked to another user' })).toBe(true);
    expect(alreadyTaken({ code: 'email_exists', message: '' })).toBe(true);
    expect(alreadyTaken({ message: 'A user with this email address has already been registered' })).toBe(true);
  });
  it('stays put for anything else (a guest never loses their votes to a failed sign-in)', () => {
    expect(alreadyTaken(null)).toBe(false);
    expect(alreadyTaken({ code: 'bad_jwt', message: 'invalid JWT: token has expired' })).toBe(false);
    expect(alreadyTaken({ message: 'Nonces mismatch' })).toBe(false);
    expect(alreadyTaken({ message: 'captcha protection: request disallowed' })).toBe(false);
  });
});
