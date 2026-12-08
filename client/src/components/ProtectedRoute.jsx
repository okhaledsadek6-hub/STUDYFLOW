import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';

// Route guard: redirects anonymous visitors to /login and shows "forbidden" when the role is not allowed.
export default function ProtectedRoute({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <p className="state" role="status">Loading...</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="state error" role="alert">
        <h1>Access denied</h1>
        <p>Your role ({user.role}) cannot open this page.</p>
      </div>
    );
  }
  return <Outlet />;
}
