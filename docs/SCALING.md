# Scaling GoIELTS

## What "lots of users" means in requests

| Users online at once (taking a test) | Autosave every ~10 s | Other traffic | Total |
|---|---|---|---|
| 10,000 | ~1,000 req/s | ~300 req/s | ~1,300 req/s |
| 100,000 | ~10,000 req/s | ~3,000 req/s | ~13,000 req/s |
| 1,000,000 | ~100,000 req/s | ~30,000 req/s | ~130,000 req/s |

For comparison, study4 reports about 2 million *registered* users. Only a small fraction of registered users are online at the same moment. Size for your real peak, and measure it with the k6 test (`loadtest/exam-flow.js`).

## What's already in the code

| Problem under load | Fix |
|---|---|
| Autosave is the most frequent write | Two SQL statements per save: `SELECT … FOR SHARE` + a batched `INSERT … ON CONFLICT`. No entity loading (`AttemptAnswerWriter`) |
| Thousands of tabs saving in the same second | The client adds 8–12 s random jitter and backs off exponentially (up to 60 s) when the server struggles |
| Blocked threads waiting on the DB | Java 21 virtual threads (`spring.threads.virtual.enabled`) |
| Too many Postgres connections from many pods | PgBouncer in transaction mode; Hikari capped at 20 per pod; Flyway bypasses PgBouncer |
| Popular test's row becomes a hot spot | "Times taken" counted in Redis (HINCRBY) and flushed to Postgres once a minute |
| Repeated reads of the same data | Redis caches: library pages (60 s), test detail (5 min), test content (1 h); evicted on publish |
| Every pod running the same background job | ShedLock: each job runs on one pod at a time; the expiry job works in batches of 500 |
| Double submit / submit racing a save | Row locks (FOR UPDATE on submit, FOR SHARE on save) |
| Traffic spikes | HPA 3–30 pods, can double every 30 s; PodDisruptionBudget; graceful shutdown with preStop |
| Floods and password guessing | Ingress rate limits: 20 req/s per IP overall, 20 req/min on login/register |

## Next steps, in order of when you'll need them

1. **Run k6 on staging** and find the real bottleneck before changing anything else.
2. **Managed Postgres** (RDS / Cloud SQL / Azure) with a read replica for library, detail and history reads.
3. **CDN** (Cloudflare / CloudFront) in front of the frontend, audio and `GET /api/v1/exams*`.
4. **Managed Redis** with a replica (ElastiCache / Memorystore); add a small in-process cache (Caffeine) for the hottest keys.
5. **Partition `attempt_answers`** by month once it reaches hundreds of millions of rows; archive old attempts.
6. **Move grading off the request path**: submit returns immediately and a worker grades (needed when Writing/Speaking AI scoring arrives).
7. **Multiple regions** only if users are spread worldwide. For Vietnam-focused traffic, one region close to users (e.g. Singapore) is enough.

## Latency (how fast it feels)

- **Region close to learners**: Singapore for Vietnam (~30–50 ms round trip instead of 200+ ms to the US/EU).
- **CDN in front of public reads**: `GET /api/v1/exams` and `/exams/{slug}` send `Cache-Control: public, max-age=60, stale-while-revalidate=300`. Add a Cloudflare cache rule for those paths (and for the frontend's `/assets/*`, which are immutable), so most library traffic never reaches the cluster.
- **Small first load**: each page other than the library is its own lazily loaded chunk.
- **Prefetch**: hovering, focusing or touching a test card starts loading its detail page.
- **No waiting on saves**: answers update instantly on screen; autosave runs in the background.
- **Server time budget**: autosave p95 < 150 ms, library p95 < 300 ms (checked by `loadtest/exam-flow.js`).
