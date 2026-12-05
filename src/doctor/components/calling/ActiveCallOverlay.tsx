import React from 'react';
import { useCall } from '@/doctor/contexts/CallContext';
import { Button } from '@/components/ui/button';
import { Phone, PhoneOff, Mic, MicOff, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const ActiveCallOverlay: React.FC = () => {
  const { callState, endCall, toggleMute } = useCall();

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusText = () => {
    switch (callState.callStatus) {
      case 'connecting': return 'Connecting...';
      case 'ringing': return 'Ringing...';
      case 'in-progress': return formatDuration(callState.callDuration);
      case 'completed': return 'Call ended';
      case 'failed': return 'Call failed';
      case 'busy': return 'Line busy';
      case 'no-answer': return 'No answer';
      default: return '';
    }
  };

  const isVisible = callState.isActive || callState.isConnecting || callState.callStatus === 'completed';

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-toast w-[320px]"
        >
          <div className="bg-foreground text-background rounded-2xl shadow-2xl overflow-hidden">
            {/* Pulsing indicator for ringing/connecting */}
            {(callState.callStatus === 'ringing' || callState.callStatus === 'connecting') && (
              <div className="h-1 bg-primary animate-pulse" />
            )}
            {callState.callStatus === 'in-progress' && (
              <div className="h-1 bg-scoring-good" />
            )}

            <div className="p-4">
              {/* Patient info */}
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                  <Phone className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-sm truncate">{callState.patientName}</p>
                  <p className="text-xs opacity-70 truncate">{callState.patientPhone}</p>
                </div>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={endCall}
                  className="text-background/60 hover:text-background hover:bg-background/10 h-7 w-7"
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>

              {/* Status */}
              <div className="text-center mb-3">
                <p className="text-lg font-mono tracking-wider">
                  {getStatusText()}
                </p>
              </div>

              {/* Controls */}
              {(callState.isActive || callState.isConnecting) && (
                <div className="flex items-center justify-center gap-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={toggleMute}
                    className={`rounded-full h-12 w-12 ${
                      callState.isMuted 
                        ? 'bg-scoring-poor/20 text-scoring-poor hover:bg-scoring-poor/30' 
                        : 'bg-background/10 text-background hover:bg-background/20'
                    }`}
                  >
                    {callState.isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </Button>
                  
                  <Button
                    onClick={endCall}
                    className="rounded-full h-14 w-14 bg-scoring-poor hover:bg-scoring-critical text-white shadow-lg"
                  >
                    <PhoneOff className="w-6 h-6" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
