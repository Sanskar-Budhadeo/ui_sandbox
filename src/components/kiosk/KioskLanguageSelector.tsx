import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2, Check } from 'lucide-react';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { useTranslation } from '@/contexts/TranslationContext';

interface KioskLanguageSelectorProps {
  onLanguageSelect: (language: { code: string; name: string; flag: string }) => void;
  selectedLanguage?: string;
}

const KIOSK_LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇺🇸', voice: true },
  { code: 'es', name: 'Español', flag: '🇪🇸', voice: true },
  { code: 'fr', name: 'Français', flag: '🇫🇷', voice: true },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪', voice: true },
  { code: 'hi', name: 'हिन्दी', flag: '🇮🇳', voice: true },
  { code: 'ar', name: 'العربية', flag: '🇸🇦', voice: true },
  { code: 'zh', name: '中文', flag: '🇨🇳', voice: true },
  { code: 'ja', name: '日本語', flag: '🇯🇵', voice: true },
  { code: 'ko', name: '한국어', flag: '🇰🇷', voice: true },
  { code: 'pt', name: 'Português', flag: '🇧🇷', voice: true },
];

export const KioskLanguageSelector: React.FC<KioskLanguageSelectorProps> = ({
  onLanguageSelect,
  selectedLanguage = 'en'
}) => {
  const { currentLanguage, changeLanguage } = useTranslation();
  const [isPlaying, setIsPlaying] = useState<string | null>(null);

  const handleLanguageSelect = async (language: typeof KIOSK_LANGUAGES[0]) => {
    await changeLanguage(language.code);
    onLanguageSelect(language);
  };

  const playLanguageDemo = async (language: typeof KIOSK_LANGUAGES[0]) => {
    if (!language.voice) return;
    
    setIsPlaying(language.code);
    
    try {
      // Create a demo message in the selected language
      const demoMessages: Record<string, string> = {
        en: "Hello! I'm your medical assistant. How can I help you today?",
        es: "¡Hola! Soy tu asistente médico. ¿Cómo puedo ayudarte hoy?",
        fr: "Bonjour! Je suis votre assistant médical. Comment puis-je vous aider aujourd'hui?",
        de: "Hallo! Ich bin Ihr medizinischer Assistent. Wie kann ich Ihnen heute helfen?",
        hi: "नमस्ते! मैं आपका चिकित्सा सहायक हूँ। आज मैं आपकी कैसे सहायता कर सकता हूँ?",
        ar: "مرحبا! أنا مساعدك الطبي. كيف يمكنني مساعدتك اليوم؟",
        zh: "您好！我是您的医疗助手。今天我可以为您做些什么？",
        ja: "こんにちは！私はあなたの医療アシスタントです。今日はどのようにお手伝いできますか？",
        ko: "안녕하세요! 저는 당신의 의료 도우미입니다. 오늘 어떻게 도와드릴까요?",
        pt: "Olá! Eu sou seu assistente médico. Como posso ajudá-lo hoje?"
      };

      const message = demoMessages[language.code] || demoMessages.en;
      
      // Use Web Speech API for demo
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.lang = language.code;
        utterance.rate = 0.9;
        utterance.pitch = 1;
        
        utterance.onend = () => {
          setIsPlaying(null);
        };
        
        utterance.onerror = () => {
          setIsPlaying(null);
        };
        
        speechSynthesis.speak(utterance);
      }
    } catch (error) {
      console.error('Error playing language demo:', error);
      setIsPlaying(null);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center mb-8"
      >
        <h2 className="text-display-md font-bold text-foreground mb-4">
          Select Your Language
        </h2>
        <p className="text-body-lg text-muted-foreground">
          Choose your preferred language for the medical consultation
        </p>
      </motion.div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {KIOSK_LANGUAGES.map((language, index) => (
          <motion.div
            key={language.code}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            className="relative"
          >
            <EnhancedButton
              variant={selectedLanguage === language.code ? "primary" : "outline"}
              size="lg"
              className={`
                w-full h-24 flex flex-col items-center justify-center gap-2 p-4
                ${selectedLanguage === language.code ? 'ring-2 ring-primary' : ''}
                hover:scale-105 transition-all duration-200
              `}
              onClick={() => handleLanguageSelect(language)}
            >
              {selectedLanguage === language.code && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute top-2 right-2"
                >
                  <Check className="h-5 w-5 text-primary" />
                </motion.div>
              )}
              
              <span className="text-2xl">{language.flag}</span>
              <span className="text-label-sm font-medium text-center leading-tight">
                {language.name}
              </span>
            </EnhancedButton>

            {language.voice && (
              <motion.button
                className={`
                  absolute bottom-2 left-2 p-1.5 rounded-full 
                  bg-background/80 backdrop-blur-sm border border-border
                  hover:bg-muted transition-colors
                  ${isPlaying === language.code ? 'animate-pulse' : ''}
                `}
                onClick={(e) => {
                  e.stopPropagation();
                  playLanguageDemo(language);
                }}
                disabled={isPlaying === language.code}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
              >
                <Volume2 className={`h-4 w-4 ${isPlaying === language.code ? 'text-primary' : 'text-muted-foreground'}`} />
              </motion.button>
            )}
          </motion.div>
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="mt-8 text-center"
      >
        <p className="text-body-sm text-muted-foreground">
          Click the speaker icon to hear a sample in that language
        </p>
      </motion.div>
    </div>
  );
};