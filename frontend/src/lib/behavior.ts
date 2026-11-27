/**
 * Remembers what this browser looked at (tests and tasks), so guests get "because you viewed…" suggestions.
 * Kept only on this device; nothing is sent to the server.
 */
export type Viewed = { kind: 'exam' | 'task'; slug: string; title: string; skill: string; at: number };
const KEY = 'goielts-viewed';

export function recordView(item: Omit<Viewed, 'at'>) {
  try {
    const list = readViews().filter((v) => v.slug !== item.slug);
    list.unshift({ ...item, at: Date.now() });
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // storage unavailable
  }
}

export function readViews(): Viewed[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Viewed[];
  } catch {
    return [];
  }
}

/** The skill this visitor looks at most, weighting recent views more. */
export function favouriteSkill(views = readViews()): string | null {
  const score: Record<string, number> = {};
  views.forEach((v, i) => (score[v.skill] = (score[v.skill] ?? 0) + Math.pow(0.85, i)));
  return Object.entries(score).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
