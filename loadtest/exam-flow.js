// k6 load test: simulates learners taking a test.
//   k6 run -e BASE_URL=http://localhost:8080 loadtest/exam-flow.js
//   k6 run -e BASE_URL=https://goielts.com -e PEAK_VUS=5000 loadtest/exam-flow.js
// Run it against a staging copy, never production. Turn off ingress rate limits for the test,
// or run k6 from several machines, since all virtual users share one IP.
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const PEAK = Number(__ENV.PEAK_VUS || 500);
const json = { headers: { 'Content-Type': 'application/json' } };

export const options = {
  scenarios: {
    learners: {
      executor: 'ramping-vus',
      stages: [
        { duration: '2m', target: PEAK },   // ramp up
        { duration: '10m', target: PEAK },  // hold
        { duration: '1m', target: 0 },      // ramp down
      ],
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],                               // < 1% errors
    'http_req_duration{name:autosave}': ['p(95)<150'],
    'http_req_duration{name:library}': ['p(95)<300'],
    'http_req_duration{name:submit}': ['p(95)<800'],
  },
};

function auth(token) {
  return { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` } };
}

export default function () {
  // One account per virtual user (registered on its first iteration).
  const email = `load-${__VU}@test.local`;
  let res = http.post(`${BASE}/api/v1/auth/login`, JSON.stringify({ email, password: 'loadtest123' }), json);
  if (res.status === 401) {
    res = http.post(`${BASE}/api/v1/auth/register`,
      JSON.stringify({ email, password: 'loadtest123', displayName: `Load ${__VU}` }), json);
  }
  if (!check(res, { 'logged in': (r) => r.status === 200 || r.status === 201 })) return;
  const token = res.json('accessToken');

  res = http.get(`${BASE}/api/v1/exams?type=IELTS`, { tags: { name: 'library' } });
  check(res, { 'library ok': (r) => r.status === 200 });
  const exams = res.json('items') || [];
  if (exams.length === 0) return;
  const slug = exams[Math.floor(Math.random() * exams.length)].slug;

  http.get(`${BASE}/api/v1/exams/${slug}`, { tags: { name: 'detail' } });

  res = http.post(`${BASE}/api/v1/exams/${slug}/attempts`, JSON.stringify({ mode: 'FULL' }),
    Object.assign(auth(token), { tags: { name: 'start' } }));
  if (!check(res, { 'started': (r) => r.status === 201 })) return;
  const attempt = res.json();
  const questions = attempt.sections.flatMap((s) => s.groups.flatMap((g) => g.questions));

  // Answer a few questions per autosave, like a real learner, ~10 s apart.
  for (let i = 0; i < questions.length; i += 3) {
    const batch = questions.slice(i, i + 3).map((q) => ({
      questionId: q.id,
      answer: q.type === 'FILL_BLANK' ? ['answer'] : [q.options[0].key],
      flagged: false,
    }));
    res = http.patch(`${BASE}/api/v1/attempts/${attempt.id}/answers`, JSON.stringify({ answers: batch }),
      Object.assign(auth(token), { tags: { name: 'autosave' } }));
    check(res, { 'autosave 204': (r) => r.status === 204 });
    sleep(8 + Math.random() * 4);
  }

  res = http.post(`${BASE}/api/v1/attempts/${attempt.id}/submit`, null,
    Object.assign(auth(token), { tags: { name: 'submit' } }));
  check(res, { 'submitted': (r) => r.status === 200 });
  sleep(5);
}
