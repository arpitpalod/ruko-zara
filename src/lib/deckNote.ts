import type { VoteReason } from './reasons';
import type { Verdict } from './types';

/**
 * What the deck should know when you come back to it (1 Dec): voting on an arzi page sends you back to
 * the deck, which then moves past that arzi (if it was on top); Back can bring it back.
 */
export type DeckNote = { id: string; v: Verdict; reason: VoteReason | null };
let note: DeckNote | null = null;
export const setDeckNote = (n: DeckNote | null) => {
  note = n;
};
export const takeDeckNote = () => {
  const n = note;
  note = null;
  return n;
};
