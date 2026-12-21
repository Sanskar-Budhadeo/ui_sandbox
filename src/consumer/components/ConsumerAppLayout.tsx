import { LogOut } from "lucide-react";
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from "@/consumer/hooks/useAuth";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { Navigation } from "@/components/Navigation";
import { ConsumerHeader } from "@/consumer/components/ConsumerHeader";
import { EnhancedMobileNavigation } from "@/components/mobile/EnhancedMobileNavigation";
import { ArrowLeft, Settings, Plus, Scan, Edit, Calendar, CreditCard, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';
import { FamilySwitcher } from '@/consumer/components/FamilySwitcher';
import { usePatientPortalBranding } from '@/hooks/usePatientPortalBranding';
import { useMobileHeaderOverride } from '@/lib/mobileHeaderOverride';



// Route-to-title mapping for dynamic header
const getPageTitle = (pathname: string): string => {
  const routes: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/reports': 'Health Reports',
    '/profile': 'Profile',
    '/doctor-visits': 'Doctor Visits',
    '/prescriptions': 'Prescriptions',
    '/messages': 'Messages',
    '/wallet': 'Wallet',
    '/bills': 'Bills & Payments',
    '/loyalty': 'Loyalty Points',
    '/my-documents': 'My Documents',
    '/notifications': 'Notifications',
    
    '/my-journey': 'My Journey',
    '/scan': 'Scan Product',
    '/book-appointment': 'Book Appointment',
    '/subscription': 'Subscription',
    '/quick-scan': 'Quick Scan',
    '/support': 'Support',
    '/diet': 'Diet',
    '/lifestyle': 'Lifestyle',
    '/diet/scan': 'Scan',
    '/diet/insights': 'Diet Insights',
    '/diet/family-meal': 'Family Meal',
    '/diet/blood-test': 'Blood Test',
    '/diet/coach': 'Diet Coach',
    '/family': 'Family Profiles',
    '/treatment-plans': 'Treatment Plans',
    '/book-lab-test': 'Book Lab Test',
    '/support/my-tickets': 'My Tickets',
    '/diet/labels': 'Label History',
    '/diet/history': 'Diet History',
    '/diet/optimize': 'Optimise with AI',
    '/virtual-consultation': 'Virtual Consultation',
  };
  
  // Check for dynamic routes
  if (pathname.includes('/hair-analysis/')) return 'Hair Analysis';
  if (pathname.includes('/skin-analysis/')) return 'Skin Analysis';
  if (pathname.includes('/medicine-analysis/')) return 'Medicine Analysis';
  if (pathname.includes('/cosmetic-analysis/')) return 'Cosmetic Analysis';
  if (pathname.includes('/analysis-report/')) return 'Analysis Report';
  if (pathname.includes('/reports/')) return 'Report Details';
  
  return routes[pathname] || 'Medikno';
};

// Context-aware header action configuration
interface HeaderAction {
  icon: React.ElementType;
  label: string;
  path: string;
}

const getHeaderAction = (pathname: string): HeaderAction => {
  const actions: Record<string, HeaderAction> = {
    '/dashboard': { icon: Scan, label: 'Scan', path: '/scan' },
    '/reports': { icon: Plus, label: 'New', path: '/scan' },
    '/doctor-visits': { icon: Calendar, label: 'Book', path: '/book-appointment' },
    '/wallet': { icon: Plus, label: 'Add', path: '/wallet' },
    '/messages': { icon: Bell, label: 'All', path: '/notifications' },
    '/notifications': { icon: Settings, label: 'Settings', path: '/profile' },
    '/my-documents': { icon: Plus, label: 'Upload', path: '/my-documents' },
  };
  
  return actions[pathname] || { icon: Settings, label: 'Settings', path: '/profile' };
};

// Check if back button should be shown
const shouldShowBackButton = (pathname: string): boolean => {
  const noBackRoutes = ['/', '/dashboard'];
  return !noBackRoutes.includes(pathname);
};

const MobileHeader = ({ pathname }: { pathname: string }) => {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const override = useMobileHeaderOverride();
  const title = override?.title || getPageTitle(pathname);
  const showBack = !!override || shouldShowBackButton(pathname);

  const handleBack = () => {
    if (override) return override.onBack();
    // Smart back navigation based on current route
    if (pathname === '/profile') {
      navigate('/dashboard');
    } else if (pathname.includes('/reports/') || 
        pathname.includes('/analysis-report/') || 
        pathname.includes('/hair-analysis/') || 
        pathname.includes('/skin-analysis/') ||
        pathname.includes('/medicine-analysis/') ||
        pathname.includes('/cosmetic-analysis/')) {
      navigate('/reports');
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard');
    }
  };

  const headerAction = getHeaderAction(pathname);
  const ActionIcon = headerAction.icon;
  const { branding } = usePatientPortalBranding();
  const brandLogo = branding.logoUrl || MEDIKNO_LOGO_URL;
  const brandName = branding.logoUrl ? branding.name : 'Medikno';

  return (
    <header className="consumer-mobile-header fixed top-0 left-0 right-0 z-nav bg-card/95 backdrop-blur-xl border-b border-border safe-area-pt">
      <div className="flex items-center justify-between h-14 px-3">
        <div className="flex items-center gap-2 min-w-0">
          {showBack && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleBack}
              className="p-0 h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-neutral-50"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}
          <div className="relative w-7 h-7 rounded-lg bg-card ring-1 ring-border flex items-center justify-center overflow-hidden shadow-sm shrink-0">
            <img
              src={brandLogo}
              alt={brandName}
              className="w-5 h-5 object-contain"
              onError={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                if (img.src !== MEDIKNO_LOGO_URL) img.src = MEDIKNO_LOGO_URL;
              }}
            />
            {!showBack && (
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-scoring-excellent border-2 border-card" />
            )}
          </div>

          <h1 className="text-[15px] font-semibold text-foreground tracking-tight truncate">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <FamilySwitcher />
          {pathname === '/profile' ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => { await signOut(); navigate('/login', { replace: true }); }}
              className="h-8 px-2.5 gap-1 rounded-full text-destructive hover:bg-destructive/10"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" />
              <span className="text-xs font-semibold">Log out</span>
            </Button>
          ) : (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(headerAction.path)}
            className="p-0 h-8 w-8 rounded-full text-muted-foreground hover:text-foreground hover:bg-neutral-50 flex items-center justify-center"
            aria-label={headerAction.label}
          >
            <ActionIcon className="h-4 w-4" />
          </Button>
          )}
        </div>

      </div>
    </header>
  );
};

interface AppLayoutProps {
  children: React.ReactNode;
}

export const ConsumerAppLayout: React.FC<AppLayoutProps> = ({ children }) => {
  const { user } = useAuth();
  const { isMobile } = useMobileDetection();
  const location = useLocation();

  if (!user) {
    return <>{children}</>;
  }

  // Mobile devices: always use bottom navigation
  if (isMobile) {
    // Redesigned mobile routes render their own shell (frosted header, floating dock, etc.)
    // /dashboard has MobileDashboardRedesign; /scan has its own scanner chrome.
    const isRedesignedMobileRoute =
  location.pathname === "/dashboard" ||
  location.pathname === "/scan" ||
  location.pathname.startsWith("/scan/") ||
  location.pathname === "/reports" ||
  location.pathname === "/profile" ||
  location.pathname === "/diet" ||
  location.pathname === "/diet/scan" ||
  location.pathname === "/diet/family-meal" ||
  location.pathname === "/diet/blood-test" ||
  location.pathname === "/diet/insights" ||
  location.pathname === "/diet/labels" ||
  location.pathname === "/diet/history" ||
  location.pathname === "/diet/optimize";

    if (isRedesignedMobileRoute) {
      return <>{children}</>;
    }

    // Pages that render their own header should not get the default MobileHeader.
    const hasOwnHeader = /\/diet\/(meal|label)\/[^/]+$/.test(location.pathname);

    // Pages that should hide the bottom tab bar (own action bar / own dock).
    const hideBottomNav =
      /^\/(skin-analysis|hair-analysis|cosmetic-analysis|medicine-analysis|hair-product-analysis|analysis-report)\//.test(
        location.pathname
      );

    return (
      <div className="consumer-mobile-shell bg-background">
        {!hasOwnHeader && <MobileHeader pathname={location.pathname} />}
        <main className="consumer-mobile-main transition-all duration-300">
          {children}
        </main>
        {!hideBottomNav && <EnhancedMobileNavigation />}
      </div>
    );
  }

  // Desktop: always use left sidebar navigation
  // Hide navigation for scan page
  if (location.pathname === '/scan') {
    return (
      <div className="min-h-screen bg-background">
        <main className="transition-all duration-300">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-background">
      <Navigation />
      <ConsumerHeader />
      <main className="pl-16 peer-hover/sidenav:pl-60 peer-focus-within/sidenav:pl-60 pt-14 min-h-screen transition-[padding] duration-300 ease-out">
        {children}
      </main>
    </div>
  );
};