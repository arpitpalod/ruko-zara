jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

import { cleanProps, errorCode } from '../track';

describe('event log details', () => {
  it('keeps only small plain details', () => {
    expect(cleanProps({ side: 'yes', count: 3, ok: true, none: null, skip: undefined, 'Bad-Key': 'x' })).toEqual({
      side: 'yes',
      count: 3,
      ok: true,
      none: null,
    });
    expect((cleanProps({ src: 'x'.repeat(100) }).src as string).length).toBe(40);
  });
  it('turns errors into short codes, never their text', () => {
    expect(errorCode(new Error('LINK_NOT_ALLOWED'))).toBe('link_not_allowed');
    expect(errorCode(new Error('Daily limit reached: 5 arzi per day'))).toBe('daily_limit');
    expect(errorCode(new Error('captcha protection: request disallowed'))).toBe('captcha');
    expect(errorCode(new Error('TypeError: Failed to fetch'))).toBe('network');
    expect(errorCode(new Error('something about tester@example.com'))).toBe('other');
  });
});
