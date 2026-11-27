import { useCallback, useEffect, useRef, useState } from 'react';
import { attemptApi } from '../../api/endpoints';
import type { AttemptView } from '../../api/schemas';

export type AnswerEntry = { answer: string[]; flagged: boolean };
export type SaveState = 'saved' | 'saving' | 'error';

const AUTOSAVE_MS = 10_000;
const MAX_BACKOFF_MS = 60_000;
const EMPTY: AnswerEntry = { answer: [], flagged: false };

/**
 * Local answer state plus autosave. Only questions changed since the last save are sent.
 * Saves are serialised, and a failed save puts its questions back in the queue for the next try.
 */
export function useAnswers(attemptId: number, initial: AttemptView['answers']) {
  const [entries, setEntries] = useState<Record<number, AnswerEntry>>(() =>
    Object.fromEntries(initial.map((a) => [a.questionId, { answer: a.answer, flagged: a.flagged }])),
  );
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const entriesRef = useRef(entries);
  const dirty = useRef(new Set<number>());
  const inflight = useRef<Promise<void> | null>(null);

  const update = useCallback((questionId: number, patch: Partial<AnswerEntry>) => {
    dirty.current.add(questionId);
    setEntries((prev) => {
      const next = { ...prev, [questionId]: { ...(prev[questionId] ?? EMPTY), ...patch } };
      entriesRef.current = next; // keep the ref current so an immediate flush sends the latest value
      return next;
    });
    setSaveState('saving');
  }, []);

  const flush = useCallback(async (): Promise<void> => {
    if (inflight.current) await inflight.current;
    if (dirty.current.size === 0) {
      setSaveState('saved');
      return;
    }
    const ids = [...dirty.current];
    dirty.current.clear();
    const payload = ids.map((id) => ({ questionId: id, ...(entriesRef.current[id] ?? EMPTY) }));

    const request = attemptApi
      .saveAnswers(attemptId, payload)
      .then(() => setSaveState(dirty.current.size > 0 ? 'saving' : 'saved'))
      .catch((err) => {
        ids.forEach((id) => dirty.current.add(id));
        setSaveState('error');
        throw err;
      })
      .finally(() => {
        inflight.current = null;
      });
    inflight.current = request.catch(() => undefined);
    return request;
  }, [attemptId]);

  useEffect(() => {
    // Random jitter (8-12 s) so thousands of open tabs don't all save in the same second,
    // and exponential backoff (up to 60 s) when the server is struggling.
    let timer: ReturnType<typeof setTimeout>;
    let delay = AUTOSAVE_MS;
    let stopped = false;
    const schedule = () => {
      if (stopped) return;
      timer = setTimeout(async () => {
        try {
          await flush();
          delay = AUTOSAVE_MS;
        } catch {
          delay = Math.min(delay * 2, MAX_BACKOFF_MS);
        }
        schedule();
      }, delay * (0.8 + Math.random() * 0.4));
    };
    schedule();
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  return { entries, update, flush, saveState };
}
