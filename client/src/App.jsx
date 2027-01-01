import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';

import Register from './pages/Register';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import ScrimLeaderboard from './pages/ScrimLeaderboard';
import LandingPage from './pages/LandingPage';
import SquadInvitePage from './pages/SquadInvitePage';
import AdminPanel from './pages/AdminPanel';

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
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;