import React, { lazy, Suspense } from "react";
import { PushBootstrap } from '@/components/notifications/PushBootstrap';
import { BrowserRouter, HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { isNativeApp } from "@/lib/platform";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from 'react-helmet-async';
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { ImpersonationBanner } from "@/components/admin/ImpersonationBanner";
import { WhatsAppVoipProvider } from "@/contexts/WhatsAppVoipContext";
import { BrandSplash } from "@/components/BrandSplash";


import { Toaster as Sonner } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { TranslationProvider } from "@/contexts/TranslationContext";
import { ClinicLanguageSync } from "@/components/translation/ClinicLanguageSync";
import { AuthProvider } from "@/contexts/AuthContext";
import { TenantProvider } from "@/contexts/TenantContext";
import { TenantAccessGate } from "@/components/tenant/TenantAccessGate";
import { lazyWithRetry } from "@/utils/lazyWithRetry";


// Lazy portal route trees — Rollup can then tree-shake unused portals out of
// each variant build (consumer, clinic, admin, gp, gp-derma, academy, etc.).
// lazyWithRetry recovers from stale chunk hashes after a deploy.
const ConsumerRoutes = lazyWithRetry(() => import("./consumer/ConsumerRoutes").then(m => ({ default: m.ConsumerRoutes })));
const StallDisplay = lazyWithRetry(() => import("./pages/StallDisplay"));
const DoctorRoutes = lazyWithRetry(() => import("./doctor/DoctorRoutes").then(m => ({ default: m.DoctorRoutes })));
const AdminRoutes = lazyWithRetry(() => import("./admin/AdminRoutes").then(m => ({ default: m.AdminRoutes })));
const AttendanceApp = lazyWithRetry(() => import("./attendance/AttendanceApp"));
const StaffRoutes = lazyWithRetry(() => import("./staff/StaffRoutes").then(m => ({ default: m.StaffRoutes })));
const KioskRoutes = lazyWithRetry(() => import("./kiosk/KioskRoutes").then(m => ({ default: m.KioskRoutes })));
const ClinicAdminRoutes = lazyWithRetry(() => import("./clinic-admin/ClinicAdminRoutes").then(m => ({ default: m.ClinicAdminRoutes })));
const DermatoscopeRoutes = lazyWithRetry(() => import("./dermatoscope/DermatoscopeRoutes").then(m => ({ default: m.DermatoscopeRoutes })));
const GPRoutes = lazyWithRetry(() => import("./gp/GPRoutes").then(m => ({ default: m.GPRoutes })));
const GPDermaRoutes = lazyWithRetry(() => import("./gp-derma/GPDermaRoutes").then(m => ({ default: m.GPDermaRoutes })));
const AcademyRoutes = lazyWithRetry(() => import("./academy/AcademyRoutes").then(m => ({ default: m.AcademyRoutes })));

const DermatoscopeLogin = lazyWithRetry(() =>
  import("./dermatoscope/pages/DermatoscopeLogin").then(m => ({ default: m.DermatoscopeLogin }))
);
const WhatsAppCommunicationHubPage = lazyWithRetry(() => import("./pages/WhatsAppCommunicationHubPage"));
const TeamChatHubPage = lazyWithRetry(() => import("./pages/TeamChatHubPage"));

import UnifiedLogin from "./pages/UnifiedLogin";
import UnifiedRegister from "./pages/UnifiedRegister";
import ResetPassword from "./pages/ResetPassword";
import ScheduleDemo from "./pages/ScheduleDemo";
import Unsubscribe from "./pages/Unsubscribe";
import ApiDocs from "./pages/ApiDocs";
import DeletionRequest from "./pages/DeletionRequest";
import { QADashboard } from "./pages/QADashboard";
import { Beaker } from "lucide-react";
import {
  isGpDermaVariant,
  isClinicVariant,
  isAdminVariant,
  isGpVariant,
  isAcademyVariant,
  isKioskVariant,
  isAttendanceVariant,
  isDermatoscopeVariant,
  isConsumerVariant,
} from "./lib/appVariant";
import { getHostPortalKey } from "./lib/portalUrls";
import { ExternalPortalRedirect } from "./components/routing/ExternalPortalRedirect";
import { publicPatientRoutes } from "./components/routing/publicPatientRoutes";

/**
 * The consumer app must only ever serve consumer + public pages.
 * Two independent conditions, so a mis-tagged build can't leak the portals:
 *   1. the build was made for the consumer variant, or
 *   2. it is being served from example.com / example.com.
 */
const consumerScopeOnly = () => isConsumerVariant() || getHostPortalKey() === 'consumer';
const GPDermaOnboarding = lazyWithRetry(() =>
  import("./gp-derma/pages/GPDermaOnboarding").then(m => ({ default: m.GPDermaOnboarding }))
);
const hasSeenGpDermaOnboarding = () =>
  typeof window !== 'undefined' && window.localStorage.getItem('gpderma_onboarding_v1') === '1';
import { installSessionKeepalive } from "./lib/sessionKeepalive";


const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      refetchOnWindowFocus: false,
      // Must stay enabled: cross-screen `invalidateQueries` marks inactive
      // queries stale, and mounting the screen again is the only trigger left
      // to pick up the fresh rows (focus/reconnect refetching is off).
      refetchOnMount: true,
      refetchOnReconnect: false,
      // NOTE: deliberately no global `placeholderData` — carrying previous data
      // across query keys would flash one patient's data on another's page.

      retry: 1,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
    },
  },
});

installSessionKeepalive(queryClient);

/**
 * Warm up the route chunk that matches the current URL (or the variant build)
 * as soon as the browser is idle, so the Suspense fallback doesn't stall the
 * first navigation. Each import() is safe to call repeatedly — Vite dedupes.
 */
const prefetchRouteChunks = () => {
  const runners: Array<() => Promise<unknown>> = [];
  const path = typeof window !== 'undefined' ? window.location.pathname : '/';

  // Variant-scoped builds only need their own portal
  if (isGpDermaVariant()) runners.push(() => import("./gp-derma/GPDermaRoutes"));
  else if (isClinicVariant()) runners.push(() => import("./clinic-admin/ClinicAdminRoutes"));
  else if (isAdminVariant()) runners.push(() => import("./admin/AdminRoutes"));
  else if (isGpVariant()) runners.push(() => import("./gp/GPRoutes"));
  else if (isAcademyVariant()) runners.push(() => import("./academy/AcademyRoutes"));
  else if (isKioskVariant()) runners.push(() => import("./kiosk/KioskRoutes"));
  else if (isDermatoscopeVariant()) runners.push(() => import("./dermatoscope/DermatoscopeRoutes"));
  else {
    // Unified build: prefetch the portal matching the current pathname first,
    // then the consumer catch-all for anything else.
    if (path.startsWith('/doctor')) runners.push(() => import("./doctor/DoctorRoutes"));
    else if (path.startsWith('/clinic-admin')) runners.push(() => import("./clinic-admin/ClinicAdminRoutes"));
    else if (path.startsWith('/admin')) runners.push(() => import("./admin/AdminRoutes"));
    else if (path.startsWith('/staff')) runners.push(() => import("./staff/StaffRoutes"));
    else if (path.startsWith('/kiosk')) runners.push(() => import("./kiosk/KioskRoutes"));
    else if (path.startsWith('/dermatoscope')) runners.push(() => import("./dermatoscope/DermatoscopeRoutes"));
    else if (path.startsWith('/gp-derma')) runners.push(() => import("./gp-derma/GPDermaRoutes"));
    else if (path.startsWith('/gp')) runners.push(() => import("./gp/GPRoutes"));
    else if (path.startsWith('/academy')) runners.push(() => import("./academy/AcademyRoutes"));
    else runners.push(() => import("./consumer/ConsumerRoutes"));
  }

  const idle: (cb: () => void) => void =
    typeof window !== 'undefined' && 'requestIdleCallback' in window
      ? (cb) => (window as any).requestIdleCallback(cb, { timeout: 2000 })
      : (cb) => setTimeout(cb, 200);

  idle(() => {
    runners.forEach((run) => {
      run().catch(() => { /* prefetch is best-effort; ignore network hiccups */ });
    });
  });
};

function FloatingQATrigger() {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const isDev = window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.includes('sandbox.local');
    setVisible(isDev && !isNativeApp());
  }, []);

  const { pathname } = window.location;
  const deviceApp = /^\/(dermatoscope|gp-derma|kiosk)/.test(pathname);
  if (!visible || deviceApp) return null;

  return (
    <a
      href="/qa-dashboard"
      style={{
        position: 'fixed',
        // Sit above the mobile bottom tab bar so it never covers "More".
        bottom: 'calc(96px + env(safe-area-inset-bottom))',
        right: '16px',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '52px',
        height: '52px',
        borderRadius: '9999px',
        backgroundColor: '#10b981',
        color: '#020617',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3), 0 4px 6px -4px rgba(0, 0, 0, 0.2)',
        border: '1px solid rgba(255, 255, 255, 0.2)',
        cursor: 'pointer',
        transition: 'all 0.2s',
      }}
      className="hover:scale-105 active:scale-95"
      title="Open QA Tools Portal"
      aria-label="Open QA Tools Portal"
    >
      <Beaker className="h-6 w-6" style={{ color: '#0f172a' }} />
    </a>
  );
}

const isLocalDevHost = () =>
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

function App() {
  const Router = isNativeApp() ? HashRouter : BrowserRouter;

  React.useEffect(() => {
    prefetchRouteChunks();

    if (!isNativeApp()) return;

    let remove: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      try {
        const [{ App: CapApp }, nativeAuth] = await Promise.all([
          import('@capacitor/app'),
          import('./lib/auth/nativeGoogleSignIn'),
        ]);
        const { NATIVE_AUTH_CALLBACK, completeNativeAuthCallback, isNativeAuthCallbackPending } = nativeAuth;

        const handle = await CapApp.addListener('appUrlOpen', async ({ url }) => {
          if (!url?.startsWith(NATIVE_AUTH_CALLBACK)) return;
          // The in-flight sign-in promise owns the PKCE code while it is pending.
          if (isNativeAuthCallbackPending()) return;
          try {
            await completeNativeAuthCallback(url);
          } catch (err) {
            console.error('[App] native auth callback failed', err);
          }
        });

        if (cancelled) handle.remove();
        else remove = () => handle.remove();
      } catch (err) {
        console.warn('[App] appUrlOpen listener unavailable', err);
      }
    })();

    return () => {
      cancelled = true;
      remove?.();
    };
  }, []);

  return (
    <HelmetProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <TenantProvider>
            <TranslationProvider>
              <ClinicLanguageSync />
              <ThemeProvider>
                <TooltipProvider>
                  <WhatsAppVoipProvider>
                    <Toaster />
                    <Sonner />
                    <Router>
                    <ImpersonationBanner />
                    <PushBootstrap />
                    <TenantAccessGate>
                      <Suspense fallback={<BrandSplash />}>
                        {isGpDermaVariant() ? (

                          <Routes>
                            {publicPatientRoutes()}
                            {/* GP-Derma variant — direct entry, no consumer landing */}
                            <Route
                              path="/"
                              element={
                                <Navigate
                                  to={hasSeenGpDermaOnboarding() ? '/gp-derma' : '/gp-derma/onboarding'}
                                  replace
                                />
                              }
                            />
                            <Route path="/gp-derma/onboarding" element={<GPDermaOnboarding />} />
                            <Route path="/gp-derma/*" element={<GPDermaRoutes />} />
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/account-deletion" element={<DeletionRequest variant="account" />} />
                            <Route path="/data-deletion" element={<DeletionRequest variant="data" />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="*" element={<Navigate to="/gp-derma" replace />} />
                          </Routes>
                        ) : isClinicVariant() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Clinic variant — Doctor + Clinic-Admin + Staff combined portal */}
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/dermatoscope-login" element={<DermatoscopeLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/admin/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/doctor/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/staff/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/clinic-admin/*" element={<ClinicAdminRoutes />} />
                            <Route path="/doctor/*" element={<DoctorRoutes />} />
                            <Route path="/staff/*" element={<StaffRoutes />} />
                            <Route path="/dermatoscope/*" element={<DermatoscopeRoutes />} />
                            <Route path="/kiosk/*" element={<KioskRoutes />} />
                            <Route path="/whatsapp-hub" element={<WhatsAppCommunicationHubPage />} />
                            <Route path="/chat-hub" element={<TeamChatHubPage />} />
                            <Route path="/team-hub" element={<TeamChatHubPage />} />


                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="/" element={<Navigate to="/portal-login" replace />} />
                            <Route path="*" element={<Navigate to="/portal-login" replace />} />
                          </Routes>
                        ) : isAdminVariant() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Super-admin variant */}
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/admin/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/admin/*" element={<AdminRoutes />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
                            <Route path="*" element={<Navigate to="/portal-login" replace />} />
                          </Routes>
                        ) : isGpVariant() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Non-derma GP portal */}
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/gp/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/gp/*" element={<GPRoutes />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="/" element={<Navigate to="/gp" replace />} />
                            <Route path="*" element={<Navigate to="/portal-login" replace />} />
                          </Routes>
                        ) : isAcademyVariant() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Academy portal */}
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/academy/*" element={<AcademyRoutes />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="/" element={<Navigate to="/academy" replace />} />
                            <Route path="*" element={<Navigate to="/portal-login" replace />} />
                          </Routes>
                        ) : isDermatoscopeVariant() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Dermatoscope-only mobile app */}
                            <Route path="/dermatoscope-login" element={<DermatoscopeLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/dermatoscope/*" element={<DermatoscopeRoutes />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="/" element={<Navigate to="/dermatoscope-login" replace />} />
                            <Route path="*" element={<Navigate to="/dermatoscope-login" replace />} />
                          </Routes>
                        ) : isAttendanceVariant() ? (
                          <Routes>
                            {/* Medikno Attendance phone app — own punch in/out and history only */}
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/attendance" element={<AttendanceApp />} />
                            <Route path="*" element={<Navigate to="/attendance" replace />} />
                          </Routes>
                        ) : isKioskVariant() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Kiosk-only mobile app */}
                            <Route path="/reset-password" element={<ResetPassword />} />
                            <Route path="/kiosk/*" element={<KioskRoutes />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />
                            <Route path="/" element={<Navigate to="/kiosk/login" replace />} />
                            <Route path="*" element={<Navigate to="/kiosk/login" replace />} />
                          </Routes>
                        ) : consumerScopeOnly() ? (
                          <Routes>
                            {publicPatientRoutes()}
                            {/* Patient app (example.com) — consumer + genuinely public pages only. */}
                            <Route path="/reset-password" element={<ResetPassword />} />






                            <Route path="/schedule-demo" element={<ScheduleDemo />} />
                            <Route path="/book-demo" element={<Navigate to="/schedule-demo" replace />} />
                            <Route path="/unsubscribe" element={<Unsubscribe />} />
                            <Route path="/api-docs" element={<ApiDocs />} />
                            <Route path="/account-deletion" element={<DeletionRequest variant="account" />} />
                            <Route path="/delete-account" element={<Navigate to="/account-deletion" replace />} />
                            <Route path="/data-deletion" element={<DeletionRequest variant="data" />} />
                            <Route path="/delete-data" element={<Navigate to="/data-deletion" replace />} />

                            {/* Professional entry points do not exist here — hand them to the owning portal. */}
                            <Route path="/portal-login" element={<ExternalPortalRedirect portal="clinic" />} />
                            <Route path="/doctor/*" element={<ExternalPortalRedirect portal="clinic" />} />
                            <Route path="/clinic-admin/*" element={<ExternalPortalRedirect portal="clinic" />} />
                            <Route path="/staff/*" element={<ExternalPortalRedirect portal="clinic" />} />
                            <Route path="/kiosk/*" element={<ExternalPortalRedirect portal="kiosk" />} />
                            <Route path="/dermatoscope/*" element={<ExternalPortalRedirect portal="dermatoscope" />} />
                            <Route path="/dermatoscope-login" element={<ExternalPortalRedirect portal="dermatoscope" />} />
                            <Route path="/admin/*" element={<ExternalPortalRedirect portal="admin" />} />
                            <Route path="/gp-derma/*" element={<ExternalPortalRedirect portal="gp-derma" />} />
                            <Route path="/gp/*" element={<ExternalPortalRedirect portal="gp" />} />
                            <Route path="/academy/*" element={<ExternalPortalRedirect portal="academy" />} />

                            {/* Everything else is the patient app (it owns its own 404). */}
                            <Route path="/*" element={<ConsumerRoutes />} />
                          </Routes>
                        ) : (
                          <Routes>
                            {publicPatientRoutes()}
                            {isLocalDevHost() && (
                              <Route path="/" element={<Navigate to="/portal-login" replace />} />
                            )}
                            {/* Unified Auth Routes */}
                            <Route path="/portal-login" element={<UnifiedLogin />} />
                            <Route path="/dermatoscope-login" element={<DermatoscopeLogin />} />
                            <Route path="/auth" element={<UnifiedRegister />} />
                            <Route path="/reset-password" element={<ResetPassword />} />






                            <Route path="/schedule-demo" element={<ScheduleDemo />} />
                            <Route path="/unsubscribe" element={<Unsubscribe />} />
                            <Route path="/api-docs" element={<ApiDocs />} />
                            <Route path="/account-deletion" element={<DeletionRequest variant="account" />} />
                            <Route path="/delete-account" element={<Navigate to="/account-deletion" replace />} />
                            <Route path="/data-deletion" element={<DeletionRequest variant="data" />} />
                            <Route path="/delete-data" element={<Navigate to="/data-deletion" replace />} />
                            <Route path="/book-demo" element={<Navigate to="/schedule-demo" replace />} />
                            <Route path="/qa-dashboard" element={<QADashboard />} />

                            {/* Redirect portal login pages to unified login */}
                            <Route path="/admin/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/doctor/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/staff/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/doctor/register" element={<Navigate to="/auth" replace />} />

                            {/* Role-specific routes */}
                            <Route path="/admin/*" element={<AdminRoutes />} />
                            <Route path="/clinic-admin/*" element={<ClinicAdminRoutes />} />
                            <Route path="/doctor/*" element={<DoctorRoutes />} />
                            <Route path="/staff/*" element={<StaffRoutes />} />
                            <Route path="/kiosk/*" element={<KioskRoutes />} />
                            <Route path="/dermatoscope/*" element={<DermatoscopeRoutes />} />
                            <Route path="/gp/*" element={<GPRoutes />} />
                            <Route path="/gp/login" element={<Navigate to="/portal-login" replace />} />
                            <Route path="/gp-derma/*" element={<GPDermaRoutes />} />
                            <Route path="/academy/*" element={<AcademyRoutes />} />
                            <Route path="/whatsapp-hub" element={<WhatsAppCommunicationHubPage />} />
                            <Route path="/chat-hub" element={<TeamChatHubPage />} />
                            <Route path="/team-hub" element={<TeamChatHubPage />} />
                            <Route path="/stall-display" element={<StallDisplay />} />
                            <Route path="/*" element={<ConsumerRoutes />} />
                          </Routes>
                        )}
                      </Suspense>
                      <FloatingQATrigger />
                    </TenantAccessGate>
                  </Router>
                  </WhatsAppVoipProvider>
                </TooltipProvider>
              </ThemeProvider>
            </TranslationProvider>
          </TenantProvider>
        </AuthProvider>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

export default App;
