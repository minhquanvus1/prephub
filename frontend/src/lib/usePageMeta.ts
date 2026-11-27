import { useEffect } from 'react';

const SITE = 'GoIELTS';

function setTag(selector: string, create: () => HTMLElement, apply: (el: HTMLElement) => void) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  apply(el);
}

/**
 * Keeps the title, description, canonical URL and social-preview tags in step with the page while the user
 * navigates inside the app. (The first load already has them from the server, for search engines.)
 */
export function usePageMeta(title: string | undefined, description?: string | null) {
  useEffect(() => {
    if (!title) return;
    const full = `${title} | ${SITE}`;
    document.title = full;
    const url = location.origin + location.pathname;
    setTag('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), (el) => el.setAttribute('href', url));
    setTag('meta[property="og:title"]', () => {
      const m = document.createElement('meta');
      m.setAttribute('property', 'og:title');
      return m;
    }, (el) => el.setAttribute('content', full));
    setTag('meta[property="og:url"]', () => {
      const m = document.createElement('meta');
      m.setAttribute('property', 'og:url');
      return m;
    }, (el) => el.setAttribute('content', url));
    if (description) {
      const d = description.slice(0, 160);
      setTag('meta[name="description"]', () => Object.assign(document.createElement('meta'), { name: 'description' }), (el) => el.setAttribute('content', d));
      setTag('meta[property="og:description"]', () => {
        const m = document.createElement('meta');
        m.setAttribute('property', 'og:description');
        return m;
      }, (el) => el.setAttribute('content', d));
    }
  }, [title, description]);
}
