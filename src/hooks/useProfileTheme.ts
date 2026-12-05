import { useMemo, useEffect } from 'react';
import { useUserProfile } from './useUserProfile';

export type ColorScheme = 'neutral' | 'vibrant' | 'calm' | 'warm';
export type ButtonStyle = 'rounded' | 'pill' | 'square';
export type FontSize = 'normal' | 'large';

export interface ProfileTheme {
  colorScheme: ColorScheme;
  accentColor: string; // HSL values without hsl() wrapper
  buttonStyle: ButtonStyle;
  fontSize: FontSize;
  isAccessibilityMode: boolean;
}

// Age group classifications
type AgeGroup = 'young' | 'adult' | 'mature' | 'senior';

const getAgeGroup = (age: number | null): AgeGroup => {
  if (!age) return 'adult';
  if (age < 25) return 'young';
  if (age < 45) return 'adult';
  if (age < 60) return 'mature';
  return 'senior';
};

// Theme presets by demographics
const themePresets: Record<AgeGroup, Record<string, Partial<ProfileTheme>>> = {
  young: {
    female: {
      colorScheme: 'vibrant',
      accentColor: '330 65% 50%', // Rose
      buttonStyle: 'pill',
    },
    male: {
      colorScheme: 'vibrant',
      accentColor: '217 91% 60%', // Blue
      buttonStyle: 'pill',
    },
    default: {
      colorScheme: 'vibrant',
      accentColor: '262 83% 58%', // Purple
      buttonStyle: 'pill',
    },
  },
  adult: {
    female: {
      colorScheme: 'warm',
      accentColor: '330 50% 55%', // Soft Rose
      buttonStyle: 'rounded',
    },
    male: {
      colorScheme: 'neutral',
      accentColor: '217 70% 55%', // Ocean Blue
      buttonStyle: 'rounded',
    },
    default: {
      colorScheme: 'neutral',
      accentColor: '220 91% 58%', // Primary Blue
      buttonStyle: 'rounded',
    },
  },
  mature: {
    female: {
      colorScheme: 'calm',
      accentColor: '172 50% 45%', // Teal
      buttonStyle: 'rounded',
    },
    male: {
      colorScheme: 'calm',
      accentColor: '200 60% 50%', // Calm Blue
      buttonStyle: 'rounded',
    },
    default: {
      colorScheme: 'calm',
      accentColor: '172 66% 50%', // Accent Teal
      buttonStyle: 'rounded',
    },
  },
  senior: {
    female: {
      colorScheme: 'calm',
      accentColor: '200 50% 55%', // Soft Blue
      buttonStyle: 'square',
      fontSize: 'large',
      isAccessibilityMode: true,
    },
    male: {
      colorScheme: 'calm',
      accentColor: '200 50% 55%', // Soft Blue
      buttonStyle: 'square',
      fontSize: 'large',
      isAccessibilityMode: true,
    },
    default: {
      colorScheme: 'calm',
      accentColor: '200 50% 55%', // Soft Blue
      buttonStyle: 'square',
      fontSize: 'large',
      isAccessibilityMode: true,
    },
  },
};

// Default theme
const defaultTheme: ProfileTheme = {
  colorScheme: 'neutral',
  accentColor: '220 91% 58%', // Primary blue
  buttonStyle: 'rounded',
  fontSize: 'normal',
  isAccessibilityMode: false,
};

export const useProfileTheme = () => {
  const { profile, isLoading } = useUserProfile();

  const theme = useMemo<ProfileTheme>(() => {
    if (!profile) return defaultTheme;

    const age = profile.age ?? null;
    const gender = profile.gender?.toLowerCase() || 'default';
    const ageGroup = getAgeGroup(age);

    // Get preset for this demographic
    const preset = themePresets[ageGroup][gender] || themePresets[ageGroup].default;

    return {
      ...defaultTheme,
      ...preset,
    };
  }, [profile]);

  // Apply theme to CSS variables
  useEffect(() => {
    if (isLoading) return;

    const root = document.documentElement;

    // Apply profile-based accent color
    root.style.setProperty('--profile-accent', theme.accentColor);
    
    // Apply font size adjustments for accessibility
    if (theme.fontSize === 'large') {
      root.classList.add('profile-large-text');
    } else {
      root.classList.remove('profile-large-text');
    }

    // Apply button style class
    root.setAttribute('data-button-style', theme.buttonStyle);

    // Apply accessibility mode
    if (theme.isAccessibilityMode) {
      root.classList.add('profile-accessibility');
    } else {
      root.classList.remove('profile-accessibility');
    }

    // Cleanup on unmount
    return () => {
      root.style.removeProperty('--profile-accent');
      root.classList.remove('profile-large-text', 'profile-accessibility');
      root.removeAttribute('data-button-style');
    };
  }, [theme, isLoading]);

  return {
    theme,
    isLoading,
    ageGroup: profile?.age ? getAgeGroup(profile.age) : 'adult',
    gender: profile?.gender || null,
  };
};

export default useProfileTheme;
