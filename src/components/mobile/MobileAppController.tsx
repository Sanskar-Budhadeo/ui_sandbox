
import React, { useState, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { SplashScreen } from './SplashScreen';
import { MobileOnboarding } from './MobileOnboarding';
import { useAuth } from '@/consumer/hooks/useAuth';
import { useNavigate, useLocation } from 'react-router-dom';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { useNativeStorage } from '@/hooks/useNativeStorage';
import { isNativeApp } from '@/lib/platform';
import { FirstLaunchLanguagePicker } from './FirstLaunchLanguagePicker';
import { useTranslation } from '@/contexts/TranslationContext';
import { setReportLanguage } from '@/lib/reportLanguage';

type AppState = 'splash' | 'language' | 'onboarding' | 'app';

export const MobileAppController = () => {
  const [appState, setAppState] = useState<AppState>('splash');
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { isMobile } = useMobileDetection();
  const { isReady, loadData, saveData } = useNativeStorage();
  const { changeLanguage } = useTranslation();
  const isDoctorRoute = location.pathname.startsWith('/doctor');
  const isKioskRoute = location.pathname.startsWith('/kiosk');
  const isDermatoscopeRoute = location.pathname.startsWith('/dermatoscope');

  console.log('MobileAppController - Current state:', { appState, loading, isReady, user: !!user, isMobile, path: location.pathname, isDoctorRoute });

  useEffect(() => {
    // Only show mobile controller in native Capacitor app (any size — tablets too)
    if (!isNativeApp()) {
      console.log('Not native, skipping mobile controller');
      return;
    }

    // Variant apps (doctor/kiosk/dermatoscope) handle their own auth/routing
    if (isDoctorRoute || isKioskRoute || isDermatoscopeRoute) {
      console.log('Variant route detected, skipping MobileAppController');
      return;
    }

    // Handle navigation when app state changes to 'app'
    if (appState === 'app') {
      const path = location.pathname || '/';
      const isOnStart = path === '/' || path === '/onboarding' || path === '/splash';
      const isInActiveFlow = path.includes('/doctor') || path.includes('/report') || path.includes('/analysis') || path.includes('/hair-analysis') || path.includes('/skin-analysis') || path.includes('/reports') || path.includes('/view') || path.includes('/view-analysis') || path.includes('/result');
      // Only redirect from start screens; never override active flows
      if (!isOnStart || isInActiveFlow) {
        return;
      }
      console.log('App state is "app", navigating from start screen...');
      if (user) {
        console.log('User authenticated, going to dashboard');
        navigate('/dashboard', { replace: true });
      } else {
        console.log('User not authenticated, going to login');
        navigate('/login', { replace: true });
      }
    }
  }, [user, loading, isMobile, appState, navigate, isReady, location.pathname, isDoctorRoute]);

  const handleSplashComplete = async () => {
    console.log('Splash screen completed');
    
    // Wait for native storage to be ready
    if (!isReady) {
      console.log('Native storage not ready, retrying...');
      setTimeout(handleSplashComplete, 100);
      return;
    }

    try {
      const hasSeenOnboarding = await loadData('hasSeenOnboarding');
      console.log('Onboarding status:', hasSeenOnboarding);
      
      if (!hasSeenOnboarding) {
        const pickedLang = await loadData('hasPickedLanguage');
        setAppState(pickedLang ? 'onboarding' : 'language');
      } else {
        console.log('Skipping onboarding, going to app');
        setAppState('app');
      }
    } catch (error) {
      console.error('Error checking onboarding status:', error);
      setAppState('onboarding');
    }
  };

  const handleOnboardingComplete = async () => {
    console.log('Onboarding completed');
    try {
      await saveData('hasSeenOnboarding', true);
      setAppState('app');
    } catch (error) {
      console.error('Error saving onboarding status:', error);
      setAppState('app');
    }
  };

  const handleOnboardingSkip = async () => {
    console.log('Onboarding skipped');
    try {
      await saveData('hasSeenOnboarding', true);
      setAppState('app');
    } catch (error) {
      console.error('Error saving onboarding status:', error);
      setAppState('app');
    }
  };

  // Only show in native Capacitor app and not on variant routes
  if (!isNativeApp() || isDoctorRoute || isKioskRoute || isDermatoscopeRoute) {
    return null;
  }

  // Always show splash screen first, then handle other states
  return (
    <div className="fixed inset-0 z-modal">
      <AnimatePresence mode="wait">
        {appState === 'splash' && (
          <SplashScreen key="splash" onComplete={handleSplashComplete} />
        )}
        
        {appState === 'language' && (
          <FirstLaunchLanguagePicker
            key="language"
            onDone={async (code) => {
              try { await saveData('hasPickedLanguage', true); } catch { /* ignore */ }
              await setReportLanguage(code);
              try { localStorage.setItem('mediknow_language_user', '1'); } catch { /* ignore */ }
              if (code !== 'en') {
                // Reloads the app in the chosen language; onboarding resumes after.
                changeLanguage(code);
                return;
              }
              setAppState('onboarding');
            }}
          />
        )}

        {appState === 'onboarding' && (
          <MobileOnboarding
            key="onboarding"
            onComplete={handleOnboardingComplete}
            onSkip={handleOnboardingSkip}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
