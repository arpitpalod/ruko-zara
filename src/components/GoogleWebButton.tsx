/** Phone app: not used (Android has the account sheet, see lib/googleNative.ts). */
export function GoogleWebButton(_props: {
  locale: string;
  disabled?: boolean;
  onToken: (token: string, nonce: string) => void;
  onUnavailable: () => void;
}) {
  return null;
}
