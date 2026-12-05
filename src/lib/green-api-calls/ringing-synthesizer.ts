/**
 * In-browser Web Audio API ringtone synthesizer.
 * Generates telephone ringback and incoming call tones in memory without external audio assets.
 */
export class RingingSynthesizer {
  private ctx: AudioContext | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private activeOscs: OscillatorNode[] = [];

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Outgoing ringback: 425Hz pulsed 1s on, 3s off */
  startRingback() {
    this.stop();
    const ctx = this.ensureContext();

    const playPulse = () => {
      if (!this.ctx || this.ctx.state === 'closed') return;
      try {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(425, this.ctx.currentTime);
        gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 1.2);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 1.2);
        this.activeOscs.push(osc);
      } catch (err) {
        console.warn('Ringback synthesis warning:', err);
      }
    };

    playPulse();
    this.interval = setInterval(playPulse, 4000);
  }

  /** Incoming call alert: Dual tone 440Hz + 480Hz US/UK style */
  startRingtone() {
    this.stop();
    const ctx = this.ensureContext();

    const playRing = () => {
      if (!this.ctx || this.ctx.state === 'closed') return;
      try {
        const now = this.ctx.currentTime;
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(440, now);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(480, now);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.8);
        osc2.stop(now + 1.8);

        this.activeOscs.push(osc1, osc2);
      } catch (err) {
        console.warn('Ringtone synthesis warning:', err);
      }
    };

    playRing();
    this.interval = setInterval(playRing, 3500);
  }

  stop() {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    for (const osc of this.activeOscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch (_) {}
    }
    this.activeOscs = [];

    if (this.ctx && this.ctx.state !== 'closed') {
      try {
        this.ctx.close().catch(() => {});
      } catch (_) {}
      this.ctx = null;
    }
  }
}

