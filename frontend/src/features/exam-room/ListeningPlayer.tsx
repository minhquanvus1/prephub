import { useEffect, useMemo, useRef, useState } from 'react';

type Line = { speaker: string | null; text: string };

function parse(script: string): Line[] {
  return script
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const m = /^([A-Z][\w .'-]{0,30}):\s+(.*)$/.exec(l);
      return m ? { speaker: m[1], text: m[2] } : { speaker: null, text: l };
    });
}

/** English voices, best first. Different speakers get different voices so a dialogue is easy to follow. */
function englishVoices(): SpeechSynthesisVoice[] {
  const all = window.speechSynthesis?.getVoices() ?? [];
  const en = all.filter((v) => v.lang.toLowerCase().startsWith('en'));
  const rank = (v: SpeechSynthesisVoice) =>
    (v.lang === 'en-GB' ? 0 : v.lang === 'en-AU' ? 1 : v.lang === 'en-US' ? 2 : 3) - (/natural|neural|google/i.test(v.name) ? 0.5 : 0);
  return [...en].sort((a, b) => rank(a) - rank(b));
}

/**
 * Plays a Listening script with the device's text-to-speech.
 * strict (full test): one Play button, no pausing, plays once — like the real exam.
 * practice: play/pause, restart, speed and an optional transcript.
 */
export default function ListeningPlayer({ script, strict, sectionKey }: { script: string; strict: boolean; sectionKey: number }) {
  const lines = useMemo(() => parse(script), [script]);
  const speakers = useMemo(() => [...new Set(lines.map((l) => l.speaker).filter(Boolean))] as string[], [lines]);
  const [state, setState] = useState<'idle' | 'playing' | 'paused' | 'done'>('idle');
  const [index, setIndex] = useState(0);
  const [rate, setRate] = useState(1);
  const [showText, setShowText] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const cancelled = useRef(false);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!supported) return;
    const load = () => setVoices(englishVoices());
    load();
    speechSynthesis.addEventListener('voiceschanged', load);
    return () => speechSynthesis.removeEventListener('voiceschanged', load);
  }, [supported]);

  // Stop speaking when the section changes or the room closes.
  useEffect(
    () => () => {
      cancelled.current = true;
      if (supported) speechSynthesis.cancel();
    },
    [supported, sectionKey],
  );

  const speakFrom = (start: number) => {
    if (!supported) return;
    cancelled.current = false;
    speechSynthesis.cancel();
    const say = (i: number) => {
      if (cancelled.current) return;
      if (i >= lines.length) {
        setState('done');
        return;
      }
      setIndex(i);
      const line = lines[i];
      const u = new SpeechSynthesisUtterance(line.text);
      const who = line.speaker ? speakers.indexOf(line.speaker) : 0;
      const voice = voices.length ? voices[Math.max(0, who) % Math.min(voices.length, 4)] : undefined;
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? 'en-GB';
      u.rate = rate;
      u.pitch = who % 2 === 1 && voices.length < 2 ? 0.85 : 1; // one voice only: vary pitch per speaker
      u.onend = () => setTimeout(() => say(i + 1), 350);
      u.onerror = () => setTimeout(() => say(i + 1), 350);
      speechSynthesis.speak(u);
    };
    setState('playing');
    say(start);
  };

  const pause = () => {
    cancelled.current = true;
    speechSynthesis.cancel();
    setState('paused');
  };

  const progress = lines.length ? (state === 'done' ? 1 : index / lines.length) : 0;

  if (!supported) {
    return (
      <div className="rounded-xl border border-warn/40 bg-warn/10 p-4 text-sm">
        This browser can't play the recording (no text-to-speech). Try Chrome, Edge or Safari.
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-ink p-4 text-paper shadow-lg">
      <div className="flex flex-wrap items-center gap-3">
        {strict ? (
          <button className="btn bg-accent text-white disabled:opacity-50" disabled={state !== 'idle'} onClick={() => speakFrom(0)}>
            {state === 'idle' ? '▶ Play recording' : state === 'done' ? '✓ Recording finished' : '🔊 Playing…'}
          </button>
        ) : (
          <>
            <button
              className="btn bg-accent text-white"
              onClick={() => (state === 'playing' ? pause() : speakFrom(state === 'done' ? 0 : index))}
              aria-label={state === 'playing' ? 'Pause' : 'Play'}
            >
              {state === 'playing' ? '❚❚ Pause' : state === 'paused' ? '▶ Resume' : state === 'done' ? '↻ Play again' : '▶ Play'}
            </button>
            <button className="btn border border-paper/30 text-paper" onClick={() => speakFrom(Math.max(0, index - 1))} title="Back one sentence">
              ⟲ 1
            </button>
            <label className="flex items-center gap-1 text-xs text-paper/80">
              Speed
              <select
                className="rounded bg-paper/10 px-1 py-1 text-paper"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
              >
                {[0.8, 0.9, 1, 1.1, 1.25].map((r) => (
                  <option key={r} value={r} className="text-ink">
                    {r}×
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <div className="h-2 min-w-[120px] flex-1 overflow-hidden rounded-full bg-paper/20" role="progressbar" aria-valuenow={Math.round(progress * 100)}>
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${progress * 100}%` }} />
        </div>
        <span className="text-xs text-paper/70">{strict ? 'Plays once' : `${Math.min(index + 1, lines.length)}/${lines.length}`}</span>
      </div>
      {!strict && (
        <div className="mt-3">
          <button className="text-xs font-semibold text-paper/80 underline-offset-2 hover:underline" onClick={() => setShowText((v) => !v)}>
            {showText ? 'Hide transcript' : 'Show transcript (practice only)'}
          </button>
          {showText && (
            <ol className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-lg bg-paper/5 p-3 text-sm leading-relaxed">
              {lines.map((l, i) => (
                <li key={i} className={i === index && state === 'playing' ? 'text-accent' : 'text-paper/90'}>
                  {l.speaker && <b>{l.speaker}: </b>}
                  {l.text}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <p className="mt-2 text-[11px] text-paper/60">Voice is generated by your device. Turn your volume up and use headphones.</p>
    </div>
  );
}
