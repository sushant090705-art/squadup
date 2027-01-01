import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';

import { lazy, Suspense } from 'react';

// Each page downloads only when it is opened, so the first screen (and the
// Android app) starts faster.
const Register = lazy(() => import('./pages/Register'));
const Login = lazy(() => import('./pages/Login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Profile = lazy(() => import('./pages/Profile'));
const ScrimLeaderboard = lazy(() => import('./pages/ScrimLeaderboard'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const SquadInvitePage = lazy(() => import('./pages/SquadInvitePage'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

function PageLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#0b0418]">
      <div className="h-9 w-9 animate-spin rounded-full border-4 border-purple-500/30 border-t-purple-400" aria-label="Loading" />
    </div>
  );
}

import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';
import ThemeToggle from './components/ThemeToggle';
import { isInstalledApp, isLoggedIn } from './utils/appEnv';

// Landing and Dashboard have the toggle in their own header.
function FloatingThemeToggle() {
  const { pathname } = useLocation();
  if (pathname === '/' || pathname === '/dashboard') return null;
  return <ThemeToggle floating />;
}

// The installed app opens at "/": send signed-in players straight to
// their dashboard instead of the marketing page.
function Home() {
  if (isLoggedIn() && isInstalledApp()) return <Navigate to="/dashboard" replace />;
  return <LandingPage />;
}

function App() {
  return (
    <BrowserRouter>
      <FloatingThemeToggle />
      <ErrorBoundary>
      <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path="/" element={<Home />} />

        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Public page: anyone with the scrim link can view published results. */}
        <Route
          path="/scrims/:scrimId/leaderboard"
          element={<ScrimLeaderboard />}
        />

        {/* Public: preview of a squad invite link */}
        <Route path="/invite/:code" element={<SquadInvitePage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<AdminPanel />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;