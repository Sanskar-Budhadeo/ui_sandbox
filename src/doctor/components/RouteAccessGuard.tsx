/* eslint-disable no-restricted-syntax -- portal shell header or full-screen state; its own title is intentional */
import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { usePortalAccess } from '@/doctor/hooks/usePortalAccess';

interface Props {
  routeKey: string;
  /** If true, evaluates against admin-routes-on-doctor map instead of doctor map. */
  isAdmin?: boolean;
  children: ReactNode;
}

/**
 * Hides a doctor-portal page when its toggle has been turned off
 * in Clinic Settings → Portal Access.
 */
export const RouteAccessGuard = ({ routeKey, isAdmin, children }: Props) => {
  const { loading, isRouteEnabled, isAdminRouteEnabled } = usePortalAccess();
  if (loading) return <>{children}</>;
  const enabled = isAdmin ? isAdminRouteEnabled(routeKey) : isRouteEnabled(routeKey);
  if (enabled) return <>{children}</>;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
      <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-4">
        <Lock className="h-6 w-6 text-muted-foreground" />
      </div>
      <h1 className="text-xl font-semibold mb-2">Section unavailable</h1>
      <p className="text-sm text-muted-foreground max-w-md mb-6">
        This section has been disabled by your clinic admin. Contact them if you
        need access.
      </p>
      <Button asChild variant="outline">
        <Link to="/doctor">Back to Calendar</Link>
      </Button>
    </div>
  );
};
