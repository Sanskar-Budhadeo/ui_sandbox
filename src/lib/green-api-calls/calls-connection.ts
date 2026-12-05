import { ReconnectingSocket } from './reconnecting-socket';
import type { CallInfo, CallState, SignalingMessage } from './types';

export class CallsConnection extends EventTarget {
  private socket: ReconnectingSocket;
  private peer: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionSet = false;
  private currentState: CallState | null = null;
  private bridgeDeferred: { resolve: () => void; reject: (err: any) => void; promise: Promise<void> } | null = null;

  constructor(wssUrl: string) {
    super();
    this.socket = new ReconnectingSocket(wssUrl);
    this.socket.addEventListener('message', (e: any) => this.handleSignaling(e.detail));
  }

  private handleSignaling(msg: SignalingMessage) {
    if (!msg || typeof msg !== 'object') return;

    // 1. WebRTC SDP Answer from Green-API
    if (msg.type === 'answer' || msg.type === 'call_answer') {
      const answerDesc = (msg as any).answer || (msg.sdp ? { type: 'answer', sdp: msg.sdp } : null) || (msg as any).payload?.answer;
      if (answerDesc && this.peer) {
        const sdpInit: RTCSessionDescriptionInit = typeof answerDesc === 'string'
          ? { type: 'answer', sdp: answerDesc }
          : (answerDesc.sdp ? { type: 'answer', sdp: answerDesc.sdp } : answerDesc);

        this.peer.setRemoteDescription(new RTCSessionDescription(sdpInit))
          .then(async () => {
            this.remoteDescriptionSet = true;
            for (const cand of this.pendingCandidates) {
              try {
                await this.peer?.addIceCandidate(new RTCIceCandidate(cand));
              } catch (err) {
                console.warn('[CallsConnection] Error applying queued candidate:', err);
              }
            }
            this.pendingCandidates = [];
            if (this.bridgeDeferred) {
              this.bridgeDeferred.resolve();
              this.bridgeDeferred = null;
            }
          })
          .catch((err) => {
            console.error('[CallsConnection] setRemoteDescription failed:', err);
            if (this.bridgeDeferred) {
              this.bridgeDeferred.reject(err);
              this.bridgeDeferred = null;
            }
          });
      }
      return;
    }

    // 2. WebRTC ICE Candidate from Green-API (accepts 'ice-candidate', 'candidate', 'call_candidate')
    if (msg.type === 'ice-candidate' || msg.type === 'candidate' || msg.type === 'call_candidate') {
      const rawCand = (msg as any).candidate || (msg as any).payload?.candidate;
      if (rawCand) {
        const candInit: RTCIceCandidateInit = typeof rawCand === 'string' ? { candidate: rawCand } : rawCand;
        if (this.peer && this.remoteDescriptionSet && this.peer.remoteDescription) {
          this.peer.addIceCandidate(new RTCIceCandidate(candInit)).catch((e) => {
            console.warn('[CallsConnection] addIceCandidate failed:', e);
          });
        } else {
          this.pendingCandidates.push(candInit);
        }
      }
      return;
    }

    // 3. Signaling error from Green-API
    if (msg.type === 'error') {
      console.warn('[CallsConnection] Received error from Green-API signaling:', (msg as any).message);
      if (this.bridgeDeferred) {
        this.bridgeDeferred.reject(new Error((msg as any).message || 'WebRTC bridge error'));
        this.bridgeDeferred = null;
      }
      this.dispatchEvent(new CustomEvent('error', { detail: { message: (msg as any).message } }));
      return;
    }

    // 4. Handle incoming call notification
    if (msg.type === 'incoming-call' || msg.type === 'incomingCall') {
      const stateObj: any = (typeof (msg as any).state === 'object' && (msg as any).state !== null ? (msg as any).state : null)
        || (typeof msg.payload === 'object' && msg.payload !== null ? msg.payload : null)
        || {};
      const wid = (msg as any).wid || stateObj.wid || stateObj.chatId;

      const info: CallInfo = {
        id: msg.callId || stateObj.id || stateObj.callId,
        wid: wid,
        name: (msg as any).name || stateObj.name,
        phone: wid ? String(wid).replace(/@c\.us$/, '') : (stateObj.phone || undefined),
        direction: 'inbound',
      };
      this.dispatchEvent(new CustomEvent('incoming-call', { detail: info }));
      return;
    }

    // 5. In case Green-API sends an SDP offer (incoming WebRTC session)
    const sdpOffer = msg.sdp || (msg as any).offer?.sdp || (msg as any).payload?.sdp || (typeof (msg as any).offer === 'string' ? (msg as any).offer : undefined);
    if ((msg.type === 'offer' || msg.type === 'call_offer') && sdpOffer && this.peer) {
      this.peer.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp: sdpOffer }))
        .then(() => this.peer?.createAnswer())
        .then(async (answer) => {
          if (answer) {
            await this.peer?.setLocalDescription(answer);
            this.socket.send({ type: 'answer', answer, sdp: answer.sdp });
          }
        })
        .catch(console.error);
      return;
    }

    // 6. Handle call state updates
    if (msg.type === 'state' || msg.type === 'callState') {
      let stateStr: string = 'idle';
      if (typeof (msg as any).state === 'string') {
        stateStr = (msg as any).state;
      } else if ((msg as any).state && typeof (msg as any).state === 'object' && 'state' in (msg as any).state) {
        stateStr = String((msg as any).state.state || 'idle');
      } else if (typeof msg.payload === 'string') {
        stateStr = msg.payload;
      } else if (msg.payload && typeof msg.payload === 'object' && 'state' in msg.payload) {
        stateStr = String(msg.payload.state || 'idle');
      }

      const state = stateStr as CallState;
      const stateObj: any = (typeof (msg as any).state === 'object' && (msg as any).state !== null ? (msg as any).state : null)
        || (typeof msg.payload === 'object' && msg.payload !== null ? msg.payload : null)
        || {};

      const wid = (msg as any).wid || stateObj.wid || stateObj.chatId;
      const info: CallInfo = {
        id: msg.callId || stateObj.id || stateObj.callId,
        wid: wid,
        name: stateObj.name,
        phone: wid ? String(wid).replace(/@c\.us$/, '') : (stateObj.phone || undefined),
      };

      const prevState = this.currentState;
      this.currentState = state;

      this.dispatchEvent(new CustomEvent('state', { detail: { state, info, reason: stateObj.reason } }));

      // Only stop audio bridge if transitioning from an active call ('out-call', 'inc-call', 'on-call') to 'idle'
      const wasActive = prevState && ['out-call', 'inc-call', 'on-call'].includes(prevState);
      if (state === 'idle' && wasActive) {
        this.stopAudioBridge();
      }
    }
  }

  private initPeerConnection(customIceServers?: RTCIceServer[]): RTCPeerConnection {
    if (this.peer) return this.peer;

    const iceServers = customIceServers && customIceServers.length > 0
      ? customIceServers
      : [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ];

    const pc = new RTCPeerConnection({ iceServers });

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        const payload = e.candidate.toJSON ? e.candidate.toJSON() : e.candidate;
        // Green-API standard 2.0 format: { type: 'ice-candidate', candidate: ... }
        this.socket.send({ type: 'ice-candidate', candidate: payload });
      }
    };

    pc.ontrack = (e) => {
      if (e.streams && e.streams[0]) {
        this.remoteStream = e.streams[0];
        this.dispatchEvent(new CustomEvent('remote-stream-ready', { detail: this.remoteStream }));
      } else if (e.track) {
        this.remoteStream = new MediaStream([e.track]);
        this.dispatchEvent(new CustomEvent('remote-stream-ready', { detail: this.remoteStream }));
      }
    };

    this.peer = pc;
    return pc;
  }

  /**
   * Starts the WebRTC audio bridge:
   * 1. Acquires microphone audio
   * 2. Sets up peer connection with TURN/STUN relays
   * 3. Creates WebRTC SDP offer and dispatches it over WebSocket to Green-API
   * 4. Waits for SDP answer from Green-API before resolving
   */
  startAudioBridge(iceServers?: RTCIceServer[]): Promise<void> {
    if (this.peer && this.remoteDescriptionSet) {
      return Promise.resolve();
    }
    if (this.bridgeDeferred) {
      return this.bridgeDeferred.promise;
    }

    let resolveFn!: () => void;
    let rejectFn!: (err: any) => void;
    const promise = new Promise<void>((resolve, reject) => {
      resolveFn = resolve;
      rejectFn = reject;
    });

    this.bridgeDeferred = { resolve: resolveFn, reject: rejectFn, promise };

    // Safety timeout: if answer doesn't arrive within 8s, don't stall the call UI
    const timer = setTimeout(() => {
      if (this.bridgeDeferred) {
        this.bridgeDeferred.resolve();
        this.bridgeDeferred = null;
      }
    }, 8000);

    this.initAudioBridge(iceServers)
      .catch((err) => {
        clearTimeout(timer);
        if (this.bridgeDeferred) {
          this.bridgeDeferred.reject(err);
          this.bridgeDeferred = null;
        }
      });

    return promise;
  }

  private async initAudioBridge(iceServers?: RTCIceServer[]) {
    // Acquire microphone
    if (!this.localStream) {
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    }

    const pc = this.initPeerConnection(iceServers);

    // Add local audio tracks to peer connection
    for (const track of this.localStream.getAudioTracks()) {
      const sender = pc.getSenders().find((s) => s.track?.id === track.id);
      if (!sender) {
        pc.addTrack(track, this.localStream);
      }
    }

    // Generate local WebRTC SDP offer and send to Green-API via callsRtc WebSocket
    const offer = await pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: false,
    });
    await pc.setLocalDescription(offer);

    const offerPayload = { type: offer.type, sdp: offer.sdp };
    // Send both 'offer' (Green-API official 2.0 format) and 'sdp' for backwards compatibility
    this.socket.send({
      type: 'offer',
      offer: offerPayload,
      sdp: offer.sdp,
    });
  }

  stopAudioBridge() {
    this.pendingCandidates = [];
    this.remoteDescriptionSet = false;
    if (this.bridgeDeferred) {
      this.bridgeDeferred.reject(new Error('Audio bridge stopped'));
      this.bridgeDeferred = null;
    }
    try {
      this.socket.send({ type: 'stop' });
    } catch (_) {}

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        try {
          track.stop();
        } catch (_) {}
      }
      this.localStream = null;
    }
    if (this.peer) {
      try {
        this.peer.close();
      } catch (_) {}
      this.peer = null;
    }
    this.remoteStream = null;
  }

  toggleMute(muted: boolean) {
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
  }

  close() {
    this.stopAudioBridge();
    this.socket.close();
  }
}
