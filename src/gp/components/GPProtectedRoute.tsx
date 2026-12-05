import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useGPAuth } from '../hooks/useGPAuth';

interface GPProtectedRouteProps {
  children: React.ReactNode;
}

export const GPProtectedRoute: React.FC<GPProtectedRouteProps> = ({ children }) => {
  const { isGP, user, loading } = useGPAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/portal-login" state={{ from: location, returnTo: '/gp' }} replace />;
  }

  if (!isGP) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
