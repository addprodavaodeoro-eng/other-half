import type { SynthTrackConfig } from '../types/photobooth';

export interface AudioTimeCallback {
  (currentTime: number, duration: number): void;
}

export class BoothAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private timerId: number | null = null;
  private stepIndex = 0;
  private htmlAudio: HTMLAudioElement | null = null;
  private isPlaying = false;
  private isMuted = false;
  private currentAudioUrl: string | undefined;
  private currentSynth: SynthTrackConfig | null = null;
  private timeListener: AudioTimeCallback | null = null;

  public setTimeListener(cb: AudioTimeCallback | null): void {
    this.timeListener = cb;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : 0.16;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 950;
      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public start(
    synth: SynthTrackConfig,
    audioUrl?: string,
    onFallback?: (msg: string) => void
  ): void {
    this.stop();
    this.currentSynth = synth;
    this.currentAudioUrl = audioUrl;
    this.isPlaying = true;

    if (audioUrl) {
      try {
        const audio = new Audio(audioUrl);
        audio.loop = true;
        audio.muted = this.isMuted;
        audio.volume = 0.72;
        this.htmlAudio = audio;

        const emitTime = () => {
          this.timeListener?.(
            audio.currentTime || 0,
            Number.isFinite(audio.duration) ? audio.duration : 0
          );
        };
        audio.addEventListener('timeupdate', emitTime);
        audio.addEventListener('loadedmetadata', emitTime);
        audio.addEventListener('error', () => {
          if (this.htmlAudio === audio && this.isPlaying) {
            this.htmlAudio = null;
            onFallback?.('Switched to built-in track');
            this.startSynthLoop(synth);
          }
        });

        void audio.play().catch(() => {
          if (this.htmlAudio === audio) {
            this.htmlAudio = null;
          }
          onFallback?.('Switched to built-in track');
          this.startSynthLoop(synth);
        });
        return;
      } catch {
        this.htmlAudio = null;
      }
    }

    this.startSynthLoop(synth);
  }

  private startSynthLoop(synth: SynthTrackConfig): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.filterNode) return;

    this.filterNode.frequency.setValueAtTime(synth.warmthHz, ctx.currentTime);
    const beatMs = (60 / synth.bpm) * 1000;
    const barMs = beatMs * 2;
    const loopDuration = (synth.progression.length * barMs) / 1000;

    const triggerChord = () => {
      if (!this.isPlaying || !this.ctx || !this.filterNode) return;
      const chordIdx = this.stepIndex % synth.progression.length;
      const chord = synth.progression[chordIdx];
      this.stepIndex += 1;
      this.timeListener?.((chordIdx * barMs) / 1000, loopDuration);

      const now = this.ctx.currentTime;
      const durationSec = barMs / 1000;

      chord.forEach((freq, idx) => {
        if (!this.ctx || !this.filterNode) return;
        const osc = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        osc.type = synth.waveform;
        osc.frequency.setValueAtTime(freq, now + idx * 0.045);

        noteGain.gain.setValueAtTime(0.0001, now + idx * 0.045);
        noteGain.gain.linearRampToValueAtTime(
          0.16 / chord.length,
          now + idx * 0.045 + 0.08
        );
        noteGain.gain.exponentialRampToValueAtTime(
          0.0001,
          now + durationSec * 0.96
        );

        osc.connect(noteGain);
        noteGain.connect(this.filterNode);
        osc.start(now + idx * 0.045);
        osc.stop(now + durationSec);
      });
    };

    triggerChord();
    this.timerId = window.setInterval(triggerChord, barMs);
  }

  public seek(seconds: number): void {
    if (this.htmlAudio && Number.isFinite(seconds)) {
      this.htmlAudio.currentTime = Math.max(0, seconds);
      this.timeListener?.(
        this.htmlAudio.currentTime,
        Number.isFinite(this.htmlAudio.duration) ? this.htmlAudio.duration : 0
      );
    }
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.src = '';
      this.htmlAudio = null;
    }
    this.timeListener?.(0, 0);
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.htmlAudio) {
      this.htmlAudio.muted = muted;
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        muted ? 0 : 0.16,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public updateTrackIfPlaying(synth: SynthTrackConfig, audioUrl?: string): void {
    const changed =
      this.currentAudioUrl !== audioUrl || this.currentSynth !== synth;
    if (this.isPlaying && changed) {
      this.start(synth, audioUrl);
    }
  }

  private noiseBuffer: AudioBuffer | null = null;

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public playShutterClick(): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const noiseBuf = this.getNoiseBuffer(ctx);

    // Stage 1 (0ms): First shutter curtain release (crisp high-passed burst + spring transient)
    const n1 = ctx.createBufferSource();
    n1.buffer = noiseBuf;
    const hp1 = ctx.createBiquadFilter();
    hp1.type = 'highpass';
    hp1.frequency.setValueAtTime(1650, now);
    const ng1 = ctx.createGain();
    ng1.gain.setValueAtTime(0.42, now);
    ng1.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    n1.connect(hp1);
    hp1.connect(ng1);
    ng1.connect(ctx.destination);
    n1.start(now);
    n1.stop(now + 0.026);

    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(940, now);
    osc1.frequency.exponentialRampToValueAtTime(190, now + 0.022);
    g1.gain.setValueAtTime(0.24, now);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    osc1.connect(g1);
    g1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.025);

    // Stage 2 (+22ms): Mechanical mirror/body slap (damped low-mid thump)
    const t2 = now + 0.022;
    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(185, t2);
    bodyOsc.frequency.exponentialRampToValueAtTime(58, t2 + 0.036);
    bodyGain.gain.setValueAtTime(0.26, t2);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, t2 + 0.04);
    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(t2);
    bodyOsc.stop(t2 + 0.042);

    // Stage 3 (+62ms): Second shutter curtain close ("chik" mechanical snap)
    const t3 = now + 0.062;
    const n2 = ctx.createBufferSource();
    n2.buffer = noiseBuf;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.setValueAtTime(2650, t3);
    bp2.Q.setValueAtTime(1.6, t3);
    const ng2 = ctx.createGain();
    ng2.gain.setValueAtTime(0.36, t3);
    ng2.gain.exponentialRampToValueAtTime(0.001, t3 + 0.022);
    n2.connect(bp2);
    bp2.connect(ng2);
    ng2.connect(ctx.destination);
    n2.start(t3);
    n2.stop(t3 + 0.025);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1320, t3);
    osc2.frequency.exponentialRampToValueAtTime(340, t3 + 0.018);
    g2.gain.setValueAtTime(0.18, t3);
    g2.gain.exponentialRampToValueAtTime(0.001, t3 + 0.02);
    osc2.connect(g2);
    g2.connect(ctx.destination);
    osc2.start(t3);
    osc2.stop(t3 + 0.022);
  }

  public playCountdownTick(finalBeat = false): void {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(finalBeat ? 880 : 520, now);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
