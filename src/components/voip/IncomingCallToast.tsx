import React from 'react';
import { Phone, PhoneOff, User, Lock, PhoneCall } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { CallInfo, CallState } from '@/lib/green-api-calls';

interface IncomingCallToastProps {
  callState: CallState;
  callInfo: CallInfo | null;
  onAccept: () => void;
  onReject: () => void;
}

export const IncomingCallToast: React.FC<IncomingCallToastProps> = ({
  callState,
  callInfo,
  onAccept,
  onReject,
}) => {
  if (callState !== 'inc-call' || !callInfo || callInfo.direction !== 'inbound') return null;

  const displayName = callInfo.name || (callInfo.phone ? `+${callInfo.phone}` : 'Patient Call');
  const displayPhone = callInfo.phone ? (callInfo.phone.startsWith('+') ? callInfo.phone : `+${callInfo.phone}`) : null;

  return (
    <aside aria-label="Incoming WhatsApp call alert" className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5 duration-300">
      <div className="w-[340px] bg-gradient-to-b from-[#111b21] via-[#111b21] to-[#0c1317] text-white p-5 rounded-3xl border border-emerald-500/40 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-md relative overflow-hidden">
        {/* Ambient Ringing Glow */}
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />

        {/* Security Tag */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-medium">
            <Lock className="h-2.5 w-2.5" />
            <span>Incoming WhatsApp Audio Call</span>
          </div>
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
        </div>

        {/* Caller Avatar & Bio */}
        <div className="flex items-center gap-3.5 mb-5">
          <div className="relative">
            <div className="absolute -inset-1 rounded-full animate-ping bg-emerald-500/30" />
            <div className="relative h-13 w-13 rounded-full bg-[#202c33] border-2 border-emerald-500/60 flex items-center justify-center text-emerald-400 shadow-md">
              <User className="h-7 w-7" />
            </div>
            <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-[#00a884] border-2 border-[#111b21] flex items-center justify-center text-white">
              <PhoneCall className="h-2.5 w-2.5" />
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="text-base font-bold truncate text-white tracking-tight">
              {displayName}
            </h4>
            {displayPhone && (
              <p className="text-xs text-white/60 font-mono">
                {displayPhone}
              </p>
            )}
            <p className="text-[11px] text-emerald-400/90 font-medium animate-pulse mt-0.5">
              Ringing…
            </p>
          </div>
        </div>

        {/* Accept / Decline Action Dock */}
        <div className="flex items-center gap-3 pt-1">
          <Button
            size="default"
            variant="ghost"
            onClick={onReject}
            className="flex-1 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 hover:text-rose-200 border border-rose-500/30 rounded-2xl h-11 transition-all"
          >
            <PhoneOff className="h-4 w-4 mr-2 text-rose-400" />
            Decline
          </Button>

          <Button
            size="default"
            onClick={onAccept}
            className="flex-1 bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold rounded-2xl h-11 shadow-lg shadow-emerald-950/50 transition-all active:scale-95"
          >
            <Phone className="h-4 w-4 mr-2" />
            Accept
          </Button>
        </div>
      </div>
    </aside>
  );
};
