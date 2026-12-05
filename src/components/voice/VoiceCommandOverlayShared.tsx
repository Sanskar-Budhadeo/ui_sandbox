import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, X, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useVoiceNavigation } from '@/contexts/VoiceNavigationContext';

export function VoiceCommandOverlayShared() {
  const {
    showOverlay,
    setShowOverlay,
    state,
    interimTranscript,
    lastCommand,
    isWaitingForSpeech,
    getCommandsByCategory,
  } = useVoiceNavigation();

  const commands = getCommandsByCategory();

  return (
    <AnimatePresence>
      {showOverlay && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed bottom-4 right-4 z-nav w-80 max-h-[70vh] overflow-y-auto bg-card border border-border rounded-xl shadow-xl"
        >
          <div className="sticky top-0 bg-card border-b p-3 flex items-center justify-between rounded-t-xl">
            <div className="flex items-center gap-2">
              <div className={`h-3 w-3 rounded-full ${
                state === 'listening' ? 'bg-destructive animate-pulse' :
                state === 'processing' ? 'bg-amber-500 animate-pulse' :
                state === 'speaking' ? 'bg-primary animate-pulse' :
                'bg-muted-foreground'
              }`} />
              <span className="text-sm font-medium">
                {state === 'listening' ? 'Listening...' :
                 state === 'processing' ? 'Processing...' :
                 state === 'speaking' ? 'Speaking...' :
                 'Voice Commands'}
              </span>
            </div>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowOverlay(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {(interimTranscript || isWaitingForSpeech) && (
            <div className="p-3 border-b bg-muted/30">
              <div className="flex items-center gap-2">
                {state === 'processing' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <Mic className="h-4 w-4 text-destructive animate-pulse" />
                )}
                <span className="text-sm italic text-muted-foreground">
                  {interimTranscript || 'Waiting for speech...'}
                </span>
              </div>
            </div>
          )}

          {lastCommand && (
            <div className="px-3 py-2 border-b">
              <p className="text-xs text-muted-foreground">Last: <span className="text-foreground">{lastCommand}</span></p>
            </div>
          )}

          <div className="p-3 space-y-3">
            {commands.navigation.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-1.5">Navigation</p>
                <div className="flex flex-wrap gap-1">
                  {commands.navigation.map((c, i) => (
                    <Badge key={i} variant="outline" className="text-xs font-normal">
                      {c.patterns[0]}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {commands.actions.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-1.5">Actions</p>
                <div className="flex flex-wrap gap-1">
                  {commands.actions.map((c, i) => (
                    <Badge key={i} variant="secondary" className="text-xs font-normal">
                      {c.patterns[0]}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
            {commands.scroll.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-1.5">Scroll</p>
                <div className="flex flex-wrap gap-1">
                  {commands.scroll.map((c, i) => (
                    <Badge key={i} variant="secondary" className="text-xs font-normal">
                      {c.patterns[0]}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-3 border-t bg-muted/20 rounded-b-xl">
            <p className="text-xs text-muted-foreground text-center">
              Say <span className="font-medium">"Hey Medikno"</span> then your command
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
