import React, { createContext, useContext, ReactNode } from 'react';
import { useDoctorVoice, VoiceState, VoiceSettings } from '@/doctor/hooks/useDoctorVoice';

interface VoiceControlContextType {
  state: VoiceState;
  transcript: string;
  interimTranscript: string;
  lastCommand: string;
  settings: VoiceSettings;
  isSupported: boolean;
  showOverlay: boolean;
  isWaitingForSpeech: boolean;
  setShowOverlay: (show: boolean) => void;
  updateSettings: (settings: Partial<VoiceSettings>) => void;
  startListening: () => void;
  stopListening: () => void;
  toggleVoice: () => void;
  triggerListening: () => void;
  speak: (text: string) => void;
  startPushToTalk: () => void;
  endPushToTalk: () => void;
}

const VoiceControlContext = createContext<VoiceControlContextType | null>(null);

export function VoiceControlProvider({ children }: { children: ReactNode }) {
  const voiceControl = useDoctorVoice();

  return (
    <VoiceControlContext.Provider value={voiceControl}>
      {children}
    </VoiceControlContext.Provider>
  );
}

export function useVoiceControl() {
  const context = useContext(VoiceControlContext);
  if (!context) {
    throw new Error('useVoiceControl must be used within a VoiceControlProvider');
  }
  return context;
}
