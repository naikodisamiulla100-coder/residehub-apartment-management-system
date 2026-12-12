import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../utils/validators';

export function LoadingScreen({ message = 'Loading ResideHub...' }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-tealaccent-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-600">{message}</p>
      </div>
    </div>
  );
}

export default function ProtectedRoute({ allowedRoles, children }) {
  const { session, profile, loading } = useAuth();

  if (loading) return <LoadingScreen />;
  if (!session || !profile) return <Navigate to="/login" replace />;

  if (profile.status === 'inactive') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="card max-w-md p-6 text-center">
          <h2 className="text-lg font-bold text-slate-900">Account Deactivated</h2>
          <p className="text-sm text-slate-600 mt-2">
            Your account is currently marked inactive. Please contact the apartment administrator.
          </p>
        </div>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return <Navigate to={getHomeRouteForRole(profile.role)} replace />;
  }

  return children;
}
