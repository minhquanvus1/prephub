import type { QuestionContent } from '../../api/schemas';
import { Html } from '../../components/Feedback';
import type { AnswerEntry } from './useAnswers';

type Props = {
  question: QuestionContent;
  entry: AnswerEntry | undefined;
  onChange: (patch: Partial<AnswerEntry>) => void;
};

export default function QuestionBlock({ question, entry, onChange }: Props) {
  const answer = entry?.answer ?? [];
  const flagged = entry?.flagged ?? false;
  const name = `q-${question.id}`;

  return (
    <div id={name} className="scroll-mt-24 rounded-xl border border-transparent p-3 transition hover:border-ink/10">
      <div className="mb-2 flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-paper">
          {question.number}
        </span>
        <Html html={question.promptHtml} className="flex-1 leading-relaxed" />
        <button
          type="button"
          onClick={() => onChange({ flagged: !flagged })}
          className={`flex h-9 w-9 shrink-0 items-center justify-center text-lg ${flagged ? 'text-warn' : 'text-ink/20 hover:text-ink/50'}`}
          aria-pressed={flagged}
          aria-label={flagged ? 'Remove flag' : 'Flag for review'}
          title={flagged ? 'Remove flag' : 'Flag for review'}
        >
          ⚑
        </button>
      </div>

      <div className="sm:pl-10">
        {question.type === 'FILL_BLANK' ? (
          <input
            className="input w-full sm:max-w-xs"
            value={answer[0] ?? ''}
            onChange={(e) => onChange({ answer: e.target.value ? [e.target.value] : [] })}
            aria-label={`Answer for question ${question.number}`}
            autoComplete="off"
            spellCheck={false}
          />
        ) : (
          <div className="space-y-1.5" role={question.type === 'SINGLE_CHOICE' ? 'radiogroup' : 'group'}>
            {question.options.map((opt) => {
              const checked = answer.includes(opt.key);
              const multi = question.type === 'MULTI_CHOICE';
              return (
                <label
                  key={opt.key}
                  className={`flex min-h-[44px] cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition ${
                    checked ? 'border-ink bg-ink/5' : 'border-ink/10 hover:border-ink/30'
                  }`}
                >
                  <input
                    type={multi ? 'checkbox' : 'radio'}
                    name={name}
                    className="mt-0.5 accent-accent"
                    checked={checked}
                    onChange={() =>
                      onChange({
                        answer: multi
                          ? checked
                            ? answer.filter((k) => k !== opt.key)
                            : [...answer, opt.key]
                          : [opt.key],
                      })
                    }
                  />
                  {/* True/False/Not Given options use the label as key, so don't repeat it. */}
                  {opt.key !== opt.text && <span className="font-semibold">{opt.key}</span>}
                  <span>{opt.text}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
