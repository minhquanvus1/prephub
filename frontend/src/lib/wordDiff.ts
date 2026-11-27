/** Word-level comparison for dictation and shadowing (case, punctuation and apostrophes ignored). */
export type DiffToken = { word: string; status: 'ok' | 'wrong' | 'missing' | 'extra'; expected?: string };

const norm = (w: string) =>
  w
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, ''); // "it's" = "its", "Okafor." = "okafor"

export const words = (s: string) => s.split(/\s+/).filter((w) => norm(w));

/** Aligns the learner's words to the target with LCS; returns tokens in target order plus extras. */
export function diffWords(target: string, typed: string): { tokens: DiffToken[]; accuracy: number } {
  const t = words(target);
  const u = words(typed);
  const a = t.map(norm);
  const b = u.map(norm);
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const tokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      tokens.push({ word: t[i], status: 'ok' });
      i++;
      j++;
    } else if (i < a.length && j < b.length && dp[i + 1][j + 1] >= Math.max(dp[i + 1][j], dp[i][j + 1])) {
      tokens.push({ word: u[j], status: 'wrong', expected: t[i] }); // substitution
      i++;
      j++;
    } else if (i < a.length && (j >= b.length || dp[i + 1][j] >= dp[i][j + 1])) {
      tokens.push({ word: t[i], status: 'missing' });
      i++;
    } else {
      tokens.push({ word: u[j], status: 'extra' });
      j++;
    }
  }
  const ok = tokens.filter((x) => x.status === 'ok').length;
  return { tokens, accuracy: a.length ? Math.round((ok / a.length) * 100) : 0 };
}
