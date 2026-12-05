
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useDoctorAuth } from '../hooks/useDoctorAuth';

interface DoctorProtectedRouteProps {
  children: React.ReactNode;
}

export const DoctorProtectedRoute = ({ children }: DoctorProtectedRouteProps) => {
  const { isDoctor, doctorProfile, loading, user } = useDoctorAuth();
  const location = useLocation();

  // Show loading while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect to unified login if not authenticated
  if (!user) {
    console.log('🚨 DOCTOR ROUTE: No user found, redirecting to login');
    console.log('🚨 DOCTOR ROUTE: Current path:', location.pathname);
    console.log('🚨 DOCTOR ROUTE: Auth states:', { isDoctor, loading, user: !!user });
    return <Navigate to="/portal-login" state={{ from: location }} replace />;
  }

  // Redirect to home if authenticated but not a doctor (prevents redirect loop)
  if (!isDoctor) {
    console.log('🚨 DOCTOR ROUTE: User is not a doctor, redirecting to home');
    return <Navigate to="/" replace />;
  }

  // For doctors, we don't need to check profile_completed since they have their own profile system
  // The doctor_profiles table handles their profile completion separately
  return <>{children}</>;
};
