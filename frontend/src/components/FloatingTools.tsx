import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { aiApi } from '../api/endpoints';
import type { ChatMessage } from '../api/schemas';
import { ApiError } from '../api/client';
import { ASK_EVENT, LOOKUP_EVENT } from '../lib/lookup';

type Panel = 'dict' | 'chat' | null;

/**
 * Right-hand rail on every page: dictionary, study assistant, back-to-top.
 * In the exam room the rail is hidden; the dictionary still opens from a passage highlight (practice mode).
 */
export default function FloatingTools() {
  const [panel, setPanel] = useState<Panel>(null);
  const [word, setWord] = useState('');
  const [question, setQuestion] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);
  const { pathname } = useLocation();
  const inExam = /^\/attempts\/\d+$/.test(pathname) || /^\/practice\/[^/]+\/do$/.test(pathname);

  useEffect(() => {
    const onLookup = (e: Event) => {
      setWord((e as CustomEvent<string>).detail);
      setPanel('dict');
    };
    const onAsk = (e: Event) => {
      setQuestion((e as CustomEvent<string>).detail);
      setPanel('chat');
    };
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener(LOOKUP_EVENT, onLookup);
    window.addEventListener(ASK_EVENT, onAsk);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener(LOOKUP_EVENT, onLookup);
      window.removeEventListener(ASK_EVENT, onAsk);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (inExam && panel === 'chat') setPanel(null);
  }, [inExam, panel]);

  return (
    <>
      {!inExam && (
        <div className="fixed bottom-4 right-3 z-40 flex flex-col items-end gap-2 sm:bottom-6 sm:right-5">
          {showTop && (
            <RailButton label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              ↑
            </RailButton>
          )}
          <RailButton label="Dictionary" active={panel === 'dict'} onClick={() => setPanel(panel === 'dict' ? null : 'dict')}>
            📖
          </RailButton>
          <button
            onClick={() => setPanel(panel === 'chat' ? null : 'chat')}
            className={`group flex h-14 items-center gap-2 rounded-full pl-4 pr-5 font-semibold text-white shadow-xl transition hover:-translate-y-0.5 ${
              panel === 'chat' ? 'bg-ink' : 'bg-accent'
            }`}
            aria-label="Ask the study assistant"
            aria-expanded={panel === 'chat'}
          >
            <span className="text-xl">{panel === 'chat' ? '✕' : '💬'}</span>
            <span className="hidden text-sm sm:inline">{panel === 'chat' ? 'Close' : 'Ask GoIELTS AI'}</span>
          </button>
        </div>
      )}
      {panel === 'dict' && <DictionaryPanel initial={word} onClose={() => setPanel(null)} />}
      {panel === 'chat' && !inExam && <ChatPanel initialQuestion={question} onConsumed={() => setQuestion(null)} onClose={() => setPanel(null)} />}
    </>
  );
}

function RailButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-12 w-12 items-center justify-center rounded-full border text-lg shadow-lg transition hover:-translate-y-0.5 ${
        active ? 'border-ink bg-ink text-paper' : 'border-ink/10 bg-card'
      }`}
    >
      {children}
    </button>
  );
}

function PanelShell({ title, onClose, children }: { title: React.ReactNode; onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="animate-rise fixed inset-x-2 bottom-2 z-50 flex max-h-[80dvh] flex-col overflow-hidden rounded-2xl border border-ink/10 bg-card shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-5 sm:w-[400px] sm:max-h-[min(640px,75dvh)]"
      role="dialog"
      aria-label={typeof title === 'string' ? title : undefined}
    >
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
        <div className="font-display text-lg font-semibold">{title}</div>
        <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-ink/5" aria-label="Close">
          ✕
        </button>
      </div>
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ dictionary

type DictEntry = {
  word: string;
  phonetic?: string;
  phonetics?: { text?: string; audio?: string }[];
  meanings: { partOfSpeech: string; definitions: { definition: string; example?: string }[]; synonyms?: string[] }[];
};

function DictionaryPanel({ initial, onClose }: { initial: string; onClose: () => void }) {
  const [query, setQuery] = useState(initial);
  const [result, setResult] = useState<{ word: string; entries: DictEntry[] | null; error?: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const search = async (w: string) => {
    const word = w.trim().toLowerCase();
    if (!word) return;
    setLoading(true);
    try {
      const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
      if (res.status === 404) setResult({ word, entries: null, error: 'No definition found. Check the spelling, or try the links below.' });
      else if (!res.ok) throw new Error();
      else setResult({ word, entries: (await res.json()) as DictEntry[] });
    } catch {
      setResult({ word, entries: null, error: "The dictionary couldn't be reached. Try the links below." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setQuery(initial);
    if (initial) search(initial);
  }, [initial]);

  const audio = result?.entries?.flatMap((e) => e.phonetics ?? []).find((p) => p.audio)?.audio;
  const phonetic = result?.entries?.[0]?.phonetic ?? result?.entries?.flatMap((e) => e.phonetics ?? []).find((p) => p.text)?.text;
  const w = encodeURIComponent(result?.word ?? query.trim().toLowerCase());

  return (
    <PanelShell title="📖 Dictionary" onClose={onClose}>
      <form
        className="flex gap-2 border-b border-ink/10 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          search(query);
        }}
      >
        <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type an English word…" autoFocus aria-label="Word" />
        <button className="btn-primary" disabled={loading}>
          {loading ? '…' : 'Look up'}
        </button>
      </form>
      <div className="flex-1 overflow-y-auto p-4 text-sm">
        {!result && !loading && <p className="text-ink-soft">Look up meanings, pronunciation and examples. Tip: in a Reading practice test, select a word in the passage and press 🔎.</p>}
        {result && (
          <>
            <div className="flex items-baseline gap-3">
              <h3 className="text-2xl font-bold">{result.word}</h3>
              {phonetic && <span className="font-mono text-ink-soft">{phonetic}</span>}
              {(audio || 'speechSynthesis' in window) && (
                <button
                  className="rounded-full bg-ink/5 px-2 py-1 text-xs font-semibold hover:bg-ink/10"
                  onClick={() => {
                    if (audio) new Audio(audio).play().catch(() => undefined);
                    else speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(result.word), { lang: 'en-GB' }));
                  }}
                  aria-label="Play pronunciation"
                >
                  🔊 Listen
                </button>
              )}
            </div>
            {result.error && <p className="mt-3 text-ink-soft">{result.error}</p>}
            {result.entries?.flatMap((e) => e.meanings).slice(0, 5).map((m, i) => (
              <div key={i} className="mt-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-accent">{m.partOfSpeech}</div>
                <ol className="mt-1 list-decimal space-y-1.5 pl-5">
                  {m.definitions.slice(0, 3).map((d, j) => (
                    <li key={j}>
                      {d.definition}
                      {d.example && <div className="mt-0.5 italic text-ink-soft">“{d.example}”</div>}
                    </li>
                  ))}
                </ol>
                {!!m.synonyms?.length && <div className="mt-1 text-xs text-ink-soft">Synonyms: {m.synonyms.slice(0, 6).join(', ')}</div>}
              </div>
            ))}
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2 border-t border-ink/10 p-3 text-xs">
        <span className="text-ink-faint">Open in:</span>
        <a className="font-semibold text-accent hover:underline" target="_blank" rel="noopener noreferrer" href={`https://dictionary.cambridge.org/dictionary/english-vietnamese/${w}`}>
          Cambridge Anh–Việt
        </a>
        <a className="font-semibold text-accent hover:underline" target="_blank" rel="noopener noreferrer" href={`https://www.oxfordlearnersdictionaries.com/definition/english/${w}`}>
          Oxford Learner's
        </a>
        <a className="font-semibold text-accent hover:underline" target="_blank" rel="noopener noreferrer" href={`https://dictionary.cambridge.org/dictionary/english/${w}`}>
          Cambridge
        </a>
      </div>
    </PanelShell>
  );
}

// ------------------------------------------------------------------ assistant

const STORE = 'goielts-chat';
const SUGGESTIONS = [
  'How can I improve my IELTS Listening?',
  'Give me a 4-week plan for band 6.5',
  'What is the difference between FALSE and NOT GIVEN?',
  'Làm sao để viết Task 2 tốt hơn?',
];

function ChatPanel({ initialQuestion, onConsumed, onClose }: { initialQuestion: string | null; onConsumed: () => void; onClose: () => void }) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(STORE) ?? '[]') as ChatMessage[];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiOff, setAiOff] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
    bottom.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || sending) return;
    const next: ChatMessage[] = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setSending(true);
    setError(null);
    try {
      const reply = await aiApi.chat(next.slice(-12));
      setAiOff(!reply.ai);
      setMessages([...next, { role: 'assistant', content: reply.reply }]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'The assistant is unavailable right now. Please try again.');
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialQuestion) {
      send(initialQuestion);
      onConsumed();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  return (
    <PanelShell
      title={
        <span className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-base text-white">G</span>
          GoIELTS assistant
        </span>
      }
      onClose={onClose}
    >
      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="text-ink-soft">
              Hi! Ask me anything about IELTS or TOEIC: tips for each skill, grammar, vocabulary, or a study plan. Bạn có thể hỏi bằng tiếng Việt.
            </p>
            <div className="mt-3 flex flex-col gap-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} className="rounded-xl border border-ink/10 px-3 py-2 text-left hover:border-accent hover:text-accent" onClick={() => send(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                m.role === 'user' ? 'rounded-br-md bg-ink text-paper' : 'rounded-bl-md bg-paper-deep'
              }`}
            >
              {m.content}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex gap-1 px-2" aria-label="Assistant is typing">
            {[0, 1, 2].map((d) => (
              <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-ink/30" style={{ animationDelay: `${d * 0.15}s` }} />
            ))}
          </div>
        )}
        {error && <p className="rounded-lg bg-accent/10 px-3 py-2 text-accent-dark">{error}</p>}
        <div ref={bottom} />
      </div>
      {aiOff && <p className="border-t border-ink/10 px-4 py-1.5 text-[11px] text-ink-faint">Quick answers mode: full AI isn't switched on for this server.</p>}
      <form
        className="flex gap-2 border-t border-ink/10 p-3"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input className="input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask a question…" aria-label="Your question" maxLength={2000} />
        <button className="btn-primary" disabled={sending || !input.trim()} aria-label="Send">
          ➤
        </button>
        {messages.length > 0 && (
          <button type="button" className="btn-ghost px-3" onClick={() => setMessages([])} title="New conversation" aria-label="New conversation">
            ↺
          </button>
        )}
      </form>
    </PanelShell>
  );
}
