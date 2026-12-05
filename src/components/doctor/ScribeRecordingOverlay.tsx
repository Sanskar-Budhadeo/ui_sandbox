import React from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Mic, Square, X, Loader2, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { ScribeState } from '@/doctor/hooks/useVoiceScribe';
import { cn } from '@/lib/utils';

interface ScribeRecordingOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  state: ScribeState;
  recordingDuration: number;
  transcript: string;
  error: string | null;
  onStopRecording: () => void;
  onCancel: () => void;
  onRetry: () => void;
}

export const ScribeRecordingOverlay: React.FC<ScribeRecordingOverlayProps> = ({
  isOpen,
  onClose,
  state,
  recordingDuration,
  transcript,
  error,
  onStopRecording,
  onCancel,
  onRetry
}) => {
  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStateIcon = () => {
    switch (state) {
      case 'recording':
        return (
          <div className="relative">
            <div className="w-24 h-24 rounded-full bg-destructive/20 flex items-center justify-center animate-pulse">
              <Mic className="w-12 h-12 text-destructive" />
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-destructive animate-ping opacity-30" />
          </div>
        );
      case 'transcribing':
        return (
          <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center">
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
          </div>
        );
      case 'parsing':
        return (
          <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center">
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
          </div>
        );
      case 'complete':
        return (
          <div className="w-24 h-24 rounded-full bg-scoring-excellent/20 flex items-center justify-center">
            <CheckCircle className="w-12 h-12 text-scoring-excellent" />
          </div>
        );
      case 'error':
        return (
          <div className="w-24 h-24 rounded-full bg-destructive/20 flex items-center justify-center">
            <AlertCircle className="w-12 h-12 text-destructive" />
          </div>
        );
      default:
        return null;
    }
  };

  const getStateMessage = () => {
    switch (state) {
      case 'recording':
        return 'Recording... Speak your treatment plan';
      case 'transcribing':
        return 'Transcribing audio...';
      case 'parsing':
        return 'Generating treatment plan...';
      case 'complete':
        return 'Treatment plan ready!';
      case 'error':
        return error || 'An error occurred';
      default:
        return '';
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <div className="flex flex-col items-center py-6 space-y-6">
          {/* State Icon */}
          {getStateIcon()}

          {/* Duration (only when recording) */}
          {state === 'recording' && (
            <div className="text-3xl font-mono font-bold text-foreground">
              {formatDuration(recordingDuration)}
            </div>
          )}

          {/* State Message */}
          <p className={cn(
            "text-center text-lg",
            state === 'error' ? 'text-destructive' : 'text-muted-foreground'
          )}>
            {getStateMessage()}
          </p>

          {/* Transcript Preview */}
          {transcript && state !== 'recording' && (
            <div className="w-full max-h-32 overflow-y-auto bg-muted/50 rounded-lg p-3">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Transcript: </span>
                {transcript}
              </p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            {state === 'recording' && (
              <>
                <Button
                  variant="outline"
                  size="lg"
                  onClick={onCancel}
                >
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="lg"
                  onClick={onStopRecording}
                >
                  <Square className="w-4 h-4 mr-2" />
                  Stop Recording
                </Button>
              </>
            )}

            {(state === 'transcribing' || state === 'parsing') && (
              <Button variant="outline" size="lg" onClick={onCancel}>
                <X className="w-4 h-4 mr-2" />
                Cancel
              </Button>
            )}

            {state === 'error' && (
              <>
                <Button variant="outline" size="lg" onClick={onCancel}>
                  <X className="w-4 h-4 mr-2" />
                  Cancel
                </Button>
                <Button variant="default" size="lg" onClick={onRetry}>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Retry
                </Button>
              </>
            )}

            {state === 'complete' && (
              <Button variant="default" size="lg" onClick={onClose}>
                <CheckCircle className="w-4 h-4 mr-2" />
                View Treatment Plan
              </Button>
            )}
          </div>

          {/* Tips */}
          {state === 'recording' && (
            <div className="text-xs text-muted-foreground text-center max-w-xs">
              <p className="font-medium mb-1">Tips:</p>
              <p>• Speak clearly and mention medication names, dosages, and durations</p>
              <p>• Include procedure names and number of sessions</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
