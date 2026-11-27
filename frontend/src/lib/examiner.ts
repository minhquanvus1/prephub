/** The examiner's voice: reads questions aloud with the device's text-to-speech, in the accent the learner picks. */
export type Accent = 'en-GB' | 'en-US' | 'en-AU';
const KEY = 'goielts-examiner-accent';

export const ACCENTS: { value: Accent; label: string }[] = [
  { value: 'en-GB', label: '🇬🇧 British' },
  { value: 'en-US', label: '🇺🇸 American' },
  { value: 'en-AU', label: '🇦🇺 Australian' },
];

export function getAccent(): Accent {
  try {
    const a = localStorage.getItem(KEY);
    return a === 'en-US' || a === 'en-AU' ? a : 'en-GB';
  } catch {
    return 'en-GB';
  }
}

export function setAccent(a: Accent) {
  try {
    localStorage.setItem(KEY, a);
  } catch {
    // ignore
  }
}

function pickVoice(accent: Accent): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const same = voices.filter((v) => v.lang.replace('_', '-') === accent);
  return same.find((v) => /natural|neural|google/i.test(v.name)) ?? same[0] ?? voices.find((v) => v.lang.startsWith('en'));
}

/** Speaks the text; resolves when finished (or immediately if speech isn't available). */
export function speak(text: string, accent = getAccent(), rate = 0.95): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) return resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(accent);
    if (v) u.voice = v;
    u.lang = accent;
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
