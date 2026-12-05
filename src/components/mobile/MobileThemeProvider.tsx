import React, { createContext, useContext, useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useProfileTheme } from '@/hooks/useProfileTheme';

type Theme = 'light' | 'dark' | 'auto';
type ColorScheme = 'monolithic';

interface ThemeContextType {
  theme: Theme;
  colorScheme: ColorScheme;
  setTheme: (theme: Theme) => void;
  setColorScheme: (scheme: ColorScheme) => void;
  isDark: boolean;
  isNative: boolean;
  profileTheme: ReturnType<typeof useProfileTheme>['theme'] | null;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const MobileThemeProvider = ({ children }: { children: React.ReactNode }) => {
  const isNative = Capacitor.isNativePlatform();

  // Profile-based theming - this hook applies CSS vars automatically
  const { theme: profileTheme, isLoading: profileLoading } = useProfileTheme();

  // Dark mode removed - locked to light monolithic theme
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.setAttribute('data-color-scheme', 'monolithic');
    document.documentElement.setAttribute('data-platform', isNative ? 'native' : 'web');

    const root = document.documentElement;
    root.style.setProperty('--background', '0 0% 100%');
    root.style.setProperty('--foreground', '220 13% 15%');
    root.style.setProperty('--card', '0 0% 100%');
    root.style.setProperty('--card-foreground', '220 13% 15%');
    root.style.setProperty('--border', '220 13% 91%');
    root.style.setProperty('--input', '220 13% 91%');
    root.style.setProperty('--primary', '220 13% 15%');
    root.style.setProperty('--primary-foreground', '220 13% 95%');
    root.style.setProperty('--secondary', '220 13% 96%');
    root.style.setProperty('--secondary-foreground', '220 13% 15%');
    root.style.setProperty('--accent', '220 13% 96%');
    root.style.setProperty('--accent-foreground', '220 13% 15%');
    root.style.setProperty('--muted', '220 13% 96%');
    root.style.setProperty('--muted-foreground', '220 13% 45%');
  }, [isNative]);

  const noop = () => {};

  return (
    <ThemeContext.Provider value={{
      theme: 'light',
      colorScheme: 'monolithic',
      setTheme: noop,
      setColorScheme: noop,
      isDark: false,
      isNative,
      profileTheme: profileLoading ? null : profileTheme,
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within MobileThemeProvider');
  }
  return context;
};
