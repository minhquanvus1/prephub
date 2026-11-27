import { useRef, useState } from 'react';

/**
 * Full-test mode: one play button, no pausing or seeking, plays once (like the real exam).
 * Practice mode: normal browser controls.
 */
export default function AudioPlayer({ src, strict }: { src: string; strict: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [started, setStarted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ended, setEnded] = useState(false);

  if (!strict) {
    return <audio controls src={src} className="w-full" preload="metadata" />;
  }

  return (
    <div className="flex items-center gap-3 rounded-xl bg-ink px-4 py-3 text-paper">
      <audio
        ref={audio}
        src={src}
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration) setProgress(el.currentTime / el.duration);
        }}
        onEnded={() => setEnded(true)}
      />
      <button
        className="btn bg-accent text-white disabled:opacity-40"
        disabled={started}
        onClick={() => {
          audio.current?.play();
          setStarted(true);
        }}
      >
        {ended ? 'Finished' : started ? 'Playing…' : '▶ Play recording'}
      </button>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper/20" aria-label="Audio progress">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${progress * 100}%` }} />
      </div>
      <span className="text-xs text-paper/70">Plays once</span>
    </div>
  );
}
