import React from 'react';
import { motion } from 'framer-motion';
import { Palette, Moon, Sun, Smartphone, Monitor, Globe, Languages } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useTheme } from './MobileThemeProvider';
import { EnhancedMobileCard } from './EnhancedMobileCard';
import { PlatformSpecificButton } from './PlatformSpecificButton';
import { LanguageSelector } from '@/components/translation/LanguageSelector';
import { useTranslation } from '@/contexts/TranslationContext';
import { LanguageSettingsCard } from '@/consumer/components/profile/LanguageSettingsCard';

export const MobileSettings = () => {
  const { theme, colorScheme, setTheme, setColorScheme, isDark, isNative } = useTheme();
  const { currentLanguage } = useTranslation();

  const themes = [
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
    { id: 'auto', label: 'Auto', icon: Monitor }
  ];

  const colorSchemes = [
    { id: 'monolithic', label: 'Monolithic', color: isDark ? '#E5E7EB' : '#1F2937', description: 'Unified gray theme' },
    { id: 'default', label: 'Default', color: '#6B7280', description: 'Standard colors' },
    { id: 'medicine', label: 'Medicine', color: '#8B5CF6', description: 'Medical focus' },
    { id: 'cosmetic', label: 'Cosmetic', color: '#3B82F6', description: 'Beauty & care' },
    { id: 'skin', label: 'Skin', color: '#10B981', description: 'Skin health' },
    { id: 'hair', label: 'Hair', color: '#F59E0B', description: 'Hair care' }
  ];

  return (
    <div className="space-y-6 p-4 bg-gray-50 dark:bg-gray-900 min-h-screen">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h2 className="text-2xl font-bold mb-2 monolithic-text-primary">App Settings</h2>
        <p className="monolithic-text-secondary">
          Customize your MediKnow experience
        </p>
      </motion.div>

      {/* Language Settings */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="monolithic-card border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 monolithic-text-primary">
              <Languages className="h-5 w-5" />
              Language & Region
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 monolithic-bg-accent rounded-lg monolithic-border border">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{currentLanguage.flag}</span>
                  <div>
                    <div className="font-medium monolithic-text-primary">{currentLanguage.nativeName}</div>
                    <div className="text-sm monolithic-text-secondary">{currentLanguage.name}</div>
                  </div>
                </div>
                <Globe className="h-4 w-4 monolithic-text-secondary" />
              </div>
              <LanguageSelector variant="full" />
              <LanguageSettingsCard />
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Theme Mode removed - app is locked to light theme */}


      {/* Color Scheme */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <Card className="monolithic-card border-0 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 monolithic-text-primary">
              <Palette className="h-5 w-5" />
              Color Scheme
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-3">
              {colorSchemes.map((scheme) => (
                <motion.button
                  key={scheme.id}
                  className={`p-4 rounded-xl border-2 transition-all text-left ${
                    colorScheme === scheme.id
                      ? 'border-current bg-current/5 shadow-md'
                      : 'monolithic-border border hover:shadow-sm monolithic-bg-surface'
                  }`}
                  style={{ 
                    borderColor: colorScheme === scheme.id ? scheme.color : undefined,
                    color: colorScheme === scheme.id ? scheme.color : undefined 
                  }}
                  onClick={() => setColorScheme(scheme.id as any)}
                  whileTap={{ scale: 0.98 }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-5 h-5 rounded-full border-2 border-gray-200 dark:border-gray-700"
                        style={{ backgroundColor: scheme.color }}
                      />
                      <div>
                        <div className="font-semibold">{scheme.label}</div>
                        <div className="text-xs monolithic-text-secondary">{scheme.description}</div>
                      </div>
                    </div>
                    {colorScheme === scheme.id && (
                      <div className="w-2 h-2 rounded-full bg-current animate-pulse" />
                    )}
                  </div>
                </motion.button>
              ))}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Native Features */}
      {isNative && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="monolithic-card-elevated border-0 shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 monolithic-text-primary">
                <Smartphone className="h-5 w-5" />
                Native Features
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 monolithic-bg-accent rounded-lg">
                  <span className="monolithic-text-secondary">Platform</span>
                  <span className="font-medium monolithic-text-primary">
                    {isNative ? 'Native App' : 'Web Browser'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-3 monolithic-bg-accent rounded-lg">
                  <span className="monolithic-text-secondary">Haptic Feedback</span>
                  <span className="font-medium text-green-600">Enabled</span>
                </div>
                <div className="flex items-center justify-between p-3 monolithic-bg-accent rounded-lg">
                  <span className="monolithic-text-secondary">Native Camera</span>
                  <span className="font-medium text-green-600">Available</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
};
