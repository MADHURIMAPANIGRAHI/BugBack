import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { CustomCursor } from './components/CustomCursor';
import { ScrollProgress } from './components/ScrollProgress';
import { LandingPage } from './features/landing/LandingPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { FacultyDashboard } from './features/faculty/FacultyDashboard';
import { ReportPage } from './features/faculty/ReportPage';
import { StudentDashboard } from './features/student/StudentDashboard';
import { ChallengePage } from './features/challenge/ChallengePage';

const FULLSCREEN_ROUTES = ['/login', '/register'];

function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={user.role === 'faculty' ? '/faculty' : '/student'} replace />;
  }
  return <LandingPage />;
}

function ComingNext({ title }) {
  return (
    <main className="mx-auto max-w-5xl px-5 py-12">
      <div className="rounded-xl border border-line bg-surface p-8">
        <h1 className="text-xl font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-sm text-ink-muted">Page will be wired in the next build step.</p>
      </div>
    </main>
  );
}

function AppShell() {
  const { pathname } = useLocation();
  const isFullscreen = FULLSCREEN_ROUTES.includes(pathname);

  return (
    <div className="min-h-screen bg-paper text-ink">
      {!isFullscreen && <ScrollProgress />}
      <CustomCursor />
      {!isFullscreen && <Navbar />}
      <Routes>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/faculty"
          element={
            <ProtectedRoute role="faculty">
              <FacultyDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/faculty/assignments/:id/report"
          element={
            <ProtectedRoute role="faculty">
              <ReportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student"
          element={
            <ProtectedRoute role="student">
              <StudentDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/challenges/:id"
          element={
            <ProtectedRoute role="student">
              <ChallengePage />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </BrowserRouter>
  );
}
