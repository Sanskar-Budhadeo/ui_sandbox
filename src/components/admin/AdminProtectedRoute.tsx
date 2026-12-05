import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/consumer/hooks/useAuth';
import { useUserRoles } from '@/hooks/useUserRoles';
import { AdminRole, AdminCapability, hasAdminRole, hasAdminCapability, isRestrictedAdminRole, ADMIN_ROLE_HOME_ROUTE } from '@/config/roleConfig';

interface AdminProtectedRouteProps {
  children: ReactNode;
  requiredRole?: AdminRole;
  /** Capability tag used by lateral roles (e.g. deployment_officer). */
  capability?: AdminCapability;
}

export const AdminProtectedRoute = ({ 
  children, 
  requiredRole,
  capability,
}: AdminProtectedRouteProps) => {
  const { user, loading: authLoading } = useAuth();
  const roles = useUserRoles();
  const location = useLocation();

  const loading = authLoading || roles.loading;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Not authenticated: send to unified login
  if (!user) {
    return <Navigate to="/portal-login" state={{ from: location }} replace />;
  }

  // Authenticated but not an admin at all
  if (!roles.isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
          <p className="text-muted-foreground">
            You don't have permission to access this page.
          </p>
        </div>
      </div>
    );
  }

  const userAdminRole = (roles.adminRole ?? 'analyst') as AdminRole;

  const denied = (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
        <p className="text-muted-foreground">
          You don't have permission to access this page.
        </p>
      </div>
    </div>
  );

  // Lateral roles (capability whitelist) only reach routes tagged with their capabilities
  if (isRestrictedAdminRole(userAdminRole)) {
    if (hasAdminCapability(userAdminRole, capability)) return <>{children}</>;
    // Untagged / out-of-scope route: send them to their own home instead of a dead end
    const home = ADMIN_ROLE_HOME_ROUTE[userAdminRole];
    if (home && location.pathname !== home) {
      return <Navigate to={home} replace />;
    }
    return denied;
  }

  // Check role requirements within admin hierarchy using centralized config
  if (requiredRole) {
    if (!hasAdminRole(userAdminRole, requiredRole)) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold mb-2">Access Denied</h1>
            <p className="text-muted-foreground">
              You don't have permission to access this page.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
};
