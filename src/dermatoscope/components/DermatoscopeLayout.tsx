import { LanguageMenuButton } from '@/shared/components/settings/LanguageMenuButton';
import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Home, Camera, FileText, User, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useDoctorAuth } from '@/shared/hooks/useDoctorAuth';
import { Badge } from '@/components/ui/badge';

interface DermatoscopeLayoutProps {
  children: React.ReactNode;
  title?: string;
  showBottomNav?: boolean;
  showHeader?: boolean;
  headerRight?: React.ReactNode;
  headerLeft?: React.ReactNode;
}

const navItems = [
  { to: '/dermatoscope', label: 'Home', icon: Home, exact: true },
  { to: '/dermatoscope/live', label: 'Live', icon: Camera },
  { to: '/dermatoscope/reports', label: 'Reports', icon: FileText },
  { to: '/dermatoscope/profile', label: 'Profile', icon: User },
];

export const DermatoscopeLayout: React.FC<DermatoscopeLayoutProps> = ({
  children,
  title = 'Dermatoscope',
  showBottomNav = true,
  showHeader = true,
  headerRight,
  headerLeft,
}) => {
  const { doctorProfile } = useDoctorAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/dermatoscope-login');
  };

  return (
    <div className="min-h-screen bg-neutral-950/95 flex justify-center items-start md:py-4 selection:bg-emerald-500/30">
      <div className="w-full max-w-md h-[100dvh] md:h-auto md:min-h-[92vh] md:max-h-[92vh] md:rounded-2xl bg-background shadow-2xl md:border border-emerald-500/20 relative flex flex-col overflow-y-auto overflow-x-hidden">
        {showHeader && (
          <header
            className="sticky top-0 left-0 right-0 z-nav bg-[#0a0a0a] text-white border-b border-emerald-500/20 shadow-sm shrink-0"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
          >
            <div className="flex items-center justify-between px-4 h-14">
              <div className="flex items-center gap-2 min-w-0">
                {headerLeft ?? (
                  <>
                    <img
                      src={MEDIKNO_LOGO_URL}
                      alt="Medikno"
                      className="h-7 w-7 rounded-lg object-contain bg-white/10 border border-white/15 p-0.5"
                    />
                    <div className="h-5 w-px bg-emerald-500/30" />
                    <span className="font-semibold text-sm text-white truncate">{title}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {headerRight}
                <LanguageMenuButton className="text-white/70 hover:text-white hover:bg-white/10" />
                {doctorProfile?.clinic_name && (
                  <Badge
                    variant="secondary"
                    className="text-[10px] hidden sm:inline-flex max-w-[100px] truncate bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
                  >
                    {doctorProfile.clinic_name}
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  className="h-8 w-8 text-white/70 hover:text-white hover:bg-white/10"
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </header>
        )}

        <main className={cn('flex-1 flex flex-col', showBottomNav && 'pb-4')}>
          {children}
        </main>

        {showBottomNav && (
          <nav
            className="sticky bottom-0 left-0 right-0 z-nav bg-card border-t border-border shadow-lg shrink-0 mt-auto"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            <div className="grid grid-cols-4 h-16">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.exact}
                    className={cn(
                      'flex flex-col items-center justify-center gap-0.5 transition-colors relative',
                      isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                    )}
                  >
                    {isActive && (
                      <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary rounded-full" />
                    )}
                    <Icon className={cn('w-5 h-5', isActive && 'scale-110')} strokeWidth={isActive ? 2.5 : 2} />
                    <span className={cn('text-[10px] font-medium', isActive && 'font-semibold')}>
                      {item.label}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};

export default DermatoscopeLayout;
