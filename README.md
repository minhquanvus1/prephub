# GoIELTS

(Code name in packages and Kubernetes resources: `prephub`.)

An IELTS / TOEIC practice-test platform in the style of study4.com: browse tests, take them in a timed exam room, get scored instantly, and review every answer.

**Stack:** React 18 + TypeScript (Vite, TanStack Query, Tailwind) · Java 21 + Spring Boot 3 (Gradle) · PostgreSQL 16 · Redis 7 · S3/MinIO · Docker · Kubernetes (Kustomize)

> ⚠️ **First run:** this code was written in an environment that couldn't download Java or npm packages, so it has **not been compiled or run yet**. Expect a few small fixes. The fastest way is to open the repo in Claude Code and say: *"Get `./gradlew build` and the frontend build passing, then run the app and fix anything broken."*

## Run it on Windows (one click)

Needs Docker Desktop and Node.js. Java 21 is downloaded automatically by Gradle.

1. Open Docker Desktop and wait for "Engine running".
2. Double-click **`start-all.bat`**. It starts Postgres (port 5433) and Redis in Docker, then opens two windows: backend and frontend.
3. First run takes about 10 minutes (downloads). When the backend window shows `Started PrepHubApplication`, open **http://localhost:5173**.
4. Log in as admin: `admin@goielts.local` / `admin12345`, or sign up as a learner.

Other scripts: `start-backend.bat`, `start-frontend.bat` (restart one side), `stop-all.bat` (stop Docker services), `check-setup.bat` (what's installed). Logs are written to `logs/`.

If a download fails with "Remote host terminated the handshake", it is a network hiccup: run `start-backend.bat` again.

## Quick start

**Option A — everything in Docker**
```bash
docker compose up --build
# app:     http://localhost:3000
# API:     http://localhost:8080/swagger-ui
# admin:   admin@goielts.local / admin12345
```

**Option B — dev mode (hot reload)**
```bash
docker compose up -d postgres redis minio minio-init
cd backend && ./gradlew bootRun            # :8080
cd frontend && pnpm install && pnpm dev    # :5173 (proxies /api to :8080)
```

## Who can do what

| | Guest (not logged in) | Learner | Admin |
|---|---|---|---|
| Browse the test library, search, filter | ✓ | ✓ | ✓ |
| Open a test's detail page | ✓ | ✓ | ✓ |
| Start a test, save answers, submit | — (asked to log in) | ✓ | ✓ |
| See results, review, "My results" history and stats | — | ✓ (own only) | ✓ (own only) |
| Admin page: import tests, publish / unpublish, see drafts | — | — | ✓ |

**Log in as a learner:** click *Sign up*, enter name, email and a password (8+ characters). Every new account is a learner.

**Log in as admin:** the first start creates one admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (local default `admin@goielts.local` / `admin12345`). After logging in, an **Admin** link appears in the menu (`/admin`). On a real server, set `ADMIN_PASSWORD` to a strong secret before the first start.

**Make another user an admin** (they need to log out and back in):
```bash
docker compose exec postgres psql -U prephub -c "update users set role='ADMIN' where email='someone@example.com';"
```

## What's built

| Area | Details |
|---|---|
| Auth | Register / login, JWT access token (15 min, in memory) + refresh token (7 days, httpOnly cookie), silent refresh on 401 |
| Test library | Filter by exam type, skill and tag; search; pagination; filters kept in the URL |
| Test detail | Sections, Full test or Practice mode (choose sections, optional time limit), your past attempts |
| Exam room | Passage/audio on the left, questions on the right, question palette, flag for review, server-clock timer, autosave every 10 s (+ on section change and tab hide), resume after refresh, auto-submit at 0:00 |
| Question types | Single choice (incl. True/False/Not Given), multiple choice, fill in the blank |
| Grading | Pure `Grader` class + DB-driven conversion tables (estimated IELTS bands, TOEIC 5–495). Short tests are normalised to full-test length |
| Results | Estimated score, correct/wrong/skipped, time, accuracy by question type, per-question review with explanations |
| History & stats | All attempts, accuracy trend chart, accuracy by question type |
| Admin | `POST /api/v1/admin/exams/import` (JSON) + publish/unpublish. Seeder loads 2 original sample tests |
| Background job | Grades attempts whose timer expired while the tab was closed (safe with multiple replicas: row locks) |
| Infra | Dockerfiles, docker-compose (Postgres, Redis, MinIO), Kubernetes base + dev/prod overlays (Deployments, StatefulSet, HPA, Ingress), GitHub Actions CI |

**Not built yet:** audio upload endpoint (put files in MinIO and reference them by `audioKey`), Testcontainers integration tests, login rate limiting, passage highlighting, Writing/Speaking, community, payments. See `docs/SPEC.md` §8–9.

## Architecture

```
Browser (React SPA)
   │  /api/v1/*  (Bearer JWT)
   ▼
Ingress ──► frontend (nginx, static files)
   └──────► backend (Spring Boot, stateless, HPA 2–10 pods)
                ├── PostgreSQL   users, exams, questions, attempts, answers, score tables
                ├── Redis        cache of exam content (read on every attempt)
                └── S3 / MinIO   listening audio, served to the browser via CDN
```

Backend packages (by feature): `auth`, `exam`, `attempt`, `scoring`, `stats`, `admin`, `config`, `common`.

Key rules:
- Correct answers and explanations are **never** sent before an attempt is submitted (`AttemptView.result` is null while in progress).
- Every attempt endpoint checks ownership and returns 404 for other users' attempts.
- Submit is idempotent and row-locked, so double clicks or a race with the expiry job grade only once.

### How study4.com does it (for reference)
From Study4's public job posts: a Python/Django monolith with Jinja2 server-rendered pages, PostgreSQL, Redis and Celery for background jobs, and a React Native mobile app. PrepHub uses the same shape (one backend, Postgres, Redis, background jobs) in a Java/React stack. If SEO for test pages becomes important, move the public pages to SSR (e.g. Next.js).

## Adding tests

Write a JSON file in the format of `backend/src/main/resources/seed/*.json` and import it as admin:

```bash
TOKEN=$(curl -s -X POST localhost:8080/api/v1/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"admin@goielts.local","password":"admin12345"}' | jq -r .accessToken)
curl -X POST localhost:8080/api/v1/admin/exams/import -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' --data @my-test.json
curl -X POST localhost:8080/api/v1/admin/exams/<id>/publish -H "Authorization: Bearer $TOKEN"
```

Only use content you wrote or have a license for. Don't copy tests or audio from study4, Cambridge, ETS or other publishers.

## Kubernetes

```bash
kubectl create namespace prephub
kubectl -n prephub create secret generic prephub-secrets \
  --from-literal=DB_PASSWORD=change-me \
  --from-literal=JWT_SECRET="$(openssl rand -base64 48)" \
  --from-literal=ADMIN_PASSWORD=change-me
docker build -t prephub-backend:dev backend && docker build -t prephub-frontend:dev frontend
kubectl apply -k k8s/overlays/dev
# with ingress-nginx installed, map goielts.com to the ingress IP in /etc/hosts for local testing
```

For production, use a managed Postgres instead of the StatefulSet, push images to a registry, and set them in `k8s/overlays/prod`.

## Scaling, deploying, domain

- `docs/SCALING.md`: what's done for high traffic, capacity math, next steps. Load test: `k6 run loadtest/exam-flow.js`
- `docs/DEPLOY.md`: Kubernetes in Singapore, goielts.com DNS, HTTPS, Google Search Console

## Working on it with Claude Code

`CLAUDE.md` holds the stack, conventions and the Superpowers workflow. `docs/SPEC.md` is the product spec. Start each feature with brainstorming → plan → build one slice at a time.

## Writing, Speaking and the AI assistant

- **Writing & Speaking** tasks live under *Test library → Writing / Speaking*. Answers get a band for each IELTS criterion.
- **AI is optional.** Without a key the app gives rule-based feedback (length, vocabulary range, sentence variety, linking words; capped at 7.0) and the chat assistant answers common questions from a built-in FAQ.
- To switch on full AI feedback and chat, set `ANTHROPIC_API_KEY` before starting the backend (in `start-backend.bat`, remove `REM` from the `set ANTHROPIC_API_KEY=` line). Optional: `AI_MODEL` (default `claude-sonnet-5-5`) and `AI_CHAT_PER_MINUTE` (default 12 per user/IP).
- **Listening** tests without a recording use a script that the browser reads aloud (`audioScript` in the exam JSON; lines like `Librarian: Good morning…` get different voices).

## Google AdSense

The site has three ad spaces (home page, test library, test detail page). Until AdSense is set up they show GoIELTS promotions.

1. Deploy the site on its real domain (AdSense reviews the live site) with the privacy policy at `/privacy` reachable from the footer.
2. Sign up at https://adsense.google.com with your Google account, add your domain, and fill in payment/tax details.
3. Put your publisher id in `frontend/.env.local` (local) or pass it as a Docker build arg: `VITE_ADSENSE_CLIENT=ca-pub-…`.
   The build then adds AdSense's verification meta tag and script to every page and publishes `/ads.txt` — click **Verify** in AdSense.
4. After Google approves the site, create three Display ad units and set `VITE_ADSENSE_SLOT_HOME`, `VITE_ADSENSE_SLOT_LIBRARY`, `VITE_ADSENSE_SLOT_DETAIL`.
5. In AdSense → Privacy & messaging, turn on the consent message for EEA/UK visitors (Google requires it there).

Ads never appear inside the exam room or Writing/Speaking workspace.
