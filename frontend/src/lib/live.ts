import { useEffect, useRef, useState } from 'react';
import { getAccessToken, refreshSession } from '../api/client';

/**
 * One WebSocket per tab, shared by everything live (notifications, classroom games).
 * Reconnects with backoff, re-authenticates on every connect, and replays "resume" messages
 * (e.g. rejoin a game) so a phone that drops Wi-Fi for a moment carries on where it was.
 */
export type LiveMessage = { type: string; [key: string]: unknown };
type Listener = (m: LiveMessage) => void;

class LiveSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<(open: boolean) => void>();
  private resume = new Map<string, LiveMessage>();
  private queue: LiveMessage[] = [];
  private attempts = 0;
  private ping: ReturnType<typeof setInterval> | null = null;
  open = false;

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      this.setOpen(true);
      this.authenticate();
      this.resume.forEach((m) => this.raw(m));
      this.queue.splice(0).forEach((m) => this.raw(m));
      this.ping = setInterval(() => this.raw({ type: 'ping' }), 25_000);
    };
    ws.onmessage = (e) => {
      try {
        const m = JSON.parse(e.data) as LiveMessage;
        if (m.type === 'auth-failed') {
          // Access tokens last 15 minutes: refresh once and try again.
          refreshSession().then((a) => {
            if (!a) return;
            this.authenticate();
            this.resume.forEach((r) => this.raw(r));
          });
        }
        this.listeners.forEach((l) => l(m));
      } catch {
        // ignore malformed frames
      }
    };
    ws.onclose = () => {
      this.setOpen(false);
      if (this.ping) clearInterval(this.ping);
      this.ws = null;
      const delay = Math.min(15_000, 500 * 2 ** this.attempts++) + Math.random() * 500;
      setTimeout(() => this.connect(), delay);
    };
  }

  authenticate() {
    const token = getAccessToken();
    if (token) this.raw({ type: 'auth', token });
  }

  send(m: LiveMessage) {
    this.connect();
    if (this.open) this.raw(m);
    else this.queue.push(m);
  }

  /** Messages re-sent after every reconnect (keyed so a newer one replaces the older). */
  setResume(key: string, m: LiveMessage | null) {
    if (m) this.resume.set(key, m);
    else this.resume.delete(key);
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    this.connect();
    return () => {
      this.listeners.delete(l);
    };
  }

  onStatus(l: (open: boolean) => void) {
    this.statusListeners.add(l);
    l(this.open);
    return () => {
      this.statusListeners.delete(l);
    };
  }

  private raw(m: LiveMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m));
  }

  private setOpen(v: boolean) {
    this.open = v;
    this.statusListeners.forEach((l) => l(v));
  }
}

export const live = new LiveSocket();

/** Calls `handler` for every message of the given types. The handler can change between renders. */
export function useLive(types: string[], handler: (m: LiveMessage) => void) {
  const ref = useRef(handler);
  ref.current = handler;
  const key = types.join(',');
  useEffect(() => {
    const wanted = new Set(key.split(','));
    return live.subscribe((m) => wanted.has(m.type) && ref.current(m));
  }, [key]);
}

export function useLiveStatus() {
  const [open, setOpen] = useState(live.open);
  useEffect(() => live.onStatus(setOpen), []);
  return open;
}
