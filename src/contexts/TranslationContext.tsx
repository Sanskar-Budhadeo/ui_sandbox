import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

// Debug: verify hooks availability to diagnose React null issues
if (typeof useState !== 'function') {
  // eslint-disable-next-line no-console
  console.error('[Debug] React useState is not a function. React may not be loaded correctly.');
}

export interface Language {
  code: string;
  name: string;
  nativeName: string;
  flag: string;
  rtl?: boolean;
  region?: 'indian' | 'european' | 'asian' | 'other';
}

export const SUPPORTED_LANGUAGES: Language[] = [
  // English (default)
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸', region: 'other' },
  
  // Indian Languages
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', region: 'indian' },
  { code: 'bn', name: 'Bengali', nativeName: 'বাংলা', flag: '🇮🇳', region: 'indian' },
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు', flag: '🇮🇳', region: 'indian' },
  { code: 'mr', name: 'Marathi', nativeName: 'मराठी', flag: '🇮🇳', region: 'indian' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்', flag: '🇮🇳', region: 'indian' },
  { code: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', flag: '🇮🇳', region: 'indian' },
  { code: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', flag: '🇮🇳', region: 'indian' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം', flag: '🇮🇳', region: 'indian' },
  { code: 'or', name: 'Odia', nativeName: 'ଓଡ଼ିଆ', flag: '🇮🇳', region: 'indian' },
  { code: 'pa', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', flag: '🇮🇳', region: 'indian' },
  { code: 'as', name: 'Assamese', nativeName: 'অসমীয়া', flag: '🇮🇳', region: 'indian' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', flag: '🇮🇳', region: 'indian', rtl: true },
  { code: 'mai', name: 'Maithili', nativeName: 'मैथिली', flag: '🇮🇳', region: 'indian' },
  { code: 'sat', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ', flag: '🇮🇳', region: 'indian' },
  { code: 'ks', name: 'Kashmiri', nativeName: 'कॉशुर', flag: '🇮🇳', region: 'indian' },
  { code: 'gom', name: 'Konkani', nativeName: 'कोंकणी', flag: '🇮🇳', region: 'indian' },
  { code: 'sd', name: 'Sindhi', nativeName: 'سنڌي', flag: '🇮🇳', region: 'indian', rtl: true },
  { code: 'doi', name: 'Dogri', nativeName: 'डोगरी', flag: '🇮🇳', region: 'indian' },
  { code: 'mni', name: 'Manipuri', nativeName: 'ꯃꯤꯇꯩꯂꯣꯟ', flag: '🇮🇳', region: 'indian' },
  { code: 'brx', name: 'Bodo', nativeName: 'बड़ो', flag: '🇮🇳', region: 'indian' },
  { code: 'sa', name: 'Sanskrit', nativeName: 'संस्कृतम्', flag: '🇮🇳', region: 'indian' },
  { code: 'ne', name: 'Nepali', nativeName: 'नेपाली', flag: '🇮🇳', region: 'indian' },
  { code: 'si', name: 'Sinhala', nativeName: 'සිංහල', flag: '🇮🇳', region: 'indian' },
  { code: 'my', name: 'Myanmar', nativeName: 'မြန်မာ', flag: '🇮🇳', region: 'indian' },
  
  // European Languages
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', region: 'european' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', region: 'european' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', region: 'european' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', region: 'european' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', region: 'european' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', region: 'european' },
  { code: 'nl', name: 'Dutch', nativeName: 'Nederlands', flag: '🇳🇱', region: 'european' },
  { code: 'pl', name: 'Polish', nativeName: 'Polski', flag: '🇵🇱', region: 'european' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', region: 'european' },
  { code: 'sv', name: 'Swedish', nativeName: 'Svenska', flag: '🇸🇪', region: 'european' },
  
  // Asian Languages
  { code: 'zh-cn', name: 'Chinese (Simplified)', nativeName: '简体中文', flag: '🇨🇳', region: 'asian' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', region: 'asian' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷', region: 'asian' },
  { code: 'th', name: 'Thai', nativeName: 'ไทย', flag: '🇹🇭', region: 'asian' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳', region: 'asian' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', region: 'asian' },
  { code: 'ms', name: 'Malay', nativeName: 'Bahasa Melayu', flag: '🇲🇾', region: 'asian' },
  
  // Other Languages
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', rtl: true, region: 'other' },
  { code: 'fa', name: 'Persian', nativeName: 'فارسی', flag: '🇮🇷', rtl: true, region: 'other' },
  { code: 'he', name: 'Hebrew', nativeName: 'עברית', flag: '🇮🇱', rtl: true, region: 'other' },
  { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili', flag: '🇰🇪', region: 'other' },
];

interface TranslationContextType {
  currentLanguage: Language;
  isTranslating: boolean;
  changeLanguage: (languageCode: string) => void;
  resetToEnglish: () => void;
  isGoogleTranslateReady: boolean;
  /** Applies a clinic-level default unless the user picked a language themselves. */
  applyClinicDefault: (languageCode: string) => void;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

interface TranslationProviderProps {
  children: ReactNode;
}

// Module-level guard so cross-route remounts don't restart polling
let translateInitStarted = false;

export const TranslationProvider: React.FC<TranslationProviderProps> = ({ children }) => {
  const [currentLanguage, setCurrentLanguage] = useState<Language>(() => {
    try {
      const code = localStorage.getItem('mediknow_language');
      return SUPPORTED_LANGUAGES.find(l => l.code === code) || SUPPORTED_LANGUAGES[0];
    } catch {
      return SUPPORTED_LANGUAGES[0];
    }
  });
  const [isTranslating, setIsTranslating] = useState(false);
  const [isGoogleTranslateReady, setIsGoogleTranslateReady] = useState(false);

  useEffect(() => {
    if (translateInitStarted) return;
    translateInitStarted = true;

    const savedLanguageCode = localStorage.getItem('mediknow_language');

    // Skip polling entirely if user is on the default language — nothing to restore
    if (!savedLanguageCode || savedLanguageCode === 'en') {
      return;
    }

    const savedLanguage = SUPPORTED_LANGUAGES.find(lang => lang.code === savedLanguageCode);
    if (savedLanguage) setCurrentLanguage(savedLanguage);

    const checkGoogleTranslate = () => {
      const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement;
      const el = document.getElementById('google_translate_element');
      if (combo && el) {
        setIsGoogleTranslateReady(true);
        return true;
      }
      return false;
    };

    const initializeGoogleTranslate = () => {
      let attempts = 0;
      const maxAttempts = 3;
      const checkInterval = setInterval(() => {
        attempts++;
        if (checkGoogleTranslate()) {
          clearInterval(checkInterval);
          setTimeout(() => triggerGoogleTranslate(savedLanguageCode), 500);
        } else if (attempts >= maxAttempts) {
          clearInterval(checkInterval);
          setIsGoogleTranslateReady(false);
        }
      }, 300);
    };

    // Defer to idle so it never competes with first paint
    const idle = (window as any).requestIdleCallback as
      | ((cb: () => void, opts?: { timeout?: number }) => number)
      | undefined;
    if (idle) {
      idle(initializeGoogleTranslate, { timeout: 3000 });
    } else {
      setTimeout(initializeGoogleTranslate, 1500);
    }
  }, []);

  const triggerGoogleTranslate = (languageCode: string) => {
    try {
      const googleTranslateCombo = document.querySelector('.goog-te-combo') as HTMLSelectElement;
      
      if (googleTranslateCombo) {
        const googleLanguageCode = getGoogleTranslateCode(languageCode);
        console.log(`Triggering Google Translate: ${languageCode} -> ${googleLanguageCode}`);
        
        // Set the value and trigger change event
        googleTranslateCombo.value = googleLanguageCode;
        
        // Create and dispatch change event
        const changeEvent = new Event('change', { bubbles: true, cancelable: true });
        googleTranslateCombo.dispatchEvent(changeEvent);
        
        return true;
      } else {
        console.warn('Google Translate combo not found');
        return false;
      }
    } catch (error) {
      console.error('Error triggering Google Translate:', error);
      return false;
    }
  };

  const changeLanguage = async (languageCode: string) => {
    if (languageCode === currentLanguage.code || isTranslating) return;

    const targetLanguage = SUPPORTED_LANGUAGES.find(lang => lang.code === languageCode);
    if (!targetLanguage) {
      console.warn('Language not found:', languageCode);
      return;
    }

    console.log('Changing language to:', targetLanguage.name);
    setIsTranslating(true);

    try {
      localStorage.setItem('mediknow_language', languageCode);
      document.documentElement.dir = targetLanguage.rtl ? 'rtl' : 'ltr';
      const host = window.location.hostname;
      const parts = host.split('.');
      const rootDomain = parts.length > 2 ? '.' + parts.slice(-2).join('.') : host;
      const expire = 'expires=Thu, 01 Jan 1970 00:00:00 GMT';
      // Clear any old cookie on every scope first
      [ '', `domain=${host};`, `domain=${rootDomain};` ].forEach(d => {
        document.cookie = `googtrans=; ${expire}; path=/; ${d}`;
      });
      if (languageCode !== 'en') {
        const val = `/en/${getGoogleTranslateCode(languageCode)}`;
        document.cookie = `googtrans=${val}; path=/`;
        document.cookie = `googtrans=${val}; path=/; domain=${rootDomain}`;
      }
      setCurrentLanguage(targetLanguage);
      // Apply instantly through the translator if it's ready; otherwise reload so the cookie is picked up
      const combo = document.querySelector('.goog-te-combo') as HTMLSelectElement | null;
      if (combo && languageCode !== 'en' && triggerGoogleTranslate(languageCode)) {
        setIsTranslating(false);
        return;
      }
      window.location.reload();
    } catch (error) {
      console.error('Translation error:', error);
      setIsTranslating(false);
    }
  };

  const resetToEnglish = () => {
    console.log('Resetting to English');
    
    // Reset document direction
    document.documentElement.dir = 'ltr';
    document.body.style.textAlign = 'left';
    
    // Clear saved language
    if (currentLanguage.code !== 'en') {
      changeLanguage('en');
    }
  };

  // Map our language codes to Google Translate codes
  const getGoogleTranslateCode = (code: string): string => {
    const mapping: Record<string, string> = {
      'zh-cn': 'zh-CN',
      'zh': 'zh-CN',
      'pa': 'pa',
      'or': 'or',
      'as': 'as',
      'ne': 'ne',
      'si': 'si',
      'my': 'my',
      'he': 'iw', // Hebrew uses 'iw' in Google Translate
      'mni': 'mni-Mtei',
      'brx': 'hi', // Bodo is not on Google Translate; Devanagari Hindi is the closest
      'ks': 'hi',
      'sat': 'sat',
    };
    return mapping[code] || code;
  };

  const applyClinicDefault = (languageCode: string) => {
    try {
      if (localStorage.getItem('mediknow_language_user') === '1') return;
      const saved = localStorage.getItem('mediknow_language') || 'en';
      if (!languageCode || languageCode === saved) return;
      if (!SUPPORTED_LANGUAGES.some(l => l.code === languageCode)) return;
      changeLanguage(languageCode);
    } catch {
      /* storage unavailable */
    }
  };

  const value: TranslationContextType = {
    applyClinicDefault,
    currentLanguage,
    isTranslating,
    changeLanguage,
    resetToEnglish,
    isGoogleTranslateReady,
  };

  return (
    <TranslationContext.Provider value={value}>
      {children}
    </TranslationContext.Provider>
  );
};

export const useTranslation = (): TranslationContextType => {
  const context = useContext(TranslationContext);
  if (!context) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }
  return context;
};
