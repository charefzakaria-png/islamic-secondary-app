import React, { Suspense, lazy, useEffect } from 'react';
import { AppProvider, useApp } from './app/AppContext';
import { ThemeProvider } from './app/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingSkeletonList } from './components/GlassUI';
import { AmbientBackground } from './components/MicroInteractions';
import { AppLayout } from './layouts/AppLayout';
import {
  HomeScreen,
  IslamicHomeScreen,
  RegisterScreen,
  SplashScreen,
} from './pages/OnboardingAndHome';
import { pageLoaders, scheduleIdlePrefetch } from './utils/prefetch';

const AdminDashboardScreen = lazy(() =>
  pageLoaders.AdminPages().then((m) => ({ default: m.AdminDashboardScreen })),
);
const AdminQuestionsScreen = lazy(() =>
  pageLoaders.AdminPages().then((m) => ({ default: m.AdminQuestionsScreen })),
);
const DuelPage = lazy(() =>
  pageLoaders.DuelPage().then((m) => ({ default: m.DuelPage })),
);
const EducationalReelsPage = lazy(() =>
  pageLoaders.EducationalReelsPage().then((m) => ({ default: m.EducationalReelsPage })),
);
const GroupsAndCustomScreen = lazy(() =>
  pageLoaders.ExamCatalogPages().then((m) => ({ default: m.GroupsAndCustomScreen })),
);
const ExamDetailsScreen = lazy(() =>
  pageLoaders.ExamCatalogPages().then((m) => ({ default: m.ExamDetailsScreen })),
);
const ActiveExamScreen = lazy(() =>
  pageLoaders.ExamSessionPages().then((m) => ({ default: m.ActiveExamScreen })),
);
const ExamResultScreen = lazy(() =>
  pageLoaders.ExamSessionPages().then((m) => ({ default: m.ExamResultScreen })),
);
const ExamReviewScreen = lazy(() =>
  pageLoaders.ExamSessionPages().then((m) => ({ default: m.ExamReviewScreen })),
);
const IslamicBacAnnalsPage = lazy(() =>
  pageLoaders.IslamicBacAnnalsPage().then((m) => ({ default: m.IslamicBacAnnalsPage })),
);
const IslamicLessonsScreen = lazy(() =>
  pageLoaders.IslamicLessonsPages().then((m) => ({ default: m.IslamicLessonsScreen })),
);
const IslamicLessonReaderScreen = lazy(() =>
  pageLoaders.IslamicLessonsPages().then((m) => ({ default: m.IslamicLessonReaderScreen })),
);
const IslamicTermExamsPage = lazy(() =>
  pageLoaders.IslamicTermExamsPage().then((m) => ({ default: m.IslamicTermExamsPage })),
);
const MistakesBankPage = lazy(() =>
  pageLoaders.MistakesBankPage().then((m) => ({ default: m.MistakesBankPage })),
);
const LeaderboardScreen = lazy(() =>
  pageLoaders.StudentProgressPages().then((m) => ({ default: m.LeaderboardScreen })),
);
const AchievementsScreen = lazy(() =>
  pageLoaders.StudentProgressPages().then((m) => ({ default: m.AchievementsScreen })),
);
const CertificatesScreen = lazy(() =>
  pageLoaders.StudentProgressPages().then((m) => ({ default: m.CertificatesScreen })),
);
const AboutScreen = lazy(() =>
  pageLoaders.StudentProgressPages().then((m) => ({ default: m.AboutScreen })),
);
const TrapHunterPage = lazy(() =>
  pageLoaders.TrapHunterPage().then((m) => ({ default: m.TrapHunterPage })),
);

const ScreenRouter: React.FC = () => {
  const {
    currentScreen,
    activeSubject,
    navigate,
    openSubject,
    role,
    unreadVisitsCount,
    student,
  } = useApp();

  useEffect(() => {
    scheduleIdlePrefetch();
  }, []);

  const hideChrome =
    currentScreen === 'splash' ||
    currentScreen === 'exam_active' ||
    currentScreen === 'reels';

  const renderScreen = () => {
    switch (currentScreen) {
      case 'splash':
        return <SplashScreen />;
      case 'home':
        return <HomeScreen />;
      case 'reels':
        return <EducationalReelsPage />;
      case 'duel':
        return <DuelPage />;
      case 'trap_hunter':
        return <TrapHunterPage />;
      case 'mistakes_bank':
        return <MistakesBankPage />;
      case 'islamic_home':
        return <IslamicHomeScreen />;
      case 'islamic_lessons':
        return <IslamicLessonsScreen />;
      case 'islamic_lesson_detail':
        return <IslamicLessonReaderScreen />;
      case 'islamic_term_exams':
        return <IslamicTermExamsPage />;
      case 'islamic_bac_annals':
        return <IslamicBacAnnalsPage />;
      case 'register':
        return <RegisterScreen />;
      case 'groups':
        return <GroupsAndCustomScreen />;
      case 'exam_details':
        return <ExamDetailsScreen />;
      case 'exam_active':
        return <ActiveExamScreen />;
      case 'result':
        return <ExamResultScreen />;
      case 'review':
        return <ExamReviewScreen />;
      case 'leaderboard':
        return <LeaderboardScreen />;
      case 'achievements':
        return <AchievementsScreen />;
      case 'certificates':
        return <CertificatesScreen />;
      case 'about':
        return <AboutScreen />;
      case 'admin_dashboard':
        return <AdminDashboardScreen />;
      case 'admin_questions':
        return <AdminQuestionsScreen />;
      default:
        return <HomeScreen />;
    }
  };

  return (
    <>
      <AmbientBackground subject={activeSubject} />
      <AppLayout
        currentScreen={currentScreen}
        activeSubject={activeSubject}
        onNavigate={navigate}
        onOpenSubject={openSubject}
        role={role}
        unreadVisitsCount={unreadVisitsCount}
        studentName={student?.fullName}
        hideChrome={hideChrome}
      >
        <ErrorBoundary
          resetKey={currentScreen}
          onGoHome={() => navigate('home')}
        >
          <Suspense fallback={<LoadingSkeletonList count={3} />}>
            {renderScreen()}
          </Suspense>
        </ErrorBoundary>
      </AppLayout>
    </>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppProvider>
          <ScreenRouter />
        </AppProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
