import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * Practice card (4 Dec, Arpit: "teach first-time users"): shown once per phone, first in the deck, to
 * people who haven't voted yet. `?learn=1` shows it again (website).
 */
const KEY = 'rz.learned';
export const learnForced = () => Platform.OS === 'web' && typeof window !== 'undefined' && /[?&]learn=1\b/.test(window.location.search);
export async function needsLearning(): Promise<boolean> {
  if (learnForced()) return true;
  try {
    const [done, votes] = await Promise.all([AsyncStorage.getItem(KEY), AsyncStorage.getItem('rz.votesCast')]);
    return !done && !(Number(votes) > 0);
  } catch {
    return false;
  }
}
export function markLearned() {
  AsyncStorage.setItem(KEY, '1').catch(() => {});
}
