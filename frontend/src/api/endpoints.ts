import { api, apiNoContent } from './client';
import { z } from 'zod';
import {
  Entitlements,
  ForumQueueItem,
  ForumThread,
  ForumThreadPage,
  OrderView,
  PlansView,
  Posted,
  TutorQueueItem,
  TutorReview,
  AdminExamRow,
  AttemptMode,
  AttemptPage,
  AttemptView,
  AuthResponse,
  ChatReply,
  DictationDetail,
  DictationSummary,
  type ChatMessage,
  type PracticeSkill,
  SubmissionPage,
  SubmissionView,
  TaskDetail,
  TaskSummary,
  ExamDetail,
  ExamPage,
  ExamSummary,
  InsightsView,
  Leaderboard,
  ReviewSummary,
  Story,
  StatsView,
  UserView,
  Inbox,
  VideoPage,
  GuideView,
} from './schemas';

export type ExamFilters = { type?: string; skill?: string; tag?: string; q?: string; page?: number };

export const authApi = {
  login: (email: string, password: string) =>
    api('/auth/login', AuthResponse, { method: 'POST', body: { email, password } }),
  register: (email: string, password: string, displayName: string) =>
    api('/auth/register', AuthResponse, { method: 'POST', body: { email, password, displayName, acceptTerms: true } }),
  logout: () => apiNoContent('/auth/logout', { method: 'POST' }),
  me: () => api('/auth/me', UserView),
};

export const accountApi = {
  forgot: (email: string) => apiNoContent('/auth/forgot-password', { method: 'POST', body: { email } }),
  reset: (token: string, password: string) => api('/auth/reset-password', AuthResponse, { method: 'POST', body: { token, password } }),
  verify: (token: string) => api('/auth/verify-email', UserView, { method: 'POST', body: { token } }),
  resendVerification: () => apiNoContent('/me/resend-verification', { method: 'POST' }),
  changePassword: (currentPassword: string, newPassword: string) =>
    api('/me/password', AuthResponse, { method: 'POST', body: { currentPassword, newPassword } }),
};

export const notificationApi = {
  inbox: () => api('/me/notifications', Inbox),
  readAll: () => apiNoContent('/me/notifications/read', { method: 'POST' }),
};

export const examApi = {
  list: (f: ExamFilters) => {
    const params = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) params.set(k, String(v));
    });
    return api(`/exams?${params}`, ExamPage);
  },
  detail: (slug: string) => api(`/exams/${encodeURIComponent(slug)}`, ExamDetail),
};

export const adminApi = {
  list: () => api('/admin/exams', z.array(AdminExamRow)),
  /** Body is the exam JSON (see backend/src/main/resources/seed/*.json). Saved as DRAFT. */
  importExam: (exam: unknown) => api('/admin/exams/import', ExamSummary, { method: 'POST', body: exam }),
  publish: (id: number) => api(`/admin/exams/${id}/publish`, ExamSummary, { method: 'POST' }),
  unpublish: (id: number) => api(`/admin/exams/${id}/unpublish`, ExamSummary, { method: 'POST' }),
};

export type AnswerUpdate = { questionId: number; answer: string[]; flagged: boolean };

export const attemptApi = {
  start: (slug: string, mode: AttemptMode, sectionIds?: number[], timeLimitMinutes?: number) =>
    api(`/exams/${encodeURIComponent(slug)}/attempts`, AttemptView, {
      method: 'POST',
      body: { mode, sectionIds, timeLimitMinutes },
    }),
  get: (id: number) => api(`/attempts/${id}`, AttemptView),
  saveAnswers: (id: number, answers: AnswerUpdate[]) =>
    apiNoContent(`/attempts/${id}/answers`, { method: 'PATCH', body: { answers } }),
  submit: (id: number) => api(`/attempts/${id}/submit`, AttemptView, { method: 'POST' }),
  history: (page = 0, examId?: number) =>
    api(`/me/attempts?page=${page}${examId ? `&examId=${examId}` : ''}`, AttemptPage),
  stats: () => api('/me/stats', StatsView),
  insights: () => api('/me/insights', InsightsView),
};

export const practiceApi = {
  list: (skill?: PracticeSkill) => api(`/tasks${skill ? `?skill=${skill}` : ''}`, z.array(TaskSummary)),
  detail: (slug: string) => api(`/tasks/${encodeURIComponent(slug)}`, TaskDetail),
  submit: (slug: string, text: string, secondsSpent: number, customPrompt?: string) =>
    api(`/tasks/${encodeURIComponent(slug)}/submissions`, SubmissionView, { method: 'POST', body: { text, secondsSpent, customPrompt } }),
  quota: () => api('/me/ai-quota', z.object({ aiEnabled: z.boolean(), used: z.number(), limit: z.number(), remaining: z.number() })),
  submission: (id: number) => api(`/submissions/${id}`, SubmissionView),
  mine: (page = 0) => api(`/me/submissions?page=${page}`, SubmissionPage),
};

export const aiApi = {
  status: () => api('/ai/status', z.object({ enabled: z.boolean() })),
  chat: (messages: ChatMessage[]) => api('/ai/chat', ChatReply, { method: 'POST', body: { messages } }),
};

export type ReviewTarget = 'EXAM' | 'TASK';
export const reviewApi = {
  list: (targetType: ReviewTarget, slug: string, page = 0) =>
    api(`/reviews?targetType=${targetType}&slug=${encodeURIComponent(slug)}&page=${page}`, ReviewSummary),
  save: (targetType: ReviewTarget, slug: string, rating: number, comment: string) =>
    api('/reviews', ReviewSummary, { method: 'PUT', body: { targetType, slug, rating, comment } }),
  remove: (id: number) => apiNoContent(`/reviews/${id}`, { method: 'DELETE' }),
};

export const dictationApi = {
  list: () => api('/dictations', z.array(DictationSummary)),
  detail: (id: number) => api(`/dictations/${id}`, DictationDetail),
};

export const gameApi = {
  leaderboard: (pack: string, period: 'all' | 'week' = 'all') => api(`/games/${pack}/leaderboard?period=${period}`, Leaderboard),
  submit: (pack: string, score: number, correct: number, total: number) =>
    api(`/games/${pack}/scores`, Leaderboard, { method: 'POST', body: { score, correct, total } }),
};

export const storyApi = {
  published: () => api('/stories', z.array(Story)),
  submit: (examType: 'IELTS' | 'TOEIC', score: number | null, quote: string) =>
    apiNoContent('/stories', { method: 'POST', body: { examType, score, quote, consent: true } }),
  forReview: (status = 'PENDING') => api(`/admin/stories?status=${status}`, z.array(Story)),
  decide: (id: number, decision: 'approve' | 'reject') => apiNoContent(`/admin/stories/${id}/${decision}`, { method: 'POST' }),
};

export const forumApi = {
  categories: () => api('/forum/categories', z.record(z.string())),
  threads: (category = '', q = '', page = 0) =>
    api(`/forum/threads?category=${encodeURIComponent(category)}&q=${encodeURIComponent(q)}&page=${page}`, ForumThreadPage),
  thread: (id: number) => api(`/forum/threads/${id}`, ForumThread),
  create: (category: string, title: string, body: string) => api('/forum/threads', Posted, { method: 'POST', body: { category, title, body } }),
  reply: (id: number, body: string) => api(`/forum/threads/${id}/replies`, Posted, { method: 'POST', body: { body } }),
  queue: () => api('/admin/forum/queue', z.array(ForumQueueItem)),
  moderate: (type: 'thread' | 'reply', id: number, decision: 'approve' | 'reject') =>
    apiNoContent(`/admin/forum/${type}/${id}/${decision}`, { method: 'POST' }),
};

export const billingApi = {
  plans: () => api('/billing/plans', PlansView),
  entitlements: () => api('/me/entitlements', Entitlements),
  create: (plan: string) => api('/billing/orders', OrderView, { method: 'POST', body: { plan } }),
  order: (code: string) => api(`/billing/orders/${code}`, OrderView),
  mine: () => api('/billing/orders', z.array(OrderView)),
  adminOrders: () => api('/admin/billing/orders', z.array(z.record(z.unknown()))),
  markPaid: (code: string) => apiNoContent(`/admin/billing/orders/${code}/mark-paid`, { method: 'POST' }),
};

export const tutorApi = {
  request: (submissionId: number) => api(`/submissions/${submissionId}/tutor-review`, TutorReview, { method: 'POST' }),
  get: (submissionId: number) => api(`/submissions/${submissionId}/tutor-review`, TutorReview),
  queue: () => api('/tutor/queue', z.array(TutorQueueItem)),
  claim: (id: number) => apiNoContent(`/tutor/reviews/${id}/claim`, { method: 'POST' }),
  grade: (id: number, band: number, criteria: { name: string; band: number; comment: string }[], comments: string) =>
    apiNoContent(`/tutor/reviews/${id}/grade`, { method: 'POST', body: { band, criteria, comments } }),
  stats: () => api('/tutor/stats', z.record(z.number())),
  setRole: (email: string, role: string) => apiNoContent('/admin/users/role', { method: 'POST', body: { email, role } }),
  tutors: () => api('/admin/tutors', z.array(z.record(z.unknown()))),
};

export const socialApi = {
  providers: () => api('/auth/providers', z.object({ google: z.boolean(), facebook: z.boolean() })),
};

export const videoApi = {
  page: (seed: number, page: number, size = 10) => api(`/videos?seed=${seed}&page=${page}&size=${size}`, VideoPage),
};

export const guideApi = {
  get: (slug: string) => api(`/guides/${encodeURIComponent(slug)}`, GuideView),
};
