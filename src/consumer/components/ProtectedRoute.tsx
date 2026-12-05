import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { useUserProfile } from '@/hooks/useUserProfile';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { user, loading } = useAuth();
  const roles = useUserRoles();
  const { profileCompleted, userRole, isLoading: profileLoading } = useUserProfile();
  const location = useLocation();
  const [authInitialized, setAuthInitialized] = useState(false);
  const [timedOut, setTimedOut] = useState(false);

  // Loading timeout - prevent infinite spinner
  useEffect(() => {
    if (!loading || authInitialized) return;

    const timer = setTimeout(() => {
      console.warn('⏰ PROTECTED ROUTE: Loading timed out after 8s');
      setTimedOut(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, [loading, authInitialized]);

  useEffect(() => {
    if (!loading) {
      setAuthInitialized(true);
    }
  }, [loading]);

  const isDoctorRoute = location.pathname.startsWith('/doctor');

  // Early redirect based on user_metadata (no DB calls needed)
  if (user && authInitialized) {
    const userType = user.user_metadata?.user_type;
    if (userType === 'branch_staff' && !location.pathname.startsWith('/staff')) {
      return <Navigate to="/staff/calendar" replace />;
    }
    if (userType === 'doctor' && !isDoctorRoute) {
      return <Navigate to="/doctor" replace />;
    }
    if (userType === 'admin' && !location.pathname.startsWith('/admin')) {
      return <Navigate to="/admin/dashboard" replace />;
    }
  }

  // Only block on auth itself — role/profile resolve in background.
  // This eliminates the multi-second spinner on every navigation.
  // Never treat a slow restore as signed out — keep waiting for the saved login.
  if (loading && !authInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // No user → login
  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (isDoctorRoute) {
    return <>{children}</>;
  }

  // Wait for roles before rendering consumer screens, so non-consumer accounts
  // never briefly land inside the patient portal (and never trigger its queries).
  if (roles.loading && !timedOut) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect non-consumer users to their portal once roles are known.
  if (!roles.loading && roles.primaryRole && roles.primaryRole !== 'consumer') {
    switch (roles.primaryRole) {
      case 'admin':
        return <Navigate to="/admin/dashboard" replace />;
      case 'doctor':
        return <Navigate to="/doctor" replace />;
      case 'staff':
        return <Navigate to="/staff/calendar" replace />;
      default:
        break;
    }
  }

  if (!profileLoading && userRole === 'doctor') {
    return <Navigate to="/doctor" replace />;
  }

  if (!profileLoading && !profileCompleted && location.pathname !== '/profile-setup' && userRole !== 'doctor') {
    return <Navigate to="/profile-setup" replace />;
  }

  return <>{children}</>;
};
