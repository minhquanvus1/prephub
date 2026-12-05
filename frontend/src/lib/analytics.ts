/**
 * Google Analytics 4, loaded only after the visitor accepts cookies (Vietnam Decree 13/2023, GDPR).
 * Page views of the single-page app are recorded by GA4's enhanced measurement (history changes).
 */
export const GA_ID = (import.meta.env.VITE_GA_ID as string | undefined) || 'G-SHRYFYHE2L';
const KEY = 'goielts-consent';
export type Consent = 'granted' | 'denied';

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

let loaded = false;
function loadGa() {
  if (loaded || !GA_ID.startsWith('G-') || GA_ID === 'G-PLACEHOLDER') return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

export function setConsent(c: Consent) {
  try {
    localStorage.setItem(KEY, c);
  } catch {
    // this visit only
  }
  if (c === 'granted') loadGa();
}

/** Call once at start-up: loads GA for visitors who already accepted. */
export function initAnalytics() {
  if (readConsent() === 'granted') loadGa();
}

/** Record a key action (sign_up, login, test_start, test_complete…). No-op until GA is loaded. */
export function track(event: string, params?: Record<string, unknown>) {
  window.gtag?.('event', event, params ?? {});
}
