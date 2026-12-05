import { ReactNode } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRouteAccess } from '@/hooks/useRouteAccess';
import { matchRouteByPath } from '@/config/portalRouteCatalog';

interface Props {
  /** Caller's effective role key — resolved by the parent layout. */
  roleKey: string | null | undefined;
  /** Where to send the user when blocked. */
  fallbackHref: string;
  children: ReactNode;
}

/**
 * Generic gate that wraps a portal layout's children. Looks up the
 * current pathname in the route catalog and, if the matched route is
 * disabled for the caller's role, renders a blocked screen.
 */
export const PortalRouteGate = ({ roleKey, fallbackHref, children }: Props) => {
  const { pathname } = useLocation();
  const { isRouteEnabled, loading } = useRouteAccess(roleKey);

  if (loading) return <>{children}</>;

  const match = matchRouteByPath(pathname);
  if (!match) return <>{children}</>;
  if (isRouteEnabled(match.key)) return <>{children}</>;

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center">
      <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-4">
        <Lock className="h-6 w-6 text-muted-foreground" />
      </div>
      <h1 className="text-xl font-semibold mb-2">Section unavailable</h1>
      <p className="text-sm text-muted-foreground max-w-md mb-6">
        Access to this section has been turned off by your clinic owner.
        Contact them if you need access.
      </p>
      <Button asChild variant="outline">
        <Link to={fallbackHref}>Go back</Link>
      </Button>
    </div>
  );
};
