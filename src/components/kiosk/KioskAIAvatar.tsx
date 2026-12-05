import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence, type TargetAndTransition } from 'framer-motion';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';

interface KioskAIAvatarProps {
  isListening: boolean;
  isSpeaking: boolean;
  isConnected: boolean;
  onToggleMic: () => void;
  onToggleVolume: () => void;
  volumeEnabled: boolean;
  currentLanguage?: string;
}

export const KioskAIAvatar: React.FC<KioskAIAvatarProps> = ({
  isListening,
  isSpeaking,
  isConnected,
  onToggleMic,
  onToggleVolume,
  volumeEnabled,
  currentLanguage = 'en'
}) => {
  const [currentAnimation, setCurrentAnimation] = useState<'idle' | 'listening' | 'speaking'>('idle');

  useEffect(() => {
    if (isSpeaking) {
      setCurrentAnimation('speaking');
    } else if (isListening) {
      setCurrentAnimation('listening');
    } else {
      setCurrentAnimation('idle');
    }
  }, [isListening, isSpeaking]);

  // Avatar states with different animations
  const avatarStates: Record<'idle' | 'listening' | 'speaking', TargetAndTransition> = {
    idle: {
      scale: [1, 1.02, 1],
      rotate: [0, 1, -1, 0],
      transition: {
        duration: 4,
        repeat: Infinity,
        ease: "easeInOut"
      }
    },
    listening: {
      scale: [1, 1.05, 1],
      boxShadow: [
        "0 0 20px rgba(59, 130, 246, 0.3)",
        "0 0 40px rgba(59, 130, 246, 0.6)",
        "0 0 20px rgba(59, 130, 246, 0.3)"
      ],
      transition: {
        duration: 1.5,
        repeat: Infinity,
        ease: "easeInOut"
      }
    },
    speaking: {
      scale: [1, 1.08, 0.98, 1.03, 1],
      rotate: [0, 2, -1, 1, 0],
      boxShadow: [
        "0 0 20px rgba(16, 185, 129, 0.4)",
        "0 0 50px rgba(16, 185, 129, 0.8)",
        "0 0 30px rgba(16, 185, 129, 0.6)",
        "0 0 20px rgba(16, 185, 129, 0.4)"
      ],
      transition: {
        duration: 0.8,
        repeat: Infinity,
        ease: "easeInOut"
      }
    }
  };

  // Language-specific greeting messages
  const greetingMessages: Record<string, string> = {
    en: "Hello! I'm Medikno, your medical assistant.",
    es: "¡Hola! Soy Medikno, tu asistente médico.",
    fr: "Bonjour! Je suis Medikno, votre assistant médical.",
    de: "Hallo! Ich bin Medikno, Ihr medizinischer Assistent.",
    hi: "नमस्ते! मैं मेडिकनो हूँ, आपका चिकित्सा सहायक।",
    ar: "مرحبا! أنا ميديكنو، مساعدك الطبي.",
    zh: "您好！我是Medikno，您的医疗助手。",
    ja: "こんにちは！私はMedikno、あなたの医療アシスタントです。",
    ko: "안녕하세요! 저는 Medikno, 당신의 의료 도우미입니다.",
    pt: "Olá! Eu sou Medikno, seu assistente médico."
  };

  return (
    <div className="flex flex-col items-center justify-center p-8">
      {/* Connection Status */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className={`
          px-4 py-2 rounded-full text-label-sm font-medium mb-6
          ${isConnected 
            ? 'bg-scoring-excellent/10 text-scoring-excellent border border-scoring-excellent/20' 
            : 'bg-scoring-critical/10 text-scoring-critical border border-scoring-critical/20'
          }
        `}
      >
        {isConnected ? 'AI Assistant Connected' : 'Connecting...'}
      </motion.div>

      {/* Main Avatar Container */}
      <div className="relative mb-8">
        {/* Avatar Circle */}
        <motion.div
          className={`
            w-48 h-48 rounded-full flex items-center justify-center
            bg-gradient-to-br from-primary/10 to-primary-foreground/10
            border-4 border-primary/20 backdrop-blur-lg
            ${!isConnected ? 'opacity-50' : ''}
          `}
          animate={avatarStates[currentAnimation]}
        >
          {/* Avatar Face/Icon */}
          <motion.div
            className="w-32 h-32 rounded-full bg-gradient-to-br from-primary to-primary-foreground flex items-center justify-center"
            animate={{
              background: isSpeaking 
                ? "linear-gradient(135deg, #10b981, #059669)"
                : isListening
                ? "linear-gradient(135deg, #3b82f6, #2563eb)"
                : "linear-gradient(135deg, #8b5cf6, #7c3aed)"
            }}
            transition={{ duration: 0.3 }}
          >
            <span className="text-4xl font-bold text-white">M</span>
          </motion.div>

          {/* Pulse Rings */}
          <AnimatePresence>
            {(isListening || isSpeaking) && (
              <>
                <motion.div
                  className={`absolute inset-0 rounded-full border-2 ${
                    isSpeaking ? 'border-scoring-excellent/30' : 'border-primary/30'
                  }`}
                  initial={{ scale: 1, opacity: 0.8 }}
                  animate={{ scale: 1.3, opacity: 0 }}
                  exit={{ scale: 1, opacity: 0 }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
                <motion.div
                  className={`absolute inset-0 rounded-full border-2 ${
                    isSpeaking ? 'border-scoring-excellent/20' : 'border-primary/20'
                  }`}
                  initial={{ scale: 1, opacity: 0.6 }}
                  animate={{ scale: 1.6, opacity: 0 }}
                  exit={{ scale: 1, opacity: 0 }}
                  transition={{ duration: 1.5, repeat: Infinity, delay: 0.3 }}
                />
              </>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Status Indicator */}
        <motion.div
          className={`
            absolute bottom-4 right-4 w-6 h-6 rounded-full border-2 border-background
            ${isSpeaking 
              ? 'bg-scoring-excellent' 
              : isListening 
              ? 'bg-primary animate-pulse' 
              : 'bg-muted'
            }
          `}
          animate={{ scale: isSpeaking ? [1, 1.2, 1] : 1 }}
          transition={{ duration: 0.5, repeat: isSpeaking ? Infinity : 0 }}
        />
      </div>

      {/* Status Text */}
      <motion.div
        className="text-center mb-6"
        animate={{ opacity: isConnected ? 1 : 0.5 }}
      >
        <h3 className="text-heading-sm font-bold text-foreground mb-2">
          Medikno AI Assistant
        </h3>
        <p className={`text-body-sm ${
          isSpeaking 
            ? 'text-scoring-excellent' 
            : isListening 
            ? 'text-primary' 
            : 'text-muted-foreground'
        }`}>
          {isSpeaking 
            ? 'Speaking...' 
            : isListening 
            ? 'Listening...' 
            : 'Tap the microphone to start'}
        </p>
      </motion.div>

      {/* Current Language Greeting */}
      <motion.div
        className="text-center mb-8 px-6 py-3 bg-muted/50 rounded-lg border"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
      >
        <p className="text-body-sm text-muted-foreground">
          {greetingMessages[currentLanguage] || greetingMessages.en}
        </p>
      </motion.div>

      {/* Control Buttons */}
      <div className="flex items-center gap-6">
        {/* Microphone Control */}
        <motion.button
          className={`
            w-16 h-16 rounded-full flex items-center justify-center
            ${isListening 
              ? 'bg-primary text-primary-foreground' 
              : 'bg-muted text-muted-foreground hover:bg-muted/80'
            }
            transition-colors duration-200 disabled:opacity-50
          `}
          onClick={onToggleMic}
          disabled={false}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          animate={{ 
            scale: isListening ? [1, 1.1, 1] : 1,
            boxShadow: isListening 
              ? ["0 0 0 0 rgba(59, 130, 246, 0.4)", "0 0 0 20px rgba(59, 130, 246, 0)"]
              : "none"
          }}
          transition={{ 
            scale: { duration: 0.6, repeat: isListening ? Infinity : 0 },
            boxShadow: { duration: 1.5, repeat: isListening ? Infinity : 0 }
          }}
        >
          {isListening ? <Mic className="h-6 w-6" /> : <MicOff className="h-6 w-6" />}
        </motion.button>

        {/* Volume Control */}
        <motion.button
          className={`
            w-12 h-12 rounded-full flex items-center justify-center
            ${volumeEnabled 
              ? 'bg-muted text-muted-foreground hover:bg-muted/80' 
              : 'bg-muted/50 text-muted-foreground/50'
            }
            transition-colors duration-200
          `}
          onClick={onToggleVolume}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {volumeEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </motion.button>
      </div>
    </div>
  );
};