# CLAUDE.md — GoIELTS (code name: prephub)

An IELTS/TOEIC exam-prep web app. The full product spec is in `docs/SPEC.md`. Read it before planning any feature.

## Stack
- **Backend:** Java 21, Spring Boot 3.x, Spring Web, Spring Data JPA, Spring Security (JWT via oauth2-resource-server + Nimbus), Flyway, PostgreSQL 16, Redis 7, springdoc-openapi. Build with Gradle (Kotlin DSL) via the wrapper: always use `./gradlew`, never a system `gradle` or `mvn`.
- **Frontend:** React 18, TypeScript (strict), Vite, React Router, TanStack Query, Tailwind CSS, Zod for API response validation. Package manager: pnpm.
- **Storage:** S3-compatible. MinIO locally, S3 or R2 in the cloud.
- **Infra:** Docker, docker-compose for local dev, Kubernetes manifests in `k8s/` (Kustomize: `base/` + `overlays/dev|prod`).

## Repo layout
```
backend/      Spring Boot app  (package root: dev.prephub)
  src/main/java/dev/prephub/{auth,exam,attempt,scoring,stats,admin,common}
  src/main/resources/db/migration   Flyway: V{n}__description.sql
frontend/     Vite React app
  src/{api,components,features/<feature>,pages,lib}
k8s/          Kustomize manifests
docs/         SPEC.md, ADRs (docs/adr/NNN-title.md)
docker-compose.yml
```

## Commands
- Start dependencies: `docker compose up -d postgres redis minio minio-init`
- Run the backend: `cd backend && ./gradlew bootRun` (seeds an admin + 2 sample tests on an empty DB)
- Test the backend: `cd backend && ./gradlew build` (compiles + runs tests)
- Add a dependency: edit `backend/build.gradle.kts`
- Run the frontend: `cd frontend && pnpm dev`
- Check the frontend: `cd frontend && pnpm typecheck && pnpm lint && pnpm test`

## Backend conventions
- Package by feature, not by layer. Each feature has its controller, service, repository, entities and DTOs.
- Controllers are thin. Business rules live in services. Grading logic lives in `scoring` as pure functions with no Spring dependencies, and gets unit tests.
- DTOs are Java `record`s. Never return JPA entities from controllers.
- Validate input with Bean Validation. Return errors as RFC 7807 `ProblemDetail` from one `@RestControllerAdvice`.
- Every schema change is a new Flyway migration. **Never edit a migration that has been applied.**
- **Never send `correct_answer` or `explanation` to the client for an attempt that isn't submitted.** Each endpoint has a test that asserts this.
- Every `/attempts/**` endpoint checks that the attempt belongs to the current user.
- Use `@Transactional` at service level. Avoid N+1 queries: use fetch joins or entity graphs when loading an exam with its sections and questions.
- Config comes from environment variables. No secrets in the repo.

## Frontend conventions
- All server state goes through TanStack Query. No ad-hoc `fetch` in components; use `src/api/`.
- Parse API responses with Zod schemas kept next to the API functions.
- Feature folders own their components and hooks. Shared UI goes in `src/components`.
- Exam room: the timer derives from the server `expiresAt`. Autosave is debounced, sends only changed answers, and retries on failure.
- Accessible by default: labels for inputs, keyboard navigation in the question palette.

## Current state
- SPEC §8 steps 1–6 and 8 are implemented (auth, library, detail, exam room with autosave/timer, grading, results, history/stats), plus Docker, Kubernetes and CI.
- **The first version was written without being compiled or run.** Before adding features, get `./gradlew build` and `pnpm typecheck && pnpm lint && pnpm test && pnpm build` green and click through the main flow.
- Not built yet: Testcontainers integration tests, audio upload endpoint (step 7 — the audio player already works with `audioKey`), login rate limiting, passage highlighting.

## How to work (Superpowers workflow)
1. **New feature:** use `brainstorming`, then `writing-plans`. Save the plan to `docs/plans/<feature>.md`.
2. **Build:** use `subagent-driven-development` (or `executing-plans`). Work one vertical slice at a time, following the build order in SPEC §8.
3. **Code:** use `test-driven-development`. Write the failing test first, especially for scoring and the attempt lifecycle.
4. **Bugs:** use `systematic-debugging`. Find the root cause before changing code.
5. **Before saying "done":** use `verification-before-completion`. Run the commands above and show the output.
6. **UI work:** use `frontend-design` for a distinctive look. Don't copy study4's branding or layout pixel for pixel.

## Definition of done
- Backend `./gradlew build` and frontend `pnpm typecheck && pnpm lint && pnpm test` all pass.
- New endpoints are documented in OpenAPI and covered by at least one integration test.
- No TODOs left without a linked note in the plan file.
- One small, focused commit per task, with a conventional commit message (`feat:`, `fix:`, `test:`, `chore:`).

## Don'ts
- Don't add new dependencies without saying why in the plan.
- Don't copy test content (questions, passages, audio) from study4, Cambridge, ETS or other publishers. Use original or licensed content only.
- Don't disable tests, lint rules or TypeScript strictness to make something pass.
