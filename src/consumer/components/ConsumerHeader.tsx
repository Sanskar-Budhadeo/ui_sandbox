import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Button } from '@/components/ui/button';
import {
  User,
  LogOut,
  CreditCard,
  Settings,
  Bell,
  Search,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { LanguageSelector } from '@/components/translation/LanguageSelector';
import { cn } from '@/lib/utils';
import { LayoutModeToggle } from '@/components/layout/LayoutModeToggle';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

const pageTitleMap: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/reports': 'Reports',
  '/profile': 'Profile',
  '/subscription': 'Subscription',
  '/scan': 'Scan',
};

const getPageTitle = (pathname: string) => {
  if (pageTitleMap[pathname]) return pageTitleMap[pathname];
  if (pathname.startsWith('/reports')) return 'Reports';
  if (pathname.startsWith('/skin-analysis')) return 'Skin Analysis';
  if (pathname.startsWith('/hair-analysis')) return 'Hair Analysis';
  if (pathname.startsWith('/medicine-analysis')) return 'Medicine Analysis';
  if (pathname.startsWith('/cosmetic-analysis')) return 'Cosmetic Analysis';
  return null;
};

export const ConsumerHeader = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const getUserInitials = () => {
    if (!user?.email) return 'U';
    return user.email.charAt(0).toUpperCase();
  };

  const authedRoutes = ['/dashboard', '/scan', '/reports', '/report', '/profile'];
  const isAuthedRoute = authedRoutes.some((route) =>
    location.pathname.startsWith(route),
  );
  const sidebarVisible = isAuthedRoute && !!user && location.pathname !== '/scan';
  const showLogo = !sidebarVisible;
  const pageTitle = sidebarVisible ? getPageTitle(location.pathname) : null;

  return (
    <header
      className={cn(
        'fixed top-0 right-0 z-nav transition-all duration-300',
        'bg-card/85 backdrop-blur-xl border-b border-neutral-100',
        sidebarVisible ? 'left-0 md:left-16 md:peer-hover/sidenav:left-60 md:peer-focus-within/sidenav:left-60' : 'left-0',
      )}
    >
      <div className="h-14 px-5 flex items-center justify-between">
        {/* Left: Logo (public) or page title (authed) */}
        {showLogo ? (
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="relative w-9 h-9 rounded-xl bg-card ring-1 ring-border flex items-center justify-center overflow-hidden shadow-sm">
              <img
                src={MEDIKNO_LOGO_URL}
                alt="Medikno"
                className="w-7 h-7 object-contain"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-scoring-excellent border-2 border-card" />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-[15px] font-semibold text-foreground tracking-tight">
                Medikno
              </span>
              <span className="text-[9px] text-muted-foreground/80 uppercase tracking-[0.2em] mt-0.5">
                Wellness
              </span>
            </div>
          </Link>
        ) : (
          <div className="flex items-center gap-3">
            {pageTitle && (
              <h1 className="text-[15px] font-semibold text-foreground tracking-tight">
                {pageTitle}
              </h1>
            )}
          </div>
        )}




        {/* Right cluster */}
        <div className="flex items-center gap-1">
          {sidebarVisible && (
            <button
              type="button"
              onClick={() => navigate('/reports')}
              className="hidden md:inline-flex items-center gap-2 h-8 px-3 mr-1 rounded-full bg-neutral-50 hover:bg-neutral-100 border border-neutral-100 text-xs text-muted-foreground transition-colors"
              aria-label="Search reports"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search reports…</span>
            </button>
          )}

          <div className="hidden md:flex"><LayoutModeToggle /></div>
          <LanguageSelector variant="compact" />

          {user && <NotificationCenter />}


          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="ml-1 w-8 h-8 rounded-full bg-neutral-900 text-white flex items-center justify-center text-xs font-semibold hover:opacity-90 transition-opacity"
                  aria-label="Account menu"
                >
                  {getUserInitials()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 p-1.5 rounded-2xl">
                <DropdownMenuLabel className="px-3 pt-2 pb-2">
                  <div className="flex flex-col space-y-0.5">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {user.email}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Premium member
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => navigate('/profile')}
                  className="cursor-pointer rounded-lg text-[13px]"
                >
                  <User className="mr-2.5 h-4 w-4 text-muted-foreground" />
                  Profile settings
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => navigate('/notifications')}
                  className="cursor-pointer rounded-lg text-[13px]"
                >
                  <Bell className="mr-2.5 h-4 w-4 text-muted-foreground" />
                  Notifications
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => navigate('/subscription')}
                  className="cursor-pointer rounded-lg text-[13px]"
                >
                  <CreditCard className="mr-2.5 h-4 w-4 text-muted-foreground" />
                  View Subscription
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="cursor-pointer rounded-lg text-[13px] text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2.5 h-4 w-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-1.5 ml-1">
              <Link to="/login">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[13px] h-8 px-3 rounded-full hover:bg-neutral-50"
                >
                  Sign in
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  size="sm"
                  className="text-[13px] h-8 px-4 rounded-full bg-foreground text-background hover:bg-foreground/90"
                >
                  Get started
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
