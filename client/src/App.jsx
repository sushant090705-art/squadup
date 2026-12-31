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

import ProtectedRoute from './components/ProtectedRoute';
import ThemeToggle from './components/ThemeToggle';

// Landing and Dashboard have the toggle in their own header.
function FloatingThemeToggle() {
  const { pathname } = useLocation();
  if (pathname === '/' || pathname === '/dashboard') return null;
  return <ThemeToggle floating />;
}

function App() {
  return (
    <BrowserRouter>
      <FloatingThemeToggle />
      <Routes>
        <Route path="/" element={<LandingPage />} />

        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />

        {/* Public page: anyone with the scrim link can view published results. */}
        <Route
          path="/scrims/:scrimId/leaderboard"
          element={<ScrimLeaderboard />}
        />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
        </Route>

        <Route path="*" element={<Navigate to="/register" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;