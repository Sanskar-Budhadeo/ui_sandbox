import React, { createContext, useContext, useRef, useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { usePermissionManager } from '@/hooks/usePermissionManager';

interface WebRTCState {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  connectionState: RTCPeerConnectionState | 'new';
  isAudioMuted: boolean;
  isVideoOff: boolean;
}

interface WebRTCContextType extends WebRTCState {
  initializeMedia: () => Promise<void>;
  joinRoom: (roomId: string, role: 'doctor' | 'patient') => Promise<void>;
  leaveRoom: () => void;
  toggleAudio: () => void;
  toggleVideo: () => void;
  shareScreen: () => Promise<void>;
  stopScreenShare: () => void;
}

const WebRTCContext = createContext<WebRTCContextType | null>(null);

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function WebRTCProvider({ children }: { children: React.ReactNode }) {
  const { ensurePermissions } = usePermissionManager();
  const [state, setState] = useState<WebRTCState>({
    localStream: null,
    remoteStream: null,
    connectionState: 'new',
    isAudioMuted: false,
    isVideoOff: false,
  });

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const roomIdRef = useRef<string>('');
  const roleRef = useRef<'doctor' | 'patient'>('patient');

  const initializeMedia = useCallback(async () => {
    try {
      // Request camera + microphone permissions natively before opening getUserMedia.
      await ensurePermissions('camera');
      await ensurePermissions('microphone');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      localStreamRef.current = stream;
      setState(prev => ({ ...prev, localStream: stream }));
    } catch (err) {
      console.error('Failed to get media devices:', err);
      // Try audio only
      try {
        await ensurePermissions('microphone');
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = audioStream;
        setState(prev => ({ ...prev, localStream: audioStream, isVideoOff: true }));
      } catch {
        console.error('Failed to get any media device');
      }
    }
  }, [ensurePermissions]);

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    
    pc.onicecandidate = (event) => {
      if (event.candidate && channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'ice-candidate',
          payload: { candidate: event.candidate.toJSON(), role: roleRef.current },
        });
      }
    };

    pc.ontrack = (event) => {
      setState(prev => ({ ...prev, remoteStream: event.streams[0] }));
    };

    pc.onconnectionstatechange = () => {
      setState(prev => ({ ...prev, connectionState: pc.connectionState }));
    };

    // Add local tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    peerConnectionRef.current = pc;
    return pc;
  }, []);

  const joinRoom = useCallback(async (roomId: string, role: 'doctor' | 'patient') => {
    roomIdRef.current = roomId;
    roleRef.current = role;

    const pc = createPeerConnection();
    const channel = supabase.channel(`webrtc-${roomId}`);
    channelRef.current = channel;

    channel
      .on('broadcast', { event: 'offer' }, async ({ payload }) => {
        if (payload.role !== role) {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.offer));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          channel.send({
            type: 'broadcast',
            event: 'answer',
            payload: { answer, role },
          });
        }
      })
      .on('broadcast', { event: 'answer' }, async ({ payload }) => {
        if (payload.role !== role && pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(payload.answer));
        }
      })
      .on('broadcast', { event: 'ice-candidate' }, async ({ payload }) => {
        if (payload.role !== role) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
          } catch (err) {
            console.error('Error adding ICE candidate:', err);
          }
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // Doctor creates the offer
          if (role === 'doctor') {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            channel.send({
              type: 'broadcast',
              event: 'offer',
              payload: { offer, role },
            });
          }
        }
      });
  }, [createPeerConnection]);

  const leaveRoom = useCallback(() => {
    peerConnectionRef.current?.close();
    peerConnectionRef.current = null;

    channelRef.current?.unsubscribe();
    channelRef.current = null;

    localStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current = null;

    setState({
      localStream: null,
      remoteStream: null,
      connectionState: 'new',
      isAudioMuted: false,
      isVideoOff: false,
    });
  }, []);

  const toggleAudio = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setState(prev => ({ ...prev, isAudioMuted: !prev.isAudioMuted }));
    }
  }, []);

  const toggleVideo = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach(track => {
        track.enabled = !track.enabled;
      });
      setState(prev => ({ ...prev, isVideoOff: !prev.isVideoOff }));
    }
  }, []);

  const shareScreen = useCallback(async () => {
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      screenStreamRef.current = screenStream;
      const screenTrack = screenStream.getVideoTracks()[0];
      
      const sender = peerConnectionRef.current?.getSenders().find(s => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(screenTrack);
      }

      screenTrack.onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      console.error('Screen share failed:', err);
    }
  }, []);

  const stopScreenShare = useCallback(() => {
    screenStreamRef.current?.getTracks().forEach(t => t.stop());
    screenStreamRef.current = null;

    const videoTrack = localStreamRef.current?.getVideoTracks()[0];
    if (videoTrack) {
      const sender = peerConnectionRef.current?.getSenders().find(s => s.track?.kind === 'video');
      sender?.replaceTrack(videoTrack);
    }
  }, []);

  useEffect(() => {
    return () => leaveRoom();
  }, [leaveRoom]);

  return (
    <WebRTCContext.Provider value={{
      ...state,
      initializeMedia,
      joinRoom,
      leaveRoom,
      toggleAudio,
      toggleVideo,
      shareScreen,
      stopScreenShare,
    }}>
      {children}
    </WebRTCContext.Provider>
  );
}

export function useWebRTC() {
  const context = useContext(WebRTCContext);
  if (!context) throw new Error('useWebRTC must be used within WebRTCProvider');
  return context;
}
