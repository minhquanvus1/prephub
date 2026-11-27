import type { TaskPrompt as Prompt } from '../../api/schemas';
import ChartView from './ChartView';

export default function TaskPromptView({
  prompt,
  minWords,
  current,
  customPrompt,
}: {
  prompt: Prompt;
  minWords?: number;
  /** For multi-question speaking: the question being answered now (highlighted). */
  current?: number;
  /** For "your own question" tasks, once the learner has typed it. */
  customPrompt?: string | null;
}) {
  if (prompt.kind === 'custom') {
    return (
      <div className="whitespace-pre-line rounded-2xl border border-ink/10 bg-paper p-5 leading-relaxed">
        {customPrompt?.trim() ? customPrompt : <span className="text-ink-soft">{prompt.text}</span>}
      </div>
    );
  }
  if (prompt.kind === 'questions') {
    return (
      <div className="rounded-2xl border border-ink/10 bg-paper p-5">
        <p className="font-semibold">{prompt.text}</p>
        <ol className="mt-3 space-y-2">
          {(prompt.questions ?? []).map((q, i) => (
            <li
              key={q}
              className={`flex gap-3 rounded-xl px-3 py-2 transition ${current === i ? 'bg-accent/10 font-semibold ring-1 ring-accent/40' : current !== undefined && i < current ? 'text-ink-faint' : ''}`}
            >
              <span className="font-mono text-sm text-ink-soft">Q{i + 1}</span>
              <span>{q}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }
  if (prompt.kind === 'cuecard') {
    return (
      <div className="rounded-2xl border-2 border-dashed border-ink/20 bg-paper p-5">
        <p className="text-lg font-semibold leading-snug">{prompt.text}</p>
        {!!prompt.bullets?.length && (
          <>
            <p className="mt-3 text-sm text-ink-soft">You should say:</p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {prompt.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </>
        )}
        {prompt.finale && <p className="mt-2">{prompt.finale}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="whitespace-pre-line rounded-2xl border border-ink/10 bg-paper p-5 leading-relaxed">{prompt.text}</div>
      {prompt.chart && <ChartView chart={prompt.chart} />}
      {!!minWords && <p className="text-sm text-ink-soft">Write at least {minWords} words.</p>}
    </div>
  );
}
