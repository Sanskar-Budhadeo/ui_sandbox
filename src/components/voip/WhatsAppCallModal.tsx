import React, { useState } from 'react';
import { 
  Mic, 
  MicOff, 
  PhoneOff, 
  Lock, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Minimize2, 
  User, 
  PhoneCall,
  Grid
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { CallInfo, CallState } from '@/lib/green-api-calls';

interface WhatsAppCallModalProps {
  callState: CallState;
  callInfo: CallInfo | null;
  duration: number;
  isMuted: boolean;
  onToggleMute: () => void;
  onHangUp: () => void;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const WhatsAppCallModal: React.FC<WhatsAppCallModalProps> = ({
  callState,
  callInfo,
  duration,
  isMuted,
  onToggleMute,
  onHangUp,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);

  if (callState === 'idle' || callState === 'inc-call') return null;

  const isRinging = callState === 'out-call';
  const displayName = callInfo?.name || (callInfo?.phone ? `+${callInfo.phone}` : 'WhatsApp Patient');
  const displayPhone = callInfo?.phone ? (callInfo.phone.startsWith('+') ? callInfo.phone : `+${callInfo.phone}`) : null;

  // Minimized floating pill view
  if (isMinimized) {
    return (
      <aside aria-label="Active WhatsApp call summary" className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-2 duration-200">
        <div className="flex items-center gap-3 bg-[#111b21] text-white px-4 py-2.5 rounded-full border border-emerald-500/50 shadow-2xl backdrop-blur-md">
          <div className="relative flex h-3 w-3">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isRinging ? 'bg-amber-400' : 'bg-emerald-400'}`} />
            <span className={`relative inline-flex rounded-full h-3 w-3 ${isRinging ? 'bg-amber-500' : 'bg-emerald-500'}`} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold max-w-[120px] truncate">{displayName}</span>
            <span className="text-xs font-mono font-bold text-emerald-400">
              {isRinging ? 'Calling…' : formatDuration(duration)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 pl-1 border-l border-white/10">
            <Button
              size="icon"
              variant="ghost"
              onClick={onToggleMute}
              className="h-7 w-7 rounded-full text-white/80 hover:text-white hover:bg-white/10"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <MicOff className="h-3.5 w-3.5 text-amber-400" /> : <Mic className="h-3.5 w-3.5" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setIsMinimized(false)}
              className="h-7 w-7 rounded-full text-white/80 hover:text-white hover:bg-white/10"
              title="Expand call screen"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="icon"
              variant="destructive"
              onClick={onHangUp}
              className="h-7 w-7 rounded-full bg-rose-600 hover:bg-rose-700 text-white ml-0.5"
              title="End call"
            >
              <PhoneOff className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </aside>
    );
  }

  // Full WhatsApp Native Call Screen UI
  return (
    <aside aria-label="Active WhatsApp call dialog" className="fixed bottom-6 right-6 z-50 animate-in fade-in zoom-in-95 duration-200">
      <div className="w-[340px] sm:w-[360px] bg-gradient-to-b from-[#111b21] via-[#111b21] to-[#0c1317] text-white rounded-3xl border border-[#2a3942] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.7)] p-6 relative overflow-hidden">
        {/* Background Subtle Ambient Glow */}
        <div className="absolute -top-24 -left-24 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Control Bar */}
        <div className="flex items-center justify-between mb-4 relative z-10">
          <div className="flex items-center gap-1.5 text-[11px] text-white/60 bg-white/5 px-2.5 py-1 rounded-full border border-white/5">
            <Lock className="h-3 w-3 text-emerald-400" />
            <span>End-to-end encrypted</span>
          </div>

          <Button
            size="icon"
            variant="ghost"
            onClick={() => setIsMinimized(true)}
            className="h-7 w-7 rounded-full text-white/60 hover:text-white hover:bg-white/10"
            title="Minimize call"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </Button>
        </div>

        {/* Center Caller Stage */}
        <div className="flex flex-col items-center justify-center text-center py-4 relative z-10 space-y-3">
          {/* Pulsing Avatar Frame */}
          <div className="relative">
            <div className={`absolute -inset-2.5 rounded-full ${isRinging ? 'animate-ping bg-amber-400/20' : 'animate-pulse bg-emerald-500/25'}`} />
            <div className="relative h-24 w-24 rounded-full bg-gradient-to-br from-[#202c33] to-[#182229] border-2 border-[#2a3942] flex items-center justify-center shadow-xl">
              <User className="h-12 w-12 text-emerald-400/90" />
            </div>
            {/* WhatsApp Call Badge */}
            <div className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-[#00a884] border-2 border-[#111b21] flex items-center justify-center text-white shadow-md">
              <PhoneCall className="h-3.5 w-3.5" />
            </div>
          </div>

          {/* Caller Details */}
          <div className="space-y-1 max-w-[280px]">
            <h3 className="text-lg font-bold text-white truncate tracking-tight">
              {displayName}
            </h3>
            {displayPhone && (
              <p className="text-xs text-white/60 font-mono tracking-wide">
                {displayPhone}
              </p>
            )}
            
            {/* Call Status & Timer */}
            <div className="pt-1">
              {isRinging ? (
                <div className="flex items-center justify-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                  </span>
                  <span className="text-xs font-medium text-amber-300">
                    Ringing on WhatsApp…
                  </span>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span className="text-sm font-mono font-bold text-emerald-400">
                    {formatDuration(duration)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* WhatsApp Call Action Dock */}
        <div className="pt-4 border-t border-white/10 relative z-10 flex items-center justify-center gap-4">
          {/* Mute Button */}
          <button
            type="button"
            onClick={onToggleMute}
            className={`h-12 w-12 rounded-full flex flex-col items-center justify-center transition-all ${
              isMuted 
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' 
                : 'bg-[#202c33] hover:bg-[#2a3942] text-white/90 border border-white/5'
            }`}
            title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          {/* Speaker Toggle */}
          <button
            type="button"
            onClick={() => setIsSpeakerOn(!isSpeakerOn)}
            className={`h-12 w-12 rounded-full flex flex-col items-center justify-center transition-all ${
              isSpeakerOn 
                ? 'bg-[#202c33] hover:bg-[#2a3942] text-white/90 border border-white/5' 
                : 'bg-white/10 text-white/50 border border-white/5'
            }`}
            title={isSpeakerOn ? 'Speaker output' : 'Earpiece output'}
          >
            {isSpeakerOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
          </button>

          {/* Red Hang Up Button */}
          <button
            type="button"
            onClick={onHangUp}
            className="h-14 w-14 rounded-full bg-rose-600 hover:bg-rose-700 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-rose-900/40 transition-all ml-1 group"
            title="End WhatsApp Call"
          >
            <PhoneOff className="h-6 w-6 transform group-hover:rotate-12 transition-transform" />
          </button>
        </div>
      </div>
    </aside>
  );
};
