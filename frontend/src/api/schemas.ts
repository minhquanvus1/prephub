import { z } from 'zod';

// Mirrors the backend DTOs. Parsing every response catches API drift early.

export const ExamType = z.enum(['IELTS', 'TOEIC']);
export const Skill = z.enum(['LISTENING', 'READING']);
export const QuestionType = z.enum(['SINGLE_CHOICE', 'MULTI_CHOICE', 'FILL_BLANK']);
export type ExamType = z.infer<typeof ExamType>;
export type Skill = z.infer<typeof Skill>;
export type QuestionType = z.infer<typeof QuestionType>;

export const UserView = z.object({
  id: z.number(),
  email: z.string(),
  displayName: z.string(),
  role: z.enum(['LEARNER', 'TUTOR', 'ADMIN']),
  emailVerified: z.boolean().default(true),
});
export type UserView = z.infer<typeof UserView>;

export const AuthResponse = z.object({ accessToken: z.string(), user: UserView });

export const AppNotification = z.object({
  id: z.number(),
  kind: z.string(),
  title: z.string(),
  body: z.string().nullable(),
  link: z.string().nullable(),
  read: z.boolean(),
  createdAt: z.string(),
});
export type AppNotification = z.infer<typeof AppNotification>;
export const Inbox = z.object({ items: z.array(AppNotification), unread: z.number() });
export type Inbox = z.infer<typeof Inbox>;
export type AuthResponse = z.infer<typeof AuthResponse>;

export const pageOf = <T extends z.ZodTypeAny>(item: T) =>
  z.object({
    items: z.array(item),
    page: z.number(),
    size: z.number(),
    totalItems: z.number(),
    totalPages: z.number(),
  });

export const ExamSummary = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  examType: ExamType,
  skill: Skill,
  durationMinutes: z.number(),
  questionCount: z.number(),
  attemptCount: z.number(),
  tags: z.array(z.string()),
  ratingAvg: z.number().nullish(),
  ratingCount: z.number().nullish(),
});
export type ExamSummary = z.infer<typeof ExamSummary>;
export const ExamPage = pageOf(ExamSummary);
export type ExamPage = z.infer<typeof ExamPage>;

export const ExamDetail = z.object({
  exam: ExamSummary,
  description: z.string().nullable(),
  sections: z.array(
    z.object({ id: z.number(), position: z.number(), title: z.string(), questionCount: z.number() }),
  ),
});
export type ExamDetail = z.infer<typeof ExamDetail>;

export const Option = z.object({ key: z.string(), text: z.string() });

export const QuestionContent = z.object({
  id: z.number(),
  number: z.number(),
  type: QuestionType,
  promptHtml: z.string().nullable(),
  options: z.array(Option),
});
export type QuestionContent = z.infer<typeof QuestionContent>;

export const GroupContent = z.object({
  id: z.number(),
  position: z.number(),
  instructions: z.string().nullable(),
  sharedContentHtml: z.string().nullable(),
  questions: z.array(QuestionContent),
});
export type GroupContent = z.infer<typeof GroupContent>;

export const SectionContent = z.object({
  id: z.number(),
  position: z.number(),
  title: z.string(),
  instructions: z.string().nullable(),
  passageHtml: z.string().nullable(),
  audioUrl: z.string().nullable(),
  /** Read aloud by the browser when there is no recording. Lines may start with "Speaker: ". */
  audioScript: z.string().nullish(),
  groups: z.array(GroupContent),
});
export type SectionContent = z.infer<typeof SectionContent>;

export const AttemptMode = z.enum(['FULL', 'PRACTICE']);
export const AttemptStatus = z.enum(['IN_PROGRESS', 'SUBMITTED', 'EXPIRED']);
export type AttemptMode = z.infer<typeof AttemptMode>;

export const ExamRef = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  examType: ExamType,
  skill: Skill,
});

export const ReviewItem = z.object({
  questionId: z.number(),
  number: z.number(),
  type: QuestionType,
  given: z.array(z.string()),
  correctAnswer: z.array(z.string()),
  outcome: z.enum(['CORRECT', 'WRONG', 'SKIPPED']),
  explanationHtml: z.string().nullable(),
});
export type ReviewItem = z.infer<typeof ReviewItem>;

export const TypeAccuracy = z.object({ type: QuestionType, correct: z.number(), total: z.number() });
export type TypeAccuracy = z.infer<typeof TypeAccuracy>;

export const ResultView = z.object({
  correctCount: z.number(),
  totalCount: z.number(),
  skippedCount: z.number(),
  scaledScore: z.number().nullable(),
  timeSpentSeconds: z.number(),
  byType: z.array(TypeAccuracy),
  review: z.array(ReviewItem),
});
export type ResultView = z.infer<typeof ResultView>;

export const AttemptView = z.object({
  id: z.number(),
  exam: ExamRef,
  mode: AttemptMode,
  status: AttemptStatus,
  startedAt: z.string(),
  expiresAt: z.string().nullable(),
  serverNow: z.string(),
  sections: z.array(SectionContent),
  answers: z.array(z.object({ questionId: z.number(), answer: z.array(z.string()), flagged: z.boolean() })),
  result: ResultView.nullable(),
});
export type AttemptView = z.infer<typeof AttemptView>;

export const AttemptSummary = z.object({
  id: z.number(),
  exam: ExamRef,
  mode: AttemptMode,
  status: AttemptStatus,
  startedAt: z.string(),
  submittedAt: z.string().nullable(),
  correctCount: z.number().nullable(),
  totalCount: z.number().nullable(),
  scaledScore: z.number().nullable(),
  timeSpentSeconds: z.number().nullable(),
});
export type AttemptSummary = z.infer<typeof AttemptSummary>;
export const AttemptPage = pageOf(AttemptSummary);
export type AttemptPage = z.infer<typeof AttemptPage>;

export const AdminExamRow = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  examType: ExamType,
  skill: Skill,
  status: z.enum(['DRAFT', 'PUBLISHED']),
  questionCount: z.number(),
  attemptCount: z.number(),
  createdAt: z.string(),
});
export type AdminExamRow = z.infer<typeof AdminExamRow>;

export const StatsView = z.object({
  finishedAttempts: z.number(),
  trend: z.array(
    z.object({
      attemptId: z.number(),
      examTitle: z.string(),
      examType: ExamType,
      skill: Skill,
      submittedAt: z.string().nullable(),
      scaledScore: z.number().nullable(),
      correctCount: z.number(),
      totalCount: z.number(),
    }),
  ),
  accuracyByType: z.array(TypeAccuracy),
});
export type StatsView = z.infer<typeof StatsView>;

// ---- Writing & Speaking practice ----

export const PracticeSkill = z.enum(['WRITING', 'SPEAKING']);
export type PracticeSkill = z.infer<typeof PracticeSkill>;

export const TaskSummary = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  skill: PracticeSkill,
  part: z.string(),
  durationMinutes: z.number(),
  minWords: z.number(),
  description: z.string().nullable(),
  kind: z.string().nullish(),
  category: z.string().nullish(),
  questionCount: z.number().nullish(),
});
export type TaskSummary = z.infer<typeof TaskSummary>;

export const ChartData = z.object({
  title: z.string(),
  unit: z.string().default(''),
  categories: z.array(z.string()),
  series: z.array(z.object({ label: z.string(), values: z.array(z.number()) })),
  note: z.string().optional(),
});
export type ChartData = z.infer<typeof ChartData>;

export const TaskPrompt = z.object({
  kind: z.enum(['essay', 'chart', 'cuecard', 'questions', 'custom']),
  text: z.string(),
  category: z.string().optional(),
  questions: z.array(z.string()).optional(),
  answerSeconds: z.number().optional(),
  chart: ChartData.optional(),
  bullets: z.array(z.string()).optional(),
  finale: z.string().optional(),
  followUps: z.array(z.string()).optional(),
  prepSeconds: z.number().optional(),
  speakSeconds: z.number().optional(),
});
export type TaskPrompt = z.infer<typeof TaskPrompt>;

export const TaskDetail = z.object({ task: TaskSummary, prompt: TaskPrompt });
export type TaskDetail = z.infer<typeof TaskDetail>;

export const Feedback = z.object({
  source: z.enum(['ai', 'rules']),
  overall: z.number().nullable(),
  criteria: z.array(z.object({ name: z.string(), band: z.number().nullable(), comment: z.string() })),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  corrections: z.array(z.object({ original: z.string(), better: z.string(), why: z.string() })),
  rewrite: z.string().nullable(),
  modelAnswer: z.string().nullish(),
});
export type Feedback = z.infer<typeof Feedback>;

export const SubmissionView = z.object({
  id: z.number(),
  task: TaskSummary,
  prompt: TaskPrompt,
  customPrompt: z.string().nullish(),
  answerText: z.string(),
  wordCount: z.number(),
  secondsSpent: z.number(),
  band: z.number().nullable(),
  aiScored: z.boolean(),
  feedback: Feedback,
  modelAnswer: z.string().nullable(),
  createdAt: z.string(),
});
export type SubmissionView = z.infer<typeof SubmissionView>;

export const SubmissionSummary = z.object({
  id: z.number(),
  taskSlug: z.string(),
  taskTitle: z.string(),
  skill: PracticeSkill,
  part: z.string(),
  band: z.number().nullable(),
  aiScored: z.boolean(),
  wordCount: z.number(),
  createdAt: z.string(),
});
export type SubmissionSummary = z.infer<typeof SubmissionSummary>;
export const SubmissionPage = pageOf(SubmissionSummary);

export const ChatReply = z.object({ reply: z.string(), ai: z.boolean() });
export type ChatMessage = { role: 'user' | 'assistant'; content: string };

// ---- Insights & recommendations ----

export const SkillPrediction = z.object({
  skill: z.string(),
  current: z.number().nullable(),
  projected: z.number().nullable(),
  trendPerWeek: z.number(),
  samples: z.number(),
  confidence: z.enum(['none', 'low', 'medium', 'high']),
});
export type SkillPrediction = z.infer<typeof SkillPrediction>;

export const Recommendation = z.object({
  kind: z.enum(['RESUME', 'EXAM', 'TASK']),
  title: z.string(),
  reason: z.string(),
  link: z.string(),
  skill: z.string(),
  cta: z.string(),
});
export type Recommendation = z.infer<typeof Recommendation>;

export const InsightsView = z.object({
  skills: z.array(SkillPrediction),
  overallCurrent: z.number().nullable(),
  overallProjected: z.number().nullable(),
  weeksAhead: z.number(),
  weakTypes: z.array(z.object({ type: QuestionType, label: z.string(), accuracy: z.number(), total: z.number() })),
  weakCriteria: z.array(z.object({ name: z.string(), averageBand: z.number(), samples: z.number() })),
  recommendations: z.array(Recommendation),
  coachNote: z.string().nullable(),
  aiCoach: z.boolean(),
  activeDaysLast7: z.number(),
  streakDays: z.number(),
});
export type InsightsView = z.infer<typeof InsightsView>;

// ---- Reviews ----

export const UserReview = z.object({
  id: z.number(),
  author: z.string(),
  rating: z.number(),
  comment: z.string().nullable(),
  updatedAt: z.string(),
  mine: z.boolean(),
});
export type UserReview = z.infer<typeof UserReview>;
export const ReviewSummary = z.object({
  average: z.number(),
  count: z.number(),
  distribution: z.array(z.number()),
  items: z.array(UserReview),
  mine: UserReview.nullable(),
  page: z.number(),
  totalPages: z.number(),
});
export type ReviewSummary = z.infer<typeof ReviewSummary>;

// ---- Dictation & shadowing ----

export const DictationSummary = z.object({
  id: z.number(),
  title: z.string(),
  examTitle: z.string(),
  source: z.enum(['LISTENING', 'READING']),
  sentenceCount: z.number(),
  level: z.string(),
});
export type DictationSummary = z.infer<typeof DictationSummary>;
export const DictationDetail = z.object({
  id: z.number(),
  title: z.string(),
  examTitle: z.string(),
  examSlug: z.string(),
  source: z.enum(['LISTENING', 'READING']),
  sentences: z.array(z.object({ speaker: z.string().nullable(), text: z.string() })),
});
export type DictationDetail = z.infer<typeof DictationDetail>;

// ---- Games ----
export const LeaderRow = z.object({ rank: z.number(), name: z.string(), score: z.number(), correct: z.number(), total: z.number(), me: z.boolean() });
export type LeaderRow = z.infer<typeof LeaderRow>;
export const Leaderboard = z.object({ top: z.array(LeaderRow), mine: LeaderRow.nullable(), players: z.number() });
export type Leaderboard = z.infer<typeof Leaderboard>;

// ---- Success stories ----
export const Story = z.object({
  id: z.number(),
  name: z.string(),
  examType: z.enum(['IELTS', 'TOEIC']),
  score: z.number().nullable(),
  quote: z.string(),
  createdAt: z.string(),
  status: z.string(),
});
export type Story = z.infer<typeof Story>;

// ---- Forum ----
export const ForumThreadRow = z.object({
  id: z.number(), category: z.string(), title: z.string(), excerpt: z.string(), author: z.string(),
  replyCount: z.number(), lastActivityAt: z.string(), createdAt: z.string(), status: z.string(),
});
export type ForumThreadRow = z.infer<typeof ForumThreadRow>;
export const ForumThreadPage = z.object({ items: z.array(ForumThreadRow), page: z.number(), totalPages: z.number() });
export const ForumReply = z.object({ id: z.number(), author: z.string(), body: z.string(), createdAt: z.string(), status: z.string(), mine: z.boolean() });
export const ForumThread = z.object({
  id: z.number(), category: z.string(), title: z.string(), body: z.string(), author: z.string(), createdAt: z.string(),
  status: z.string(), mine: z.boolean(), replies: z.array(ForumReply),
});
export type ForumThread = z.infer<typeof ForumThread>;
export const Posted = z.object({ id: z.number(), status: z.string(), message: z.string() });
export const ForumQueueItem = z.object({
  type: z.enum(['THREAD', 'REPLY']), id: z.number(), threadId: z.number(), threadTitle: z.string(), category: z.string(),
  author: z.string(), text: z.string(), verdict: z.string().nullable(), createdAt: z.string(),
});
export type ForumQueueItem = z.infer<typeof ForumQueueItem>;

// ---- Billing ----
export const Plan = z.object({ id: z.string(), name: z.string(), amountVnd: z.number(), premiumDays: z.number(), tutorCredits: z.number(), description: z.string() });
export type Plan = z.infer<typeof Plan>;
export const PlansView = z.object({ paymentsEnabled: z.boolean(), plans: z.array(Plan) });
export const OrderView = z.object({
  code: z.string(), plan: z.string(), planName: z.string(), amount: z.number(), status: z.string(), createdAt: z.string(),
  paidAt: z.string().nullable(), qrUrl: z.string().nullable(), bankName: z.string(), accountNo: z.string(), accountName: z.string(),
});
export type OrderView = z.infer<typeof OrderView>;
export const Entitlements = z.object({ premium: z.boolean(), premiumUntil: z.string().nullable(), tutorCredits: z.number() });
export type Entitlements = z.infer<typeof Entitlements>;

// ---- Tutor reviews ----
export const TutorReview = z.object({
  id: z.number(), submissionId: z.number(), status: z.string(), band: z.number().nullable(),
  criteria: z.array(z.object({ name: z.string(), band: z.number().nullable(), comment: z.string().nullable() })).nullable(),
  comments: z.string().nullable(), tutorName: z.string().nullable(), createdAt: z.string(), completedAt: z.string().nullable(),
});
export type TutorReview = z.infer<typeof TutorReview>;
export const TutorQueueItem = z.object({
  id: z.number(), submissionId: z.number(), taskTitle: z.string(), skill: z.string(), part: z.string(), prompt: z.string(),
  customPrompt: z.string().nullable(), answer: z.string(), words: z.number(), status: z.string(), createdAt: z.string(), mine: z.boolean(),
});
export type TutorQueueItem = z.infer<typeof TutorQueueItem>;

// ---- Video feed (YouTube embeds) ----
export const FeedVideo = z.object({ id: z.string(), title: z.string(), channel: z.string(), channelUrl: z.string(), published: z.string() });
export type FeedVideo = z.infer<typeof FeedVideo>;
export const VideoPage = z.object({ items: z.array(FeedVideo), page: z.number(), hasMore: z.boolean(), total: z.number() });

// ---- Vietnamese guide pages ----
export const GuideView = z.object({
  guide: z.object({
    slug: z.string(), lang: z.string(), title: z.string(), h1: z.string(), description: z.string(), paragraphs: z.array(z.string()), related: z.string(),
    faq: z.array(z.object({ q: z.string(), a: z.string() })),
  }),
  related: z.array(z.object({ href: z.string(), title: z.string() })),
});
