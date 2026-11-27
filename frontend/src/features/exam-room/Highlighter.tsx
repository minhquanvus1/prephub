import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { lookUp } from '../../lib/lookup';

const COLORS = [
  { id: 'yellow', label: 'Yellow', swatch: 'bg-yellow-300' },
  { id: 'green', label: 'Green', swatch: 'bg-emerald-300' },
  { id: 'blue', label: 'Blue', swatch: 'bg-sky-300' },
  { id: 'pink', label: 'Pink', swatch: 'bg-pink-300' },
  { id: 'underline', label: 'Underline', swatch: 'border-b-2 border-red-500 bg-transparent' },
] as const;

type Toolbar = { x: number; y: number; mark: HTMLElement | null; text: string } | null;

/** Highlights survive switching between sections (kept per section for this visit). */
const saved = new Map<string, string>();

/** Wraps every text node inside the range, so a selection across paragraphs still works. */
function wrapRange(range: Range, color: string) {
  const root = range.commonAncestorContainer;
  const walker = document.createTreeWalker(root.nodeType === Node.TEXT_NODE ? root.parentNode! : root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const n = walker.currentNode as Text;
    if (range.intersectsNode(n) && n.data.trim()) nodes.push(n);
  }
  for (const node of nodes) {
    let target = node;
    const start = node === range.startContainer ? range.startOffset : 0;
    const end = node === range.endContainer ? range.endOffset : node.length;
    if (end <= start) continue;
    if (end < target.length) target.splitText(end);
    if (start > 0) target = target.splitText(start);
    const mark = document.createElement('mark');
    mark.className = `hl hl-${color}`;
    target.parentNode!.insertBefore(mark, target);
    mark.appendChild(target);
  }
}

function unwrap(mark: HTMLElement) {
  const parent = mark.parentNode!;
  while (mark.firstChild) parent.insertBefore(mark.firstChild, mark);
  parent.removeChild(mark);
  parent.normalize();
}

/**
 * Passage HTML with study4-style highlighting: select text → pick a colour, underline, or look the word up.
 * Click a highlight to remove it.
 */
export default function Highlighter({
  html,
  storeKey,
  className,
  allowLookup,
}: {
  html: string;
  storeKey: string;
  className?: string;
  allowLookup: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [toolbar, setToolbar] = useState<Toolbar>(null);

  // Set the HTML ourselves (not via React) so highlights added to the DOM are kept.
  useLayoutEffect(() => {
    if (ref.current) ref.current.innerHTML = saved.get(storeKey) ?? html;
  }, [html, storeKey]);

  const persist = () => {
    if (ref.current) saved.set(storeKey, ref.current.innerHTML);
  };

  useEffect(() => {
    const hide = (e: Event) => {
      if (!(e.target as HTMLElement).closest?.('[data-hl-toolbar]')) setToolbar(null);
    };
    const close = () => setToolbar(null);
    document.addEventListener('scroll', close, true);
    document.addEventListener('mousedown', hide);
    return () => {
      document.removeEventListener('scroll', close, true);
      document.removeEventListener('mousedown', hide);
    };
  }, []);

  const onPointerUp = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    const mark = target.closest('mark.hl') as HTMLElement | null;
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? '';
    if (sel && text && ref.current?.contains(sel.anchorNode)) {
      const rect = sel.getRangeAt(0).getBoundingClientRect();
      setToolbar({ x: rect.left + rect.width / 2, y: rect.top, mark: null, text });
    } else if (mark) {
      const rect = mark.getBoundingClientRect();
      setToolbar({ x: rect.left + rect.width / 2, y: rect.top, mark, text: mark.textContent ?? '' });
    }
  };

  const apply = (color: string) => {
    const sel = window.getSelection();
    if (toolbar?.mark) {
      toolbar.mark.className = `hl hl-${color}`;
    } else if (sel && sel.rangeCount) {
      wrapRange(sel.getRangeAt(0), color);
      sel.removeAllRanges();
    }
    persist();
    setToolbar(null);
  };

  const remove = () => {
    if (toolbar?.mark) unwrap(toolbar.mark);
    persist();
    setToolbar(null);
  };

  const clearAll = () => {
    ref.current?.querySelectorAll('mark.hl').forEach((m) => unwrap(m as HTMLElement));
    persist();
    setToolbar(null);
  };

  const singleWord = toolbar && /^[A-Za-z'-]{2,30}$/.test(toolbar.text);

  return (
    <>
      <div ref={ref} className={className} onPointerUp={onPointerUp} />
      {toolbar && (
        <div
          data-hl-toolbar
          className="fixed z-30 flex -translate-x-1/2 -translate-y-full items-center gap-1 rounded-xl border border-ink/10 bg-card p-1.5 shadow-xl"
          style={{ left: Math.min(Math.max(toolbar.x, 150), window.innerWidth - 150), top: Math.max(toolbar.y - 8, 56) }}
          role="toolbar"
          aria-label="Highlight"
        >
          {COLORS.map((c) => (
            <button
              key={c.id}
              onClick={() => apply(c.id)}
              className={`h-7 w-7 rounded-full ${c.swatch} ring-1 ring-ink/10 transition hover:scale-110`}
              title={c.label}
              aria-label={c.label}
            >
              {c.id === 'underline' && <span className="text-xs font-bold text-red-600">U</span>}
            </button>
          ))}
          {allowLookup && singleWord && (
            <button className="ml-1 rounded-lg px-2 py-1 text-xs font-semibold hover:bg-ink/5" onClick={() => (lookUp(toolbar.text), setToolbar(null))}>
              🔎 Look up
            </button>
          )}
          {toolbar.mark ? (
            <button className="rounded-lg px-2 py-1 text-xs font-semibold text-accent hover:bg-accent/10" onClick={remove}>
              Remove
            </button>
          ) : (
            <button className="rounded-lg px-2 py-1 text-xs text-ink-soft hover:bg-ink/5" onClick={clearAll} title="Remove all highlights">
              Clear all
            </button>
          )}
        </div>
      )}
    </>
  );
}
