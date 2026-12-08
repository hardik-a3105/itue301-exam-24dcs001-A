import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { roleHome } from '../utils/roleHome';

// No token -> back to login. Wrong role -> /my-parcels.
export default function ProtectedRoute({ role, children }) {
  const { token, role: userRole } = useAuth();
  if (!token) return <Navigate to="/" replace />;
  if (role && !(Array.isArray(role) ? role : [role]).includes(userRole)) return <Navigate to={roleHome(userRole)} replace />;
  return children;
}
