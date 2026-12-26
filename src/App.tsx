import React from 'react';
import { AppProvider, useApp } from './app/AppContext';
import { ThemeProvider } from './app/ThemeContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AmbientBackground } from './components/MicroInteractions';
import { AppLayout } from './layouts/AppLayout';
import {
  AdminDashboardScreen,
  AdminQuestionsScreen,
} from './pages/AdminPages';
import { DuelPage } from './pages/DuelPage';
import { EducationalReelsPage } from './pages/EducationalReelsPage';
import {
  ExamDetailsScreen,
  GroupsAndCustomScreen,
} from './pages/ExamCatalogPages';
import {
  ActiveExamScreen,
  ExamResultScreen,
  ExamReviewScreen,
} from './pages/ExamSessionPages';
import { IslamicBacAnnalsPage } from './pages/IslamicBacAnnalsPage';
import {
  IslamicLessonReaderScreen,
  IslamicLessonsScreen,
} from './pages/IslamicLessonsPages';
import { IslamicTermExamsPage } from './pages/IslamicTermExamsPage';
import { MistakesBankPage } from './pages/MistakesBankPage';
import {
  HomeScreen,
  IslamicHomeScreen,
  RegisterScreen,
  SplashScreen,
} from './pages/OnboardingAndHome';
import {
  AboutScreen,
  AchievementsScreen,
  CertificatesScreen,
  LeaderboardScreen,
} from './pages/StudentProgressPages';
import { TrapHunterPage } from './pages/TrapHunterPage';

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
          {renderScreen()}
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
