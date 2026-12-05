import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, X, Volume2, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useVoiceControl } from '@/doctor/contexts/VoiceControlContext';
import { getCommandsByCategory } from '@/doctor/config/voiceCommands';

export function VoiceCommandOverlay() {
  const { 
    state, 
    transcript, 
    interimTranscript,
    showOverlay, 
    setShowOverlay, 
    settings,
    isWaitingForSpeech 
  } = useVoiceControl();
  const commands = getCommandsByCategory();

  if (!showOverlay) return null;

  const displayTranscript = interimTranscript || transcript;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-modal bg-background/80 backdrop-blur-sm flex items-center justify-center p-4"
        onClick={() => setShowOverlay(false)}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="w-full max-w-2xl"
          onClick={e => e.stopPropagation()}
        >
          <Card className="border-2 border-category-medicine/30 shadow-2xl">
            <CardContent className="p-6">
              {/* Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-full ${
                    state === 'listening' 
                      ? 'bg-scoring-excellent/20 animate-pulse' 
                      : state === 'speaking'
                      ? 'bg-category-cosmetic/20'
                      : state === 'processing'
                      ? 'bg-scoring-average/20'
                      : 'bg-muted'
                  }`}>
                    {state === 'speaking' ? (
                      <Volume2 className="h-6 w-6 text-category-cosmetic" />
                    ) : state === 'processing' ? (
                      <Loader2 className="h-6 w-6 text-scoring-average animate-spin" />
                    ) : (
                      <Mic className={`h-6 w-6 ${state === 'listening' ? 'text-scoring-excellent' : 'text-muted-foreground'}`} />
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold text-lg">
                      {state === 'listening' 
                        ? (isWaitingForSpeech ? 'Listening...' : 'Ready for command')
                        : state === 'speaking' ? 'Speaking...' 
                        : state === 'processing' ? 'Processing...' 
                        : 'Voice Commands'}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {state === 'listening' && isWaitingForSpeech
                        ? 'Speak clearly, I\'ll wait for you to finish'
                        : 'Say a command or tap outside to close'}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setShowOverlay(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>

              {/* Real-time Transcript Display */}
              {(displayTranscript || state === 'listening') && (
                <div className="mb-6 p-4 bg-muted/50 rounded-lg border">
                  {displayTranscript ? (
                    <>
                      <p className="text-sm text-muted-foreground mb-1">
                        {interimTranscript ? 'You\'re saying:' : 'You said:'}
                      </p>
                      <p className={`text-lg font-medium ${interimTranscript ? 'text-muted-foreground' : ''}`}>
                        "{displayTranscript}"
                      </p>
                      {isWaitingForSpeech && (
                        <p className="text-xs text-scoring-excellent mt-2 flex items-center gap-1">
                          <span className="inline-block w-2 h-2 bg-scoring-excellent rounded-full animate-pulse" />
                          Waiting for you to finish speaking...
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-muted-foreground text-center">
                      Start speaking...
                    </p>
                  )}
                </div>
              )}

              {/* Available Commands */}
              <ScrollArea className="h-[280px] pr-4">
                <div className="space-y-4">
                  {/* Navigation Commands */}
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground mb-2 flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">Navigation</Badge>
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {commands.navigation.map((cmd, i) => (
                        <div key={i} className="text-sm p-2 bg-muted/30 rounded">
                          <span className="text-category-medicine">"{cmd.patterns[0]}"</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action Commands */}
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground mb-2 flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">Actions</Badge>
                    </h4>
                    <div className="grid grid-cols-2 gap-2">
                      {commands.actions.map((cmd, i) => (
                        <div key={i} className="text-sm p-2 bg-muted/30 rounded">
                          <span className="text-category-skin">"{cmd.patterns[0]}"</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Scroll Commands */}
                  <div>
                    <h4 className="text-sm font-semibold text-muted-foreground mb-2 flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">Scroll</Badge>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {commands.scroll.map((cmd, i) => (
                        <div key={i} className="text-sm p-2 bg-muted/30 rounded">
                          <span className="text-category-hair">"{cmd.patterns[0]}"</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </ScrollArea>

              {/* Footer */}
              <div className="mt-4 pt-4 border-t text-center text-sm text-muted-foreground">
                {settings.pushToTalk ? (
                  <span>Push-to-talk mode enabled</span>
                ) : (
                  <>Wake word: <span className="font-medium text-foreground">"{settings.wakeWord}"</span></>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
