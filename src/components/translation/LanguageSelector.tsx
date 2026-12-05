import React, { useState, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Globe, Check, Loader2, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useTranslation, SUPPORTED_LANGUAGES, Language } from '@/contexts/TranslationContext';
import { cn } from '@/lib/utils';

interface LanguageSelectorProps {
  variant?: 'compact' | 'full';
  showFlag?: boolean;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  variant = 'compact',
  showFlag = true,
  className
}) => {
  const { currentLanguage, isTranslating, changeLanguage } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuPos, setMenuPos] = useState({ top: 56, right: 16 });

  const totalLanguages = SUPPORTED_LANGUAGES.length;

  const handleLanguageSelect = (language: Language) => {
    try { localStorage.setItem('mediknow_language_user', '1'); } catch { /* ignore */ }
    changeLanguage(language.code);
    setIsOpen(false);
    setSearchQuery('');
  };

  // Filter and group languages
  const filteredAndGroupedLanguages = useMemo(() => {
    const filtered = SUPPORTED_LANGUAGES.filter(lang => 
      lang.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      lang.nativeName.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const grouped = {
      indian: filtered.filter(lang => lang.region === 'indian'),
      european: filtered.filter(lang => lang.region === 'european'),
      asian: filtered.filter(lang => lang.region === 'asian'),
      other: filtered.filter(lang => lang.region === 'other')
    };

    return grouped;
  }, [searchQuery]);

  const LanguageGroup: React.FC<{ title: string; languages: Language[] }> = ({ title, languages }) => {
    if (languages.length === 0) return null;

    return (
      <div className="mb-4">
        <div className="flex items-center justify-between px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider bg-muted rounded-md mb-2">
          <span>{title}</span>
          <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-medium normal-case">
            {languages.length}
          </span>
        </div>
        <div className="space-y-1">
          {languages.map((language) => (
            <button
              key={language.code}
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleLanguageSelect(language); }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm hover:bg-gray-100 transition-colors",
                currentLanguage.code === language.code && "bg-blue-50 text-blue-600"
              )}
            >
              <span className="text-base">{language.flag}</span>
              <div className="flex-1 text-left">
                <div className="font-medium">{language.nativeName}</div>
                <div className="text-xs text-gray-500">{language.name}</div>
              </div>
              {currentLanguage.code === language.code && (
                <Check className="h-4 w-4 text-blue-600" />
              )}
            </button>
          ))}
        </div>
      </div>
    );
  };

  if (variant === 'compact') {
    const openMenu = () => {
      const r = triggerRef.current?.getBoundingClientRect();
      if (r) setMenuPos({ top: r.bottom + 8, right: Math.max(8, window.innerWidth - r.right) });
      setIsOpen((o) => !o);
    };
    return (
      <div className={cn("relative", className)}>
        <Button
          ref={triggerRef}
          variant="ghost"
          size="sm"
          onClick={openMenu}
          disabled={isTranslating}
          className="flex items-center gap-2 px-3 py-2"
        >
          {isTranslating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <>
              {showFlag && <span className="text-sm">{currentLanguage.flag}</span>}
              <Globe className="h-4 w-4" />
              <ChevronDown className={cn("h-3 w-3 transition-transform", isOpen && "rotate-180")} />
            </>
          )}
        </Button>

        {isOpen && createPortal(
          <>
            <div className="fixed inset-0" style={{ zIndex: 9998, pointerEvents: 'auto' }} onClick={() => setIsOpen(false)} />
            <div
              className="fixed"
              style={{ zIndex: 9999, top: menuPos.top, right: menuPos.right, pointerEvents: 'auto' }}
            >
              <Card className="w-80 shadow-lg border bg-card">
                <CardContent className="p-3">
                  <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">Languages</span>
                    <span>{totalLanguages} available</span>
                  </div>
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search languages..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 pr-8 h-9 text-sm"
                      autoFocus
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-muted rounded"
                      >
                        <X className="h-3 w-3 text-muted-foreground" />
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto overscroll-contain">
                    <LanguageGroup title="Indian Languages" languages={filteredAndGroupedLanguages.indian} />
                    <LanguageGroup title="European Languages" languages={filteredAndGroupedLanguages.european} />
                    <LanguageGroup title="Asian Languages" languages={filteredAndGroupedLanguages.asian} />
                    <LanguageGroup title="Other Languages" languages={filteredAndGroupedLanguages.other} />
                    {Object.values(filteredAndGroupedLanguages).every(group => group.length === 0) && (
                      <div className="text-center py-4 text-muted-foreground text-sm">
                        No languages found matching "{searchQuery}"
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </>,
          document.body
        )}
      </div>
    );
  }

  // Full variant for settings page
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center gap-2 mb-4">
        <Globe className="h-5 w-5 text-gray-600" />
        <h3 className="text-lg font-semibold">Select Language</h3>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {totalLanguages} languages
        </span>
        {isTranslating && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
      </div>

      {/* Search Input */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          placeholder="Search languages..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 pr-8"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 hover:bg-gray-100 rounded"
          >
            <X className="h-4 w-4 text-gray-400" />
          </button>
        )}
      </div>
      
      <div className="space-y-6">
        {/* Indian Languages Section */}
        {filteredAndGroupedLanguages.indian.length > 0 && (
          <div>
            <h4 className="text-md font-semibold text-gray-800 mb-3 flex items-center gap-2">
              🇮🇳 Indian Languages
              <span className="text-xs bg-blue-100 text-blue-600 px-2 py-1 rounded-full">
                {filteredAndGroupedLanguages.indian.length}
              </span>
            </h4>
            <div className="grid grid-cols-1 gap-2">
              {filteredAndGroupedLanguages.indian.map((language) => (
                <motion.button
                  key={language.code}
                  type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleLanguageSelect(language); }}
                  disabled={isTranslating}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border text-left transition-all hover:shadow-md",
                    currentLanguage.code === language.code
                      ? "border-blue-500 bg-blue-50 text-blue-600"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  )}
                  whileTap={{ scale: 0.98 }}
                >
                  <span className="text-xl">{language.flag}</span>
                  <div className="flex-1">
                    <div className="font-medium">{language.nativeName}</div>
                    <div className="text-sm text-gray-500">{language.name}</div>
                  </div>
                  {currentLanguage.code === language.code && (
                    <Check className="h-5 w-5 text-blue-600" />
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {/* Other Language Groups */}
        {filteredAndGroupedLanguages.european.length > 0 && (
          <div>
            <h4 className="text-md font-semibold text-gray-800 mb-3">🇪🇺 European Languages</h4>
            <div className="grid grid-cols-2 gap-2">
              {filteredAndGroupedLanguages.european.map((language) => (
                <motion.button
                  key={language.code}
                  type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleLanguageSelect(language); }}
                  disabled={isTranslating}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border text-left transition-all hover:shadow-md",
                    currentLanguage.code === language.code
                      ? "border-blue-500 bg-blue-50 text-blue-600"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  )}
                  whileTap={{ scale: 0.98 }}
                >
                  <span className="text-lg">{language.flag}</span>
                  <div className="flex-1">
                    <div className="font-medium text-sm">{language.nativeName}</div>
                    <div className="text-xs text-gray-500">{language.name}</div>
                  </div>
                  {currentLanguage.code === language.code && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {filteredAndGroupedLanguages.asian.length > 0 && (
          <div>
            <h4 className="text-md font-semibold text-gray-800 mb-3">🌏 Asian Languages</h4>
            <div className="grid grid-cols-2 gap-2">
              {filteredAndGroupedLanguages.asian.map((language) => (
                <motion.button
                  key={language.code}
                  type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleLanguageSelect(language); }}
                  disabled={isTranslating}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border text-left transition-all hover:shadow-md",
                    currentLanguage.code === language.code
                      ? "border-blue-500 bg-blue-50 text-blue-600"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  )}
                  whileTap={{ scale: 0.98 }}
                >
                  <span className="text-lg">{language.flag}</span>
                  <div className="flex-1">
                    <div className="font-medium text-sm">{language.nativeName}</div>
                    <div className="text-xs text-gray-500">{language.name}</div>
                  </div>
                  {currentLanguage.code === language.code && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {filteredAndGroupedLanguages.other.length > 0 && (
          <div>
            <h4 className="text-md font-semibold text-gray-800 mb-3">🌍 Other Languages</h4>
            <div className="grid grid-cols-2 gap-2">
              {filteredAndGroupedLanguages.other.map((language) => (
                <motion.button
                  key={language.code}
                  type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); handleLanguageSelect(language); }}
                  disabled={isTranslating}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg border text-left transition-all hover:shadow-md",
                    currentLanguage.code === language.code
                      ? "border-blue-500 bg-blue-50 text-blue-600"
                      : "border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  )}
                  whileTap={{ scale: 0.98 }}
                >
                  <span className="text-lg">{language.flag}</span>
                  <div className="flex-1">
                    <div className="font-medium text-sm">{language.nativeName}</div>
                    <div className="text-xs text-gray-500">{language.name}</div>
                  </div>
                  {currentLanguage.code === language.code && (
                    <Check className="h-4 w-4 text-blue-600" />
                  )}
                </motion.button>
              ))}
            </div>
          </div>
        )}

        {Object.values(filteredAndGroupedLanguages).every(group => group.length === 0) && (
          <div className="text-center py-8 text-gray-500">
            No languages found matching "{searchQuery}"
          </div>
        )}
      </div>
    </div>
  );
};
