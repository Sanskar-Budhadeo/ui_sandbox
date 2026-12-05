
import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useNativeFeatures } from '@/hooks/useNativeFeatures';
import { useNavigate } from 'react-router-dom';

interface VoiceCommand {
  command: string;
  action: () => void;
  description: string;
}

export const VoiceCommands = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isSupported, setIsSupported] = useState(false);
  const { hapticFeedback } = useNativeFeatures();
  const navigate = useNavigate();
  const recognitionRef = useRef<any>(null);

  const voiceCommands: VoiceCommand[] = [
    {
      command: 'scan medicine',
      action: () => navigate('/scan', { state: { initialCategory: 'medicine' } }),
      description: 'Start medicine scanning'
    },
    {
      command: 'scan skin',
      action: () => navigate('/scan', { state: { initialCategory: 'skin' } }),
      description: 'Start face analysis'
    },
    {
      command: 'scan hair',
      action: () => navigate('/scan', { state: { initialCategory: 'hair' } }),
      description: 'Start hair analysis'
    },
    {
      command: 'scan cosmetic',
      action: () => navigate('/scan', { state: { initialCategory: 'cosmetic' } }),
      description: 'Start cosmetic analysis'
    },
    {
      command: 'show reports',
      action: () => navigate('/reports'),
      description: 'View all reports'
    },
    {
      command: 'show dashboard',
      action: () => navigate('/dashboard'),
      description: 'Go to dashboard'
    },
    {
      command: 'show profile',
      action: () => navigate('/profile'),
      description: 'View profile'
    }
  ];

  useEffect(() => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      setIsSupported(true);
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const current = event.resultIndex;
        const transcript = event.results[current][0].transcript.toLowerCase().trim();
        setTranscript(transcript);
        handleVoiceCommand(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };
    }
  }, []);

  const handleVoiceCommand = (command: string) => {
    const matchedCommand = voiceCommands.find(cmd => 
      command.includes(cmd.command) || cmd.command.includes(command)
    );

    if (matchedCommand) {
      hapticFeedback.success();
      speak(`Executing ${matchedCommand.description}`);
      setTimeout(() => {
        matchedCommand.action();
      }, 1000);
    } else {
      hapticFeedback.warning();
      speak('Command not recognized. Please try again.');
    }
  };

  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.8;
      utterance.pitch = 1;
      speechSynthesis.speak(utterance);
    }
  };

  const startListening = async () => {
    if (!isSupported || !recognitionRef.current) return;

    try {
      await hapticFeedback.light();
      setIsListening(true);
      setTranscript('');
      recognitionRef.current.start();
      speak('Listening for command');
    } catch (error) {
      console.error('Error starting speech recognition:', error);
      setIsListening(false);
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsListening(false);
  };

  if (!isSupported) {
    return (
      <Card className="m-4">
        <CardContent className="text-center p-6">
          <VolumeX className="h-12 w-12 mx-auto mb-4 text-gray-400" />
          <p className="text-gray-600">Voice commands not supported on this device</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center"
      >
        <h2 className="text-2xl font-bold mb-2">Voice Commands</h2>
        <p className="text-gray-600 dark:text-gray-400">
          Control MediKnow with your voice
        </p>
      </motion.div>

      {/* Voice Control Button */}
      <div className="flex justify-center">
        <motion.div
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Button
            onClick={isListening ? stopListening : startListening}
            className={`w-20 h-20 rounded-full ${
              isListening 
                ? 'bg-red-500 hover:bg-red-600' 
                : 'bg-skin-primary hover:bg-skin-primary/90'
            }`}
            size="lg"
          >
            <AnimatePresence mode="wait">
              {isListening ? (
                <motion.div
                  key="mic-off"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                >
                  <MicOff className="h-8 w-8" />
                </motion.div>
              ) : (
                <motion.div
                  key="mic-on"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                >
                  <Mic className="h-8 w-8" />
                </motion.div>
              )}
            </AnimatePresence>
          </Button>
        </motion.div>
      </div>

      {/* Listening Status */}
      <AnimatePresence>
        {isListening && (
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="text-center"
          >
            <div className="flex items-center justify-center gap-2 mb-2">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
                className="w-3 h-3 bg-red-500 rounded-full"
              />
              <span className="text-red-500 font-medium">Listening...</span>
            </div>
            {transcript && (
              <p className="text-sm text-gray-600 italic">"{transcript}"</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Available Commands */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Volume2 className="h-5 w-5" />
            <h3 className="font-semibold">Available Commands</h3>
          </div>
          <div className="space-y-2">
            {voiceCommands.map((cmd, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex justify-between items-center p-2 bg-gray-50 rounded-lg"
              >
                <span className="font-mono text-sm">"{cmd.command}"</span>
                <span className="text-xs text-gray-600">{cmd.description}</span>
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
