import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Spinner } from './components/Feedback';
import Layout from './components/Layout';
import RequireAuth from './components/RequireAuth';
import FloatingTools from './components/FloatingTools';
import PromoPopup from './components/PromoPopup';
import HomePage from './pages/HomePage';
import LibraryPage from './pages/LibraryPage';

// The library loads first; every other page is split into its own small chunk, loaded when needed.
const ExamRoomPage = lazy(() => import('./features/exam-room/ExamRoomPage'));
const ExamDetailPage = lazy(() => import('./pages/ExamDetailPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const ResultPage = lazy(() => import('./pages/ResultPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const TaskIntroPage = lazy(() => import('./features/practice/TaskIntroPage'));
const TaskWorkspace = lazy(() => import('./features/practice/TaskWorkspace'));
const SubmissionPage = lazy(() => import('./features/practice/SubmissionPage'));
const DictationListPage = lazy(() => import('./pages/DictationPages').then((m) => ({ default: m.DictationListPage })));
const DictationPage = lazy(() => import('./pages/DictationPages').then((m) => ({ default: m.DictationPage })));
const ShortsPage = lazy(() => import('./pages/ShortsPage'));
const GamesPage = lazy(() => import('./pages/GamesPages').then((m) => ({ default: m.GamesPage })));
const GamePage = lazy(() => import('./pages/GamesPages').then((m) => ({ default: m.GamePage })));
const StoriesPage = lazy(() => import('./pages/StoriesPage'));
const ForumPage = lazy(() => import('./pages/ForumPages').then((m) => ({ default: m.ForumPage })));
const ForumThreadPage = lazy(() => import('./pages/ForumPages').then((m) => ({ default: m.ForumThreadPage })));
const PremiumPage = lazy(() => import('./pages/PremiumPage'));
const TutorPage = lazy(() => import('./pages/TutorPage'));
const SocialCallbackPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.SocialCallbackPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const ForgotPasswordPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.VerifyEmailPage })));
const AccountPage = lazy(() => import('./pages/AccountPages').then((m) => ({ default: m.AccountPage })));
const LivePage = lazy(() => import('./pages/LivePages').then((m) => ({ default: m.LivePage })));
const LiveHostPage = lazy(() => import('./pages/LivePages').then((m) => ({ default: m.LiveHostPage })));
const LivePlayPage = lazy(() => import('./pages/LivePages').then((m) => ({ default: m.LivePlayPage })));
const GuidePage = lazy(() => import('./pages/GuidePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));

export default function App() {
  return (
    <Suspense fallback={<Spinner />}>
    <Routes>
      {/* The exam room is full-screen, without the site header. */}
      <Route
        path="/attempts/:id"
        element={
          <RequireAuth>
            <ExamRoomPage />
          </RequireAuth>
        }
      />
      <Route
        path="/practice/:slug/do"
        element={
          <RequireAuth>
            <TaskWorkspace />
          </RequireAuth>
        }
      />
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="/tests" element={<LibraryPage />} />
        <Route path="/practice/:slug" element={<TaskIntroPage />} />
        <Route
          path="/submissions/:id"
          element={
            <RequireAuth>
              <SubmissionPage />
            </RequireAuth>
          }
        />
        <Route path="/tests/:slug" element={<ExamDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/attempts/:id/result"
          element={
            <RequireAuth>
              <ResultPage />
            </RequireAuth>
          }
        />
        <Route
          path="/me"
          element={
            <RequireAuth>
              <HistoryPage />
            </RequireAuth>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAuth role="ADMIN">
              <AdminPage />
            </RequireAuth>
          }
        />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route
          path="/account"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />
        <Route path="/live" element={<LivePage />} />
        <Route
          path="/live/host/:pin"
          element={
            <RequireAuth>
              <LiveHostPage />
            </RequireAuth>
          }
        />
        <Route path="/live/play/:pin" element={<LivePlayPage />} />
        <Route path="/dictation" element={<DictationListPage />} />
        <Route path="/shorts" element={<ShortsPage />} />
        <Route path="/games" element={<GamesPage />} />
        <Route path="/games/:slug" element={<GamePage />} />
        <Route path="/stories" element={<StoriesPage />} />
        <Route path="/forum" element={<ForumPage />} />
        <Route path="/forum/:id" element={<ForumThreadPage />} />
        <Route path="/premium" element={<PremiumPage />} />
        <Route path="/auth/social" element={<SocialCallbackPage />} />
        <Route
          path="/tutor"
          element={
            <RequireAuth>
              <TutorPage />
            </RequireAuth>
          }
        />
        <Route path="/dictation/:id" element={<DictationPage />} />
        {/* Vietnamese guides: /luyen-thi-ielts, /de-thi-ielts-reading… (unknown slugs show "not found") */}
        <Route path="/:guide" element={<GuidePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    <FloatingTools />
    <PromoPopup />
    </Suspense>
  );
}
