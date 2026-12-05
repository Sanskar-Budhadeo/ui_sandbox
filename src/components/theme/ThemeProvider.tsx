
import React, { createContext, useContext, useState, useEffect } from 'react';

type Theme = 'light' | 'dark' | 'system';
type Category = 'monolithic';

interface ThemeContextType {
  theme: Theme;
  category: Category;
  setTheme: (theme: Theme) => void;
  setCategory: (category: Category) => void;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider = ({ children }: { children: React.ReactNode }) => {
  // Dark mode removed - app is locked to light theme
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.setAttribute('data-category', 'monolithic');
    document.documentElement.setAttribute('data-color-scheme', 'monolithic');
  }, []);

  const noop = () => {};

  return (
    <ThemeContext.Provider value={{
      theme: 'light',
      category: 'monolithic',
      setTheme: noop,
      setCategory: noop,
      isDark: false,
    }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider');
  }
  return context;
};
