import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Google AdSense wiring, driven by VITE_ADSENSE_CLIENT (ca-pub-XXXXXXXXXXXXXXXX):
 * - adds the AdSense "site verification" meta tag and loader script to index.html,
 * - serves /ads.txt (dev) and writes it into the build, which AdSense requires on your domain.
 * With no (or a malformed) id, nothing is added and the ad spaces show GoIELTS promotions.
 */
function adsense(client: string | undefined): Plugin {
  const valid = !!client && /^ca-pub-\d{10,20}$/.test(client);
  if (client && !valid) console.warn(`[adsense] VITE_ADSENSE_CLIENT "${client}" doesn't look like ca-pub-XXXXXXXXXXXXXXXX — ignored`);
  const adsTxt = valid ? `google.com, ${client!.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n` : '';
  return {
    name: 'goielts-adsense',
    transformIndexHtml() {
      if (!valid) return [];
      return [
        { tag: 'meta', attrs: { name: 'google-adsense-account', content: client! }, injectTo: 'head' },
        {
          tag: 'script',
          attrs: { async: true, crossorigin: 'anonymous', src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}` },
          injectTo: 'head',
        },
      ];
    },
    configureServer(server) {
      server.middlewares.use('/ads.txt', (_req, res) => {
        res.setHeader('Content-Type', 'text/plain');
        res.end(adsTxt || '# Set VITE_ADSENSE_CLIENT to publish your ads.txt\n');
      });
    },
    generateBundle() {
      if (valid) this.emitFile({ type: 'asset', fileName: 'ads.txt', source: adsTxt });
    },
  };
}

/**
 * Production builds only: hands the page's <head> tags and main text to nginx Server-Side Includes, which fill them
 * in from the API (/__seo/...) for every request. Google, Facebook and Zalo then see each page's real title,
 * description and content in the HTML; React takes over the page as usual. In `npm run dev` nothing changes.
 */
function seoIncludes(): Plugin {
  return {
    name: 'goielts-seo-ssi',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replace(/<!--seo-head-->[\s\S]*?<!--\/seo-head-->/, '<!--# include virtual="/__seo/head$request_uri" -->')
        .replace('<div id="root"></div>', '<div id="root"><!--# include virtual="/__seo/body$request_uri" --></div>');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    plugins: [react(), seoIncludes(), adsense(env.VITE_ADSENSE_CLIENT?.trim())],
    server: {
      port: 5173,
      // In dev, the API runs on :8080. Same-origin /api keeps the refresh cookie simple.
      // Keep the original Host so the backend builds OAuth redirect URLs on :5173 (same origin as the app).
      proxy: {
        '/api': 'http://localhost:8080',
        // Live games + notifications (WebSocket). Keep the Origin header: the server only accepts our own site.
        '/ws': { target: 'ws://localhost:8080', ws: true, changeOrigin: false },
        '/oauth2': { target: 'http://localhost:8080', changeOrigin: false },
        '/login/oauth2': { target: 'http://localhost:8080', changeOrigin: false },
      },
    },
  };
});
