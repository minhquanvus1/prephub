import { describe, expect, it } from 'vitest';
import { formatClock, formatScore, percent } from './format';

describe('formatClock', () => {
  it('formats minutes and seconds', () => expect(formatClock(65)).toBe('01:05'));
  it('adds hours when needed', () => expect(formatClock(3725)).toBe('1:02:05'));
  it('clamps negatives to zero', () => expect(formatClock(-4)).toBe('00:00'));
});

describe('formatScore', () => {
  it('shows IELTS bands with one decimal', () => expect(formatScore('IELTS', 7)).toBe('7.0'));
  it('shows TOEIC as an integer', () => expect(formatScore('TOEIC', 435)).toBe('435'));
  it('shows a dash for missing scores', () => expect(formatScore('IELTS', null)).toBe('—'));
});

describe('percent', () => {
  it('avoids dividing by zero', () => expect(percent(1, 0)).toBe(0));
  it('rounds', () => expect(percent(2, 3)).toBe(67));
});
