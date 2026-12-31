
import { Navigate, Outlet, useLocation } from 'react-router-dom';

function ProtectedRoute() {
  const token = localStorage.getItem('squadup_token');
  const location = useLocation();

  if (!token) {
    // Come back to the same page (e.g. a shared scrim link) after login.
    const next = `${location.pathname}${location.search}`;
    const to = next && next !== '/dashboard' ? `/login?next=${encodeURIComponent(next)}` : '/login';
    return <Navigate to={to} replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
