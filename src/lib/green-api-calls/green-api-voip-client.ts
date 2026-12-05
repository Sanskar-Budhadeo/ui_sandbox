import { supabase } from '@/integrations/supabase/client';
import { CallsConnection } from './calls-connection';
import type { GreenApiVoipConfig } from './types';

async function extractInvokeError(error: any): Promise<string> {
  if (!error) return 'Unknown error';
  if (error && typeof error === 'object' && 'context' in error && error.context) {
    try {
      if (typeof error.context.json === 'function') {
        const body = await error.context.json();
        if (body?.message) return body.message;
        if (body?.error) return typeof body.error === 'string' ? body.error : JSON.stringify(body.error);
      }
    } catch {
      try {
        if (typeof error.context.text === 'function') {
          const text = await error.context.text();
          if (text) {
            try {
              const parsed = JSON.parse(text);
              return parsed.message || parsed.error || text;
            } catch {
              return text;
            }
          }
        }
      } catch {}
    }
  }
  return error.message || 'Operation failed';
}

export class GreenApiVoipClient {
  private idInstance: string;
  private apiTokenInstance: string;
  private apiUrl: string;
  private clinicId?: string;

  constructor(config: GreenApiVoipConfig) {
    this.idInstance = String(config.idInstance);
    this.apiTokenInstance = config.apiTokenInstance;
    this.apiUrl = (config.apiUrl || 'https://api.green-api.com').replace(/\/+$/, '');
    this.clinicId = config.clinicId;
  }

  /**
   * Fetches ICE servers for WebRTC audio bridge
   */
  async getIceServers(): Promise<RTCIceServer[]> {
    if (this.clinicId) {
      try {
        const { data } = await supabase.functions.invoke('clinic-whatsapp-calls-config', {
          body: {
            clinic_id: this.clinicId,
            action: 'geticeservers',
          },
        });
        const list = Array.isArray(data) ? data : (data?.iceServers && Array.isArray(data.iceServers) ? data.iceServers : null);
        if (list && list.length > 0) {
          return list;
        }
      } catch (_) {}
    }

    try {
      const res = await fetch(`${this.apiUrl}/waInstance${this.idInstance}/callsGetIceServers/${this.apiTokenInstance}`);
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data) ? data : (data?.iceServers && Array.isArray(data.iceServers) ? data.iceServers : null);
        if (list && list.length > 0) {
          return list;
        }
      }
    } catch (_) {}

    return [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ];
  }

  /**
   * Initializes the WebSocket connection for WebRTC signaling
   */
  connectCalls(): CallsConnection {
    const wsHost = this.apiUrl.replace(/^http/i, 'ws');
    const wssUrl = `${wsHost}/waInstance${this.idInstance}/callsRtc/${this.apiTokenInstance}`;
    return new CallsConnection(wssUrl);
  }

  /**
   * Dials a WhatsApp phone number or chatId
   */
  async dial(chatId: string): Promise<any> {
    const target = chatId.endsWith('@c.us') ? chatId : `${chatId.replace(/\D/g, '')}@c.us`;

    if (this.clinicId) {
      const { data, error } = await supabase.functions.invoke('clinic-whatsapp-calls-config', {
        body: {
          clinic_id: this.clinicId,
          action: 'dial',
          chatId: target,
        },
      });
      if (error) {
        const msg = await extractInvokeError(error);
        throw new Error(msg);
      }
      if (data?.error) {
        throw new Error(data.message || data.error);
      }
      return data;
    }

    const res = await fetch(`${this.apiUrl}/waInstance${this.idInstance}/callsDial/${this.apiTokenInstance}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatId: target }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to dial call (${res.status}): ${err}`);
    }
    return res.json().catch(() => ({ success: true }));
  }

  /**
   * Accepts an incoming WhatsApp call
   */
  async accept(): Promise<any> {
    if (this.clinicId) {
      const { data, error } = await supabase.functions.invoke('clinic-whatsapp-calls-config', {
        body: {
          clinic_id: this.clinicId,
          action: 'accept',
        },
      });
      if (error) {
        const msg = await extractInvokeError(error);
        throw new Error(msg);
      }
      if (data?.error) {
        throw new Error(data.message || data.error);
      }
      return data;
    }

    const res = await fetch(`${this.apiUrl}/waInstance${this.idInstance}/callsAccept/${this.apiTokenInstance}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to accept call (${res.status}): ${err}`);
    }
    return res.json().catch(() => ({ success: true }));
  }

  /**
   * Rejects an incoming WhatsApp call
   */
  async reject(): Promise<any> {
    if (this.clinicId) {
      const { data, error } = await supabase.functions.invoke('clinic-whatsapp-calls-config', {
        body: {
          clinic_id: this.clinicId,
          action: 'reject',
        },
      });
      if (error) {
        const msg = await extractInvokeError(error);
        throw new Error(msg);
      }
      if (data?.error) {
        throw new Error(data.message || data.error);
      }
      return data;
    }

    const res = await fetch(`${this.apiUrl}/waInstance${this.idInstance}/callsReject/${this.apiTokenInstance}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to reject call (${res.status}): ${err}`);
    }
    return res.json().catch(() => ({ success: true }));
  }

  /**
   * Terminates an active call
   */
  async hangUp(): Promise<any> {
    if (this.clinicId) {
      const { data, error } = await supabase.functions.invoke('clinic-whatsapp-calls-config', {
        body: {
          clinic_id: this.clinicId,
          action: 'hangup',
        },
      });
      if (error) {
        const msg = await extractInvokeError(error);
        throw new Error(msg);
      }
      if (data?.error) {
        throw new Error(data.message || data.error);
      }
      return data;
    }

    const res = await fetch(`${this.apiUrl}/waInstance${this.idInstance}/callsHangUp/${this.apiTokenInstance}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Failed to hang up call (${res.status}): ${err}`);
    }
    return res.json().catch(() => ({ success: true }));
  }
}

