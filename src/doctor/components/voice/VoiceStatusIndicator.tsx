import React from 'react';
import { Mic, MicOff, Loader2, Volume2, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useVoiceControl } from '@/doctor/contexts/VoiceControlContext';

export function VoiceStatusIndicator() {
  const { 
    state, 
    settings, 
    isSupported, 
    toggleVoice, 
    triggerListening,
    stopListening,
    interimTranscript,
    isWaitingForSpeech,
    startPushToTalk,
    endPushToTalk
  } = useVoiceControl();


  if (!isSupported) {
    return null;
  }

  const getStateIcon = () => {
    switch (state) {
      case 'listening':
        return <Mic className="h-4 w-4" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin" />;
      case 'speaking':
        return <Volume2 className="h-4 w-4" />;
      case 'error':
        return <MicOff className="h-4 w-4" />;
      default:
        return settings.enabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />;
    }
  };

  const getStateColor = () => {
    switch (state) {
      case 'listening':
        return 'bg-scoring-excellent/20 text-scoring-excellent border-scoring-excellent/50';
      case 'processing':
        return 'bg-scoring-average/20 text-scoring-average border-scoring-average/50';
      case 'speaking':
        return 'bg-category-cosmetic/20 text-category-cosmetic border-category-cosmetic/50';
      case 'error':
        return 'bg-scoring-critical/20 text-scoring-critical border-scoring-critical/50';
      default:
        return settings.enabled 
          ? 'bg-muted text-muted-foreground border-border hover:bg-accent'
          : 'bg-muted/50 text-muted-foreground/50 border-border/50';
    }
  };

  const getTooltip = () => {
    if (!settings.enabled) return 'Voice control disabled - Click to enable';
    switch (state) {
      case 'listening':
        return isWaitingForSpeech 
          ? 'Waiting for you to finish speaking...' 
          : 'Listening for command...';
      case 'processing':
        return 'Processing command...';
      case 'speaking':
        return 'Speaking...';
      case 'error':
        return 'Voice error - Click to retry';
      default:
        return settings.pushToTalk 
          ? 'Hold to speak' 
          : `Say "${settings.wakeWord}" or click to activate`;
    }
  };

  const handleClick = () => {
    if (!settings.enabled) {
      toggleVoice();
    } else if (state === 'idle') {
      triggerListening();
    } else {
      // Mid-listen / mid-answer: a click interrupts immediately.
      stopListening();
    }
  };

  const handleTurnOff = () => {
    stopListening();
    if (settings.enabled) toggleVoice();
  };


  const handleMouseDown = () => {
    if (settings.enabled && settings.pushToTalk) {
      startPushToTalk();
    }
  };

  const handleMouseUp = () => {
    if (settings.enabled && settings.pushToTalk) {
      endPushToTalk();
    }
  };

  return (
    <TooltipProvider>
      <div className="flex items-center gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                'relative h-8 w-8 rounded-full border transition-all duration-200',
                getStateColor(),
                state === 'listening' && 'animate-pulse'
              )}
              onClick={!settings.pushToTalk ? handleClick : undefined}
              onMouseDown={handleMouseDown}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleMouseDown}
              onTouchEnd={handleMouseUp}
            >
              {getStateIcon()}

              {/* Status dot */}
              {settings.enabled && state !== 'error' && (
                <span
                  className={cn(
                    'absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full',
                    state === 'listening' ? 'bg-scoring-excellent animate-ping' :
                    state === 'processing' ? 'bg-scoring-average' :
                    state === 'speaking' ? 'bg-category-cosmetic' :
                    'bg-muted-foreground'
                  )}
                />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-[250px]">
            <p className="text-xs">{getTooltip()}</p>
            {state === 'listening' && interimTranscript && (
              <p className="text-xs text-muted-foreground mt-1 italic">
                "{interimTranscript.slice(0, 50)}{interimTranscript.length > 50 ? '...' : ''}"
              </p>
            )}
          </TooltipContent>
        </Tooltip>

        {settings.enabled && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Turn off voice control"
                onClick={handleTurnOff}
                className="h-8 w-8 rounded-full border bg-scoring-critical/15 text-scoring-critical border-scoring-critical/40 hover:bg-scoring-critical/25"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p className="text-xs">Turn off voice control</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );

}
