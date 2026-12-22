import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldX, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDashboardPathForRole } from '../utils/routeAccess';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  // Never render protected content before authentication is verified
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <LoadingSpinner label="Verifying authentication..." />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    const requested = `${location.pathname}${location.search || ''}`;
    const loginUrl = `/login?redirect=${encodeURIComponent(requested)}`;
    return (
      <Navigate
        to={loginUrl}
        state={{ from: location, reason: 'Please login to access this panel.' }}
        replace
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const homeDashboard = getDashboardPathForRole(user.role);
    return (
      <div className="flex min-h-[65vh] items-center justify-center p-6">
        <div className="card max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-600">
            <ShieldX className="h-7 w-7" />
          </div>
          <h2 className="text-xl font-bold text-gray-900">Unauthorized (403)</h2>
          <p className="mt-2 text-sm font-medium text-red-700">
            You are not authorized to access this resource.
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Signed in as <strong className="capitalize">{user.role.replace(/_/g, ' ')}</strong>.
          </p>
          <Link to={homeDashboard} className="btn-primary mt-6">
            <ArrowLeft className="h-4 w-4" /> Go to My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return children;
}
