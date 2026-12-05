import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { WebRTCProvider, useWebRTC } from '@/components/tele/WebRTCProvider';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, Video, VideoOff, PhoneOff, Monitor, MessageSquare, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

function VideoRoomInner() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { 
    localStream, remoteStream, connectionState, 
    isAudioMuted, isVideoOff,
    initializeMedia, joinRoom, leaveRoom, 
    toggleAudio, toggleVideo, shareScreen 
  } = useWebRTC();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [consultationId, setConsultationId] = useState<string | null>(null);

  useEffect(() => {
    if (roomId) {
      initializeMedia().then(() => joinRoom(roomId, 'doctor'));
      fetchConsultation();
    }
    return () => leaveRoom();
  }, [roomId]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const fetchConsultation = async () => {
    if (!roomId) return;
    const { data } = await (supabase.from('virtual_consultations') as any)
      .select('id, consultation_notes')
      .eq('room_id', roomId)
      .single();
    if (data) {
      setConsultationId(data.id);
      setNotes(data.consultation_notes || '');
    }
  };

  const handleEndCall = async () => {
    if (consultationId) {
      await (supabase.from('virtual_consultations') as any)
        .update({ 
          status: 'completed', 
          ended_at: new Date().toISOString(),
          consultation_notes: notes 
        })
        .eq('id', consultationId);
    }
    leaveRoom();
    toast.success('Consultation ended');
    navigate('/doctor/tele-consultations');
  };

  const saveNotes = async () => {
    if (!consultationId) return;
    await (supabase.from('virtual_consultations') as any)
      .update({ consultation_notes: notes })
      .eq('id', consultationId);
    toast.success('Notes saved');
  };

  return (
    <div className="h-[calc(100vh-80px)] flex flex-col bg-background">
      {/* Video Area */}
      <div className="flex-1 relative bg-muted rounded-xl overflow-hidden">
        {/* Remote Video (full size) */}
        <video 
          ref={remoteVideoRef} 
          autoPlay 
          playsInline 
          className="w-full h-full object-cover"
        />
        {!remoteStream && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <Video className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">Waiting for patient to join...</p>
              <Badge variant="outline" className="mt-2">
                {connectionState === 'new' ? 'Connecting...' : connectionState}
              </Badge>
            </div>
          </div>
        )}

        {/* Local Video (PiP) */}
        <div className="absolute bottom-4 right-4 w-48 h-36 rounded-xl overflow-hidden shadow-lg border-2 border-background">
          <video 
            ref={localVideoRef} 
            autoPlay 
            playsInline 
            muted 
            className="w-full h-full object-cover mirror"
          />
          {isVideoOff && (
            <div className="absolute inset-0 bg-muted flex items-center justify-center">
              <VideoOff className="h-8 w-8 text-muted-foreground" />
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-3 py-4">
        <Button
          variant={isAudioMuted ? 'destructive' : 'outline'}
          size="icon-lg"
          onClick={toggleAudio}
          className="rounded-full"
        >
          {isAudioMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </Button>
        <Button
          variant={isVideoOff ? 'destructive' : 'outline'}
          size="icon-lg"
          onClick={toggleVideo}
          className="rounded-full"
        >
          {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
        </Button>
        <Button variant="outline" size="icon-lg" onClick={shareScreen} className="rounded-full">
          <Monitor className="h-5 w-5" />
        </Button>
        <Button
          variant={showNotes ? 'default' : 'outline'}
          size="icon-lg"
          onClick={() => setShowNotes(!showNotes)}
          className="rounded-full"
        >
          <FileText className="h-5 w-5" />
        </Button>
        <Button variant="destructive" size="icon-lg" onClick={handleEndCall} className="rounded-full">
          <PhoneOff className="h-5 w-5" />
        </Button>
      </div>

      {/* Notes Panel */}
      {showNotes && (
        <Card className="absolute right-4 top-4 w-80 z-10 shadow-xl">
          <CardContent className="p-4 space-y-3">
            <h4 className="font-semibold text-sm">Consultation Notes</h4>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add clinical notes..."
              rows={6}
              className="text-sm"
            />
            <Button size="sm" onClick={saveNotes} className="w-full">Save Notes</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function VideoConsultationRoom() {
  return (
    <WebRTCProvider>
      <VideoRoomInner />
    </WebRTCProvider>
  );
}
