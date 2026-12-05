import React, { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Camera, Upload, X, Maximize2 } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Dialog, DialogContent } from '@/components/ui/dialog';

interface Props {
  bookingId: string;
}

export const SessionPhotoGallery: React.FC<Props> = ({ bookingId }) => {
  const queryClient = useQueryClient();
  const [uploading, setUploading] = useState<{ sessionId: string; type: 'before' | 'after' } | null>(null);
  const [compareSession, setCompareSession] = useState<any>(null);
  const [sliderPos, setSliderPos] = useState(50);
  const sliderRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: sessions } = useQuery({
    queryKey: ['session-photos', bookingId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('procedure_sessions')
        .select('id, session_number, scheduled_date, status, before_photo_url, after_photo_url')
        .eq('booking_id', bookingId)
        .order('session_number', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  const handleUpload = async (file: File) => {
    if (!uploading) return;
    const { sessionId, type } = uploading;
    const ext = file.name.split('.').pop();
    const path = `procedure-photos/${bookingId}/${sessionId}/${type}_${Date.now()}.${ext}`;

    try {
      const { error: uploadError } = await supabase.storage.from('clinical-photos').upload(path, file);
      if (uploadError) throw uploadError;

      const { data: urlData } = await supabase.storage
        .from('clinical-photos')
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      const col = type === 'before' ? 'before_photo_url' : 'after_photo_url';
      
      const { error: updateError } = await supabase
        .from('procedure_sessions')
        .update({ [col]: urlData?.signedUrl } as any)
        .eq('id', sessionId).eq('booking_id', bookingId);
      if (updateError) throw updateError;

      toast.success(`${type === 'before' ? 'Before' : 'After'} photo uploaded`);
      queryClient.invalidateQueries({ queryKey: ['session-photos', bookingId] });
    } catch (err: any) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(null);
    }
  };

  const triggerUpload = (sessionId: string, type: 'before' | 'after') => {
    setUploading({ sessionId, type });
    fileInputRef.current?.click();
  };

  const handleSliderMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!sliderRef.current) return;
    const rect = sliderRef.current.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const pos = ((clientX - rect.left) / rect.width) * 100;
    setSliderPos(Math.max(0, Math.min(100, pos)));
  };

  if (!sessions?.length) {
    return <p className="text-xs text-muted-foreground">No sessions found for this procedure.</p>;
  }

  const sessionsWithPhotos = sessions.filter((s: any) => s.before_photo_url || s.after_photo_url);

  return (
    <div className="space-y-3">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Before / After Gallery</p>
      
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleUpload(file);
          e.target.value = '';
        }}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {sessions.map((session: any) => (
          <Card key={session.id} className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">Session {session.session_number}</Badge>
                {session.scheduled_date && (
                  <span className="text-xs text-muted-foreground">{format(new Date(session.scheduled_date), 'dd MMM yyyy')}</span>
                )}
              </div>
              {session.before_photo_url && session.after_photo_url && (
                <Button size="sm" variant="ghost" onClick={() => { setCompareSession(session); setSliderPos(50); }}>
                  <Maximize2 className="h-3 w-3 mr-1" />Compare
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {/* Before */}
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Before</span>
                {session.before_photo_url ? (
                  <img src={session.before_photo_url} alt="Before" className="w-full h-24 object-cover rounded border" />
                ) : (
                  <button
                    onClick={() => triggerUpload(session.id, 'before')}
                    className="w-full h-24 rounded border border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 hover:bg-muted/30 transition-colors"
                  >
                    <Camera className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Upload</span>
                  </button>
                )}
              </div>

              {/* After */}
              <div className="space-y-1">
                <span className="text-xs font-medium text-muted-foreground">After</span>
                {session.after_photo_url ? (
                  <img src={session.after_photo_url} alt="After" className="w-full h-24 object-cover rounded border" />
                ) : (
                  <button
                    onClick={() => triggerUpload(session.id, 'after')}
                    className="w-full h-24 rounded border border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 hover:bg-muted/30 transition-colors"
                  >
                    <Upload className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Upload</span>
                  </button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Comparison Slider Modal */}
      <Dialog open={!!compareSession} onOpenChange={() => setCompareSession(null)}>
        <DialogContent className="max-w-lg p-4">
          {compareSession && (
            <div className="space-y-3">
              <p className="text-sm font-semibold text-center">
                Session {compareSession.session_number} — Before vs After
              </p>
              <div
                ref={sliderRef}
                className="relative w-full h-64 rounded-lg overflow-hidden cursor-col-resize select-none border"
                onMouseMove={(e) => e.buttons === 1 && handleSliderMove(e)}
                onTouchMove={handleSliderMove}
              >
                {/* After (full background) */}
                <img src={compareSession.after_photo_url} alt="After" className="absolute inset-0 w-full h-full object-cover" />
                
                {/* Before (clipped) */}
                <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - sliderPos}% 0 0)` }}>
                  <img src={compareSession.before_photo_url} alt="Before" className="w-full h-full object-cover" />
                </div>

                {/* Slider line */}
                <div className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg" style={{ left: `${sliderPos}%` }}>
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-6 bg-white rounded-full shadow-md flex items-center justify-center">
                    <span className="text-xs text-foreground">⇔</span>
                  </div>
                </div>

                {/* Labels */}
                <span className="absolute top-2 left-2 bg-black/50 text-white text-xs px-2 py-0.5 rounded">Before</span>
                <span className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-0.5 rounded">After</span>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
