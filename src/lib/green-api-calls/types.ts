export type CallState = 'idle' | 'inc-call' | 'out-call' | 'on-call';

export interface CallInfo {
  id?: string;
  wid?: string;
  name?: string;
  phone?: string;
  direction?: 'inbound' | 'outbound';
}

export interface GreenApiVoipConfig {
  idInstance: string;
  apiTokenInstance: string;
  apiUrl?: string;
  clinicId?: string;
}

export interface SignalingMessage {
  type: string;
  payload?: any;
  callId?: string;
  sdp?: string;
  candidate?: RTCIceCandidateInit;
}

