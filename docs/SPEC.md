# GoIELTS — MVP Spec

An online exam-prep site for IELTS and TOEIC, in the style of study4.com. Learners pick a practice test, take it in a timed exam room, get scored automatically, and review their mistakes.

> **Content rule:** never copy test questions or audio from study4, Cambridge, ETS or any other publisher. They are copyrighted. Use tests you write yourself, AI-drafted tests you review, or content you have a license for.

---

## 1. Goals

**MVP goals**
- A learner can sign up, browse tests, take a full Listening or Reading test, and see a score plus a review with explanations.
- Answers are saved while the learner works, so a refresh or dropped connection loses nothing.
- An admin can add tests by uploading JSON. There is no admin editor UI yet.

**Not in the MVP:** Writing and Speaking scoring, community/Q&A, courses, payments, dictionary, mobile app.

## 2. Roles

| Role | Can |
|---|---|
| Guest | Browse the test library, view test details |
| Learner | Everything a guest can, plus take tests, see results and history |
| Admin | Everything a learner can, plus import, publish and unpublish tests |

## 3. Features and acceptance criteria

### 3.1 Auth
- Sign up and log in with email and password. Passwords are hashed with BCrypt.
- The backend issues a JWT access token (15 min) and a refresh token (7 days, stored in an httpOnly cookie).
- **Done when:** a protected endpoint returns 401 without a token and 200 with a valid one, and a refresh issues a new access token.

### 3.2 Test library
- Filter by exam type (IELTS / TOEIC), skill (Listening / Reading) and tag. Search by title.
- Each card shows title, exam type, duration, number of questions, and how many times the test has been taken.
- Results are paginated, 12 per page.
- **Done when:** the filters combine (AND), the URL reflects the filter state, and the list loads in under 300 ms with 1,000 tests (served from cache).

### 3.3 Test detail
- Shows description, sections, duration and question count.
- A logged-in learner also sees their past attempts at this test.
- Two buttons: **Full test** (all sections, real time limit) and **Practice** (choose sections, optional time limit).

### 3.4 Exam room (the core screen)
- **Layout:** the passage or audio player on the left, questions on the right, and a question palette showing answered, unanswered and flagged questions.
- **Timer:** counts down from the attempt's server-side `expiresAt`, not the client clock. When it reaches zero, the test is submitted automatically.
- **Listening:** the audio plays once in Full-test mode (no seeking). In Practice mode it can be replayed and seeked.
- **Autosave:** answers are sent to the server every 10 seconds and on every section change (debounced, sending only changed answers).
- **Resume:** reopening an in-progress attempt restores the answers and the remaining time.
- Learners can flag a question for review and highlight text in the passage. Highlights stay in local storage only.
- **Done when:** after a refresh mid-test, every answer and the remaining time are restored. Submitting twice creates only one result (the endpoint is idempotent).

### 3.5 Question types

| Type | UI | Grading |
|---|---|---|
| `SINGLE_CHOICE` | Radio buttons (also used for True/False/Not Given and matching) | Exact option key |
| `MULTI_CHOICE` | Checkboxes, "choose N" | Set equality; each correct option counts as 1 question if the test says so |
| `FILL_BLANK` | Text input | Trim, case-insensitive, collapse spaces; match any value in `acceptedAnswers` |

### 3.6 Scoring and results
- Raw score = number of correct answers per section and in total.
- Raw scores convert to a scaled score using a **lookup table stored in the DB** (`score_scales`), one table per exam type and skill:
  - IELTS: 0–40 correct → band 0–9.
  - TOEIC: 0–100 correct → 5–495 per part.
  - Seed the tables with the commonly published approximate values, and label them "estimated" in the UI.
- The result page shows the scaled score, correct/incorrect/skipped counts, time spent, accuracy by question type, and each question with the learner's answer, the correct answer and an explanation.

### 3.7 History and stats
- **My results:** all attempts with date, test, score and time spent.
- **Stats:** a score trend over time per skill, and accuracy by question type.

### 3.8 Admin import
- `POST /api/admin/exams/import` accepts one exam as JSON (schema in §6) and validates it fully before saving.
- Audio files are uploaded to S3/MinIO, and the exam JSON references them by key.
- Tests start as `DRAFT` and become visible only once `PUBLISHED`.

## 4. Architecture

```
React SPA (Vite) ──HTTPS──> Ingress ──> Spring Boot API ──> PostgreSQL
                                             │  ├──> Redis (cache: library, exam content)
                                             │  └──> S3 / MinIO (audio, images)  ← served via CDN
                                             └──> @Async / scheduled jobs (stats rollups, expire attempts)
```

- One modular monolith. Packages: `auth`, `exam`, `attempt`, `scoring`, `stats`, `admin`.
- Stateless API, so it scales horizontally on Kubernetes (HPA on CPU).
- Exam content is cached in Redis, because it is read-heavy and rarely changes. Evict the cache on publish.
- Later: move AI grading for Writing and Speaking to a queue with workers (RabbitMQ or Redis Streams).

## 5. Data model

```
users(id, email UNIQUE, password_hash, display_name, role, created_at)

exams(id, slug UNIQUE, title, exam_type[IELTS|TOEIC], skill[LISTENING|READING],
      duration_minutes, description, tags text[], status[DRAFT|PUBLISHED],
      attempt_count, created_at)

sections(id, exam_id FK, position, title, passage_html, audio_key, instructions)

question_groups(id, section_id FK, position, instructions, shared_content_html)
  -- e.g. "Questions 1–5: Complete the table"

questions(id, group_id FK, number, type, prompt_html,
          options jsonb,          -- [{key:"A", text:"..."}]
          correct_answer jsonb,   -- "A" | ["A","C"] | {"acceptedAnswers":["blue","the blue one"]}
          explanation_html)

attempts(id, user_id FK, exam_id FK, mode[FULL|PRACTICE], section_ids bigint[],
         status[IN_PROGRESS|SUBMITTED|EXPIRED], started_at, expires_at, submitted_at,
         correct_count, total_count, scaled_score numeric)
  -- index (user_id, created_at desc)

attempt_answers(attempt_id FK, question_id FK, answer jsonb, flagged bool,
                is_correct bool NULL, updated_at, PRIMARY KEY(attempt_id, question_id))

score_scales(exam_type, skill, raw_min, raw_max, scaled)
```

**Rules**
- Never send `correct_answer` or `explanation_html` to the client before the attempt is submitted.
- Every schema change goes in a new Flyway migration. Never edit an applied one.

## 6. API (REST, JSON, `/api/v1`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/auth/register` | – | |
| POST | `/auth/login` | – | returns `accessToken`, sets refresh cookie |
| POST | `/auth/refresh` | cookie | |
| GET | `/exams?type=&skill=&tag=&q=&page=` | – | paginated |
| GET | `/exams/{slug}` | – | detail, no answers |
| POST | `/exams/{slug}/attempts` | learner | body: `mode`, `sectionIds`, `timeLimitMinutes?` → attempt + content |
| GET | `/attempts/{id}` | owner | in progress: content + saved answers; submitted: result + review |
| PATCH | `/attempts/{id}/answers` | owner | `[{questionId, answer, flagged}]`, rejected after `expiresAt` + 30 s grace |
| POST | `/attempts/{id}/submit` | owner | idempotent |
| GET | `/me/attempts?page=` | learner | history |
| GET | `/me/stats` | learner | trend + accuracy by type |
| POST | `/admin/exams/import` | admin | JSON body |
| POST | `/admin/exams/{id}/publish` | admin | |

- **Errors:** RFC 7807 problem+json.
- **Docs:** OpenAPI via springdoc, at `/swagger-ui`.

## 7. Non-functional requirements
- **Performance:** library and exam detail p95 < 300 ms; answer autosave p95 < 150 ms.
- **Security:** rate-limit login, enforce the ownership check on every attempt endpoint, validate all input with Bean Validation, never log tokens or passwords.
- **Tests:** unit tests for grading and scaling (every question type and edge case), integration tests with Testcontainers (Postgres, Redis) for the attempt lifecycle.
- **Observability:** actuator health and readiness probes, structured JSON logs, Micrometer metrics.

## 8. Build order (one vertical slice at a time)

1. Repo skeleton: backend, frontend, docker-compose (Postgres, Redis, MinIO), CI running the tests.
2. Auth end to end.
3. Exam schema, import endpoint, and 2 seed tests (1 IELTS Reading, 1 TOEIC Reading).
4. Library and detail pages.
5. Exam room for Reading: attempt lifecycle, autosave, timer, submit.
6. Grading, scaling and the result/review page.
7. Listening: audio upload, player rules.
8. History and stats.
9. Kubernetes manifests (Deployment, Service, Ingress, HPA, Secrets), and a deploy to a dev cluster.

## 9. After the MVP
- Writing tasks scored by AI (async job, rubric-based feedback, human review option).
- Speaking: record in the browser, upload, transcribe, then score with AI.
- Community Q&A per question, courses and paywall, vocabulary flashcards (spaced repetition), SEO-friendly test pages (SSR / Next.js), React Native app.
