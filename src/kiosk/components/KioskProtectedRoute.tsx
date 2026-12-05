import React, { useState, useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useKioskAuth } from '@/hooks/useKioskAuth';

interface KioskProtectedRouteProps {
  children: React.ReactNode;
}

export const KioskProtectedRoute: React.FC<KioskProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, loading, validateKioskSession } = useKioskAuth();
  const location = useLocation();
  const [isValidating, setIsValidating] = useState(true);
  const [isValid, setIsValid] = useState(false);

  useEffect(() => {
    // Wait until kiosk auth hook has finished initial load
    if (loading) {
      setIsValidating(true);
      return;
    }

    const checkSession = async () => {
      console.log('KioskProtectedRoute: Checking session, isAuthenticated:', isAuthenticated);
      
      if (!isAuthenticated) {
        console.log('KioskProtectedRoute: Not authenticated after load, will redirect');
        setIsValid(false);
        setIsValidating(false);
        return;
      }

      try {
        console.log('KioskProtectedRoute: Validating kiosk session...');
        const valid = await validateKioskSession();
        console.log('KioskProtectedRoute: Session validation result:', valid);
        setIsValid(valid);
      } catch (error) {
        console.error('KioskProtectedRoute: Session validation error:', error);
        setIsValid(false);
      } finally {
        setIsValidating(false);
      }
    };

    checkSession();
  }, [loading, isAuthenticated, validateKioskSession]);

  // Show loading while checking authentication or validating session
  if (loading || isValidating) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Redirect to kiosk login if not authenticated or session invalid
  if (!isAuthenticated || !isValid) {
    return <Navigate to="/kiosk/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
