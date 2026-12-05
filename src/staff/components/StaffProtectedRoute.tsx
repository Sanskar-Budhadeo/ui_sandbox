/* eslint-disable no-restricted-syntax -- portal shell header or full-screen state; its own title is intentional */
import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Loader2 } from 'lucide-react';
import { StaffRole, hasStaffRole, STAFF_ROLE_LABELS } from '@/config/roleConfig';
import { Button } from '@/components/ui/button';
import { STAFF_LANDING_ROUTE } from '../lib/staffLanding';

interface StaffProtectedRouteProps {
  children: React.ReactNode;
  /** Minimum role in the staff hierarchy (kept for backwards compatibility). */
  requiredRole?: StaffRole;
  /** Explicit list of staff roles allowed on this route. branch_admin always passes. */
  allowedRoles?: StaffRole[];
}

export const StaffProtectedRoute = ({ children, requiredRole, allowedRoles }: StaffProtectedRouteProps) => {
  const { isStaff, staffProfile, loading, user, logout } = useStaffAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      console.warn('⏰ StaffProtectedRoute: Loading timed out after 8s');
      setTimedOut(true);
    }, 8000);
    return () => clearTimeout(timer);
  }, []);

  // Show loading unless timed out
  if (loading && !timedOut) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Timed out or finished loading with no user -> login
  if (!user) {
    console.log('🚨 STAFF ROUTE: No user found, redirecting to login');
    return <Navigate to="/portal-login" state={{ from: location }} replace />;
  }

  // Timed out with user but no staff profile
  if ((timedOut || !loading) && !isStaff) {
    console.log('🚨 STAFF ROUTE: User is not staff or profile failed to load');
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold mb-2">Unable to Load Staff Profile</h1>
          <p className="text-muted-foreground mb-4">
            We couldn't load your staff profile. This may be a temporary issue.
          </p>
          <div className="flex gap-3 justify-center">
            <Button variant="outline" onClick={() => window.location.reload()}>
              Retry
            </Button>
            <Button variant="destructive" onClick={() => logout()}>
              Logout
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Check if staff account is active
  if (staffProfile && !staffProfile.is_active) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Account Inactive</h1>
          <p className="text-muted-foreground">
            Your staff account has been deactivated. Please contact your administrator.
          </p>
        </div>
      </div>
    );
  }

  // Check role requirements
  if (requiredRole && staffProfile) {
    const userStaffRole = staffProfile.staff_role as StaffRole;
    if (!hasStaffRole(userStaffRole, requiredRole)) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
            <p className="text-muted-foreground">
              You don't have permission to access this page.
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Required role: {requiredRole} (Your role: {staffProfile.staff_role})
            </p>
          </div>
        </div>
      );
    }
  }

  // Explicit allow-list check (lateral roles, e.g. only pharmacist in Pharmacy)
  if (allowedRoles?.length && staffProfile) {
    const userStaffRole = staffProfile.staff_role as StaffRole;
    const permitted = userStaffRole === 'branch_admin' || userStaffRole === 'manager' || allowedRoles.includes(userStaffRole);
    if (!permitted) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="text-center max-w-sm">
            <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
            <p className="text-muted-foreground">
              This section is limited to {allowedRoles.map((r) => STAFF_ROLE_LABELS[r]).join(', ')}.
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              Your role: {STAFF_ROLE_LABELS[userStaffRole] ?? staffProfile.staff_role}
            </p>
            <Button className="mt-4" variant="outline" onClick={() => navigate(STAFF_LANDING_ROUTE)}>
              Back to calendar
            </Button>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};
