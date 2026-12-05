
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/contexts/TranslationContext';
import { Globe, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

export const TranslationDebug = () => {
  const { currentLanguage, isTranslating, changeLanguage, resetToEnglish, isGoogleTranslateReady } = useTranslation();

  const testLanguages = [
    { code: 'hi', name: 'Hindi' },
    { code: 'es', name: 'Spanish' },
    { code: 'fr', name: 'French' },
    { code: 'ar', name: 'Arabic' },
    { code: 'zh-cn', name: 'Chinese' }
  ];

  const checkGoogleTranslateStatus = () => {
    const combo = document.querySelector('.goog-te-combo');
    const frame = document.querySelector('.goog-te-banner-frame');
    
    console.log('Google Translate Status:');
    console.log('- Combo element:', combo ? 'Found' : 'Not found');
    console.log('- Banner frame:', frame ? 'Found' : 'Not found');
    console.log('- Current URL:', window.location.href);
    
    if (combo) {
      console.log('- Available languages:', (combo as HTMLSelectElement).options.length);
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Translation Debug Panel
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Status */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-2">
            {isGoogleTranslateReady ? (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            ) : (
              <AlertCircle className="h-4 w-4 text-red-600" />
            )}
            <span className="text-sm">
              Google Translate: {isGoogleTranslateReady ? 'Ready' : 'Not Ready'}
            </span>
          </div>
          
          <div className="flex items-center gap-2">
            {isTranslating ? (
              <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            )}
            <span className="text-sm">
              Status: {isTranslating ? 'Translating...' : 'Ready'}
            </span>
          </div>
        </div>

        {/* Current Language */}
        <div className="p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">{currentLanguage.flag}</span>
            <span className="font-medium">{currentLanguage.nativeName}</span>
            <span className="text-sm text-gray-500">({currentLanguage.name})</span>
          </div>
          <div className="text-xs text-gray-600">Code: {currentLanguage.code}</div>
        </div>

        {/* Test Buttons */}
        <div className="space-y-2">
          <div className="text-sm font-medium">Quick Test Languages:</div>
          <div className="flex flex-wrap gap-2">
            {testLanguages.map((lang) => (
              <Button
                key={lang.code}
                variant="outline"
                size="sm"
                onClick={() => changeLanguage(lang.code)}
                disabled={isTranslating}
                className="text-xs"
              >
                {lang.name}
              </Button>
            ))}
          </div>
        </div>

        {/* Control Buttons */}
        <div className="flex gap-2 pt-4 border-t">
          <Button
            variant="outline"
            onClick={resetToEnglish}
            disabled={isTranslating}
          >
            Reset to English
          </Button>
          
          <Button
            variant="outline"
            onClick={checkGoogleTranslateStatus}
          >
            Check Status
          </Button>
        </div>

        {/* Sample Text */}
        <div className="p-4 bg-blue-50 rounded-lg">
          <div className="text-sm font-medium mb-2">Sample Text for Translation:</div>
          <p className="text-sm">
            Welcome to Medikno! This is your personal health and beauty analysis assistant. 
            We help you analyze medicines, cosmetics, skin care products, and hair care items 
            using advanced AI technology.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
