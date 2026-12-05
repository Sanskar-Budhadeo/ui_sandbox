export class ReconnectingSocket extends EventTarget {
  private url: string;
  private ws: WebSocket | null = null;
  private shouldReconnect = true;
  private reconnectAttempts = 0;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  constructor(url: string) {
    super();
    this.url = url;
    this.connect();
  }

  private connect() {
    try {
      this.ws = new WebSocket(this.url);

      this.ws.onopen = (e) => {
        this.reconnectAttempts = 0;
        this.dispatchEvent(new CustomEvent('open', { detail: e }));
        this.startHeartbeat();
      };

      this.ws.onmessage = (e) => {
        try {
          const data = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
          this.dispatchEvent(new CustomEvent('message', { detail: data }));
        } catch (_) {
          this.dispatchEvent(new CustomEvent('message', { detail: e.data }));
        }
      };

      this.ws.onerror = (e) => {
        this.dispatchEvent(new CustomEvent('error', { detail: e }));
      };

      this.ws.onclose = (e) => {
        this.stopHeartbeat();
        this.dispatchEvent(new CustomEvent('close', { detail: e }));
        if (this.shouldReconnect) {
          const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), 15000);
          this.reconnectAttempts++;
          setTimeout(() => this.connect(), delay);
        }
      };
    } catch (err) {
      console.warn('Socket connect error:', err);
    }
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingInterval = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        try {
          this.ws.send(JSON.stringify({ type: 'ping' }));
        } catch (_) {}
      }
    }, 25000);
  }

  private stopHeartbeat() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  send(data: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      const payload = typeof data === 'string' ? data : JSON.stringify(data);
      this.ws.send(payload);
    }
  }

  close() {
    this.shouldReconnect = false;
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.close();
      } catch (_) {}
      this.ws = null;
    }
  }
}

