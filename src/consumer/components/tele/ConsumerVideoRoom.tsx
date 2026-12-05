import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { WebRTCProvider, useWebRTC } from '@/components/tele/WebRTCProvider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Mic, MicOff, Video, VideoOff, PhoneOff } from 'lucide-react';
import { toast } from 'sonner';

function ConsumerVideoInner() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    localStream, remoteStream, connectionState,
    isAudioMuted, isVideoOff,
    initializeMedia, joinRoom, leaveRoom,
    toggleAudio, toggleVideo,
  } = useWebRTC();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (roomId) {
      initializeMedia().then(() => joinRoom(roomId, 'patient'));
      // Mark patient joined
      (supabase.from('virtual_consultations') as any)
        .update({ patient_joined_at: new Date().toISOString() })
        .eq('room_id', roomId)
        .then(() => {});
    }
    return () => leaveRoom();
  }, [roomId]);

  useEffect(() => {
    if (localVideoRef.current && localStream) localVideoRef.current.srcObject = localStream;
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) remoteVideoRef.current.srcObject = remoteStream;
  }, [remoteStream]);

  const handleEndCall = () => {
    leaveRoom();
    toast.success('Consultation ended');
    navigate('/virtual-consultation');
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col bg-background">
      {/* Video Area */}
      <div className="flex-1 relative bg-muted rounded-xl overflow-hidden">
        <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
        {!remoteStream && (
          <div className="absolute inset-0 flex items-center justify-center text-center text-muted-foreground">
            <div>
              <Video className="h-16 w-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg font-medium">Waiting for doctor to join...</p>
              <Badge variant="outline" className="mt-2">
                {connectionState === 'new' ? 'Connecting...' : connectionState}
              </Badge>
            </div>
          </div>
        )}

        {/* Local PiP */}
        <div className="absolute bottom-4 right-4 w-32 h-24 rounded-xl overflow-hidden shadow-lg border-2 border-background">
          <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover mirror" />
          {isVideoOff && (
            <div className="absolute inset-0 bg-muted flex items-center justify-center">
              <VideoOff className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-4 py-4">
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
        <Button variant="destructive" size="icon-lg" onClick={handleEndCall} className="rounded-full">
          <PhoneOff className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}

export default function ConsumerVideoRoom() {
  return (
    <WebRTCProvider>
      <ConsumerVideoInner />
    </WebRTCProvider>
  );
}
