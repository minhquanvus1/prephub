# GoIELTS clickable prototype

`goielts-prototype.html` is the single-file demo published at the GoIELTS demo link. Open it in a browser to try every screen.
It is the **design reference** for features the real app (backend/ + frontend/) does not have yet:

| In the prototype | What the real app needs |
|---|---|
| Today dashboard, goal band, streak, weak-spot drill | `GET /me/dashboard`; goal stored on the user |
| Mistakes notebook, "retry my mistakes" | `notebook_items` table; attempt with a question subset |
| Practice "show answer after each question" | `POST /attempts/{id}/check` returning one explanation |
| Highlighting, keyboard shortcuts, resizable panes | Frontend only |
| Writing (Task 1/2) and Speaking (Part 2) with AI band feedback | Claude API call from the backend (queued job), speech-to-text for audio, store submissions + feedback |
| Listening read by voices | Real recorded audio files in S3 (prototype uses text-to-speech) |
| AI assistant with tools (find tests, progress, mistakes, drills) | Backend chat endpoint calling the Claude API with tool use, rate-limited per user |
| Dictionary (EN + VI, IPA, saved words) | Dictionary service: licensed data or AI-generated entries cached in Postgres; `user_words` table |
| English / Vietnamese interface | react-i18next with `en.json` / `vi.json` |
| Blog (roadmaps, books, free materials) | Posts table or a headless CMS; SSR for SEO |
| Contact form | `contact_messages` table + admin inbox + email notification |
| Promotions | Promo slots from config; later an ad network if wanted |

In the prototype, accounts and data live in the browser only, and AI features work only when it's opened on claude.ai.
