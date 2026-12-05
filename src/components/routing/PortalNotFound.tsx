import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PortalNotFoundProps {
  /** Portal name shown in the message, e.g. "Clinic Admin" */
  portal: string;
  /** Where "Back" should go */
  homeHref: string;
  homeLabel?: string;
}

/**
 * Real 404 for portal catch-all routes. Replaces the old "Coming Soon"
 * placeholder so broken navigation links are visible instead of looking
 * like unfinished features. Logs the attempted path for auditing.
 */
export function PortalNotFound({ portal, homeHref, homeLabel = 'Back to start' }: PortalNotFoundProps) {
  const location = useLocation();

  useEffect(() => {
    // Visible signal for broken menu links / stale bookmarks.
    console.warn(`[404] ${portal}: no route for "${location.pathname}${location.search}"`);
  }, [portal, location.pathname, location.search]);

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
        <AlertTriangle className="h-6 w-6 text-muted-foreground" />
      </div>
      <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
      <p className="mt-1 max-w-md text-sm text-muted-foreground">
        {portal} has no page at <code className="rounded bg-muted px-1 py-0.5">{location.pathname}</code>.
        The link may be out of date. Please use the menu, or report it if you reached this from inside the app.
      </p>
      <Button asChild className="mt-6">
        <Link to={homeHref}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {homeLabel}
        </Link>
      </Button>
    </div>
  );
}

export default PortalNotFound;
