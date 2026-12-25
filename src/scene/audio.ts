/**
 * Procedural romantic Christmas music box & sound effects engine.
 * Zero external audio files — synthesized cleanly via Web Audio API.
 */

const NOTE_FREQ: Record<string, number> = {
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
  Bb5: 932.33,
  C6: 1046.5,
  D6: 1174.66,
  E6: 1318.51,
  F6: 1396.91,
};

interface MusicEvent {
  beat: number; // in eighth-note steps
  note: string;
  vel: number;
  kind: 'box' | 'harp' | 'pad';
  dur?: number;
}

// Gentle dreamy 3/4 Christmas lullaby waltz in F major (96 steps = 16 bars)
function buildScore(): { events: MusicEvent[]; loopSteps: number } {
  const events: MusicEvent[] = [];

  const chords: Array<{ bar: number; root: string; tones: string[] }> = [
    { bar: 0, root: 'F3', tones: ['F3', 'A3', 'C4', 'F4'] },
    { bar: 1, root: 'C3', tones: ['C3', 'G3', 'C4', 'E4'] },
    { bar: 2, root: 'D3', tones: ['D3', 'A3', 'D4', 'F4'] },
    { bar: 3, root: 'Bb3', tones: ['Bb3', 'D4', 'F4', 'A4'] },
    { bar: 4, root: 'G3', tones: ['G3', 'Bb3', 'D4', 'G4'] },
    { bar: 5, root: 'F3', tones: ['F3', 'A3', 'C4', 'F4'] },
    { bar: 6, root: 'C3', tones: ['C3', 'G3', 'Bb3', 'E4'] },
    { bar: 7, root: 'F3', tones: ['F3', 'A3', 'C4', 'F4'] },
    { bar: 8, root: 'D3', tones: ['D3', 'A3', 'C4', 'F4'] },
    { bar: 9, root: 'Bb3', tones: ['Bb3', 'F4', 'A4', 'D5'] },
    { bar: 10, root: 'G3', tones: ['G3', 'D4', 'F4', 'Bb4'] },
    { bar: 11, root: 'C3', tones: ['C3', 'G3', 'C4', 'E4'] },
    { bar: 12, root: 'F3', tones: ['F3', 'C4', 'E4', 'A4'] },
    { bar: 13, root: 'D3', tones: ['D3', 'A3', 'D4', 'F4'] },
    { bar: 14, root: 'G3', tones: ['G3', 'D4', 'G4', 'Bb4'] },
    { bar: 15, root: 'C3', tones: ['C3', 'G3', 'Bb3', 'E4'] },
  ];

  // Warm airy pads + gentle harp waltz accompaniment
  for (const ch of chords) {
    const start = ch.bar * 6;
    events.push({ beat: start, note: ch.root, vel: 0.24, kind: 'pad', dur: 3.1 });
    events.push({ beat: start, note: ch.tones[2], vel: 0.14, kind: 'pad', dur: 3.1 });

    // Soft harp arpeggio in 3/4 feel
    ch.tones.forEach((t, i) => {
      events.push({ beat: start + i * 1.0, note: t, vel: i === 0 ? 0.26 : 0.19, kind: 'harp', dur: 2.2 });
    });
    events.push({ beat: start + 4, note: ch.tones[2], vel: 0.15, kind: 'harp', dur: 1.8 });
  }

  // Tender music-box melody line (inspired by starry snow globes & winter waltzes)
  const melody: Array<[number, string, number]> = [
    // Phrase A
    [0, 'A5', 0.65], [2, 'G5', 0.55], [4, 'F5', 0.62],
    [6, 'G5', 0.6], [8, 'E5', 0.52], [10, 'C5', 0.5],
    [12, 'F5', 0.64], [14, 'A5', 0.58], [16, 'C6', 0.72],
    [18, 'Bb5', 0.66], [21, 'A5', 0.56], [22, 'G5', 0.52],
    [24, 'Bb5', 0.64], [26, 'A5', 0.55], [28, 'G5', 0.58],
    [30, 'A5', 0.66], [32, 'F5', 0.54], [34, 'C5', 0.48],
    [36, 'G5', 0.62], [38, 'F5', 0.52], [40, 'E5', 0.54],
    [42, 'F5', 0.72], [46, 'C5', 0.45],

    // Phrase B (lifted, glowing emotional arc)
    [48, 'C6', 0.72], [50, 'D6', 0.64], [52, 'A5', 0.6],
    [54, 'D6', 0.74], [56, 'C6', 0.62], [58, 'Bb5', 0.58],
    [60, 'Bb5', 0.66], [62, 'A5', 0.55], [64, 'G5', 0.6],
    [66, 'G5', 0.62], [68, 'C6', 0.66], [70, 'Bb5', 0.56],
    [72, 'A5', 0.72], [74, 'C6', 0.68], [76, 'F6', 0.78],
    [78, 'E6', 0.68], [80, 'D6', 0.62], [82, 'C6', 0.6],
    [84, 'Bb5', 0.64], [86, 'A5', 0.56], [88, 'G5', 0.62],
    [90, 'G5', 0.62], [93, 'A5', 0.52], [95, 'G5', 0.48],
  ];

  for (const [beat, note, vel] of melody) {
    events.push({ beat, note, vel, kind: 'box', dur: 2.6 });
  }

  return { events, loopSteps: 96 };
}

export class RomanticAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private isEnabled = false;
  private isPlayingMusic = false;
  private schedulerTimer: number | null = null;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private readonly stepDuration = 0.34; // calm dreamy waltz (~88 BPM feel)
  private readonly score = buildScore();

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.78;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.55;

      // Build lush soft winter-hall algorithmic reverb impulse
      this.reverbNode = this.createHallReverb(this.ctx, 3.2, 2.3);
      const wetGain = this.ctx.createGain();
      wetGain.gain.value = 0.44;
      const dryGain = this.ctx.createGain();
      dryGain.gain.value = 0.76;

      this.musicGain.connect(dryGain);
      dryGain.connect(this.masterGain);
      this.musicGain.connect(this.reverbNode);
      this.reverbNode.connect(wetGain);
      wetGain.connect(this.masterGain);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createHallReverb(ctx: AudioContext, duration: number, decay: number): ConvolverNode {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * duration);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  public enableAndStartMusic(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    this.isEnabled = true;
    if (this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.78, ctx.currentTime, 0.12);
    }
    if (!this.isPlayingMusic) {
      this.isPlayingMusic = true;
      this.nextNoteTime = ctx.currentTime + 0.08;
      this.schedulerTimer = window.setInterval(() => this.scheduleStep(), 90);
    }
    return true;
  }

  public setMuted(muted: boolean): void {
    this.isEnabled = !muted;
    if (!muted) {
      this.enableAndStartMusic();
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.16);
    }
  }

  public getEnabled(): boolean {
    return this.isEnabled;
  }

  private scheduleStep(): void {
    if (!this.ctx || !this.musicGain || !this.isPlayingMusic) return;
    const lookahead = 0.28;
    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const beat = this.stepIndex % this.score.loopSteps;
      for (const ev of this.score.events) {
        if (Math.abs(ev.beat - beat) < 0.01) {
          this.triggerMusicEvent(ev, this.nextNoteTime);
        }
      }
      this.stepIndex += 1;
      this.nextNoteTime += this.stepDuration;
    }
  }

  private triggerMusicEvent(ev: MusicEvent, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const freq = NOTE_FREQ[ev.note];
    if (!freq) return;

    if (ev.kind === 'box') {
      // Crystalline music-box tine: sine fundamental + subtle bright overtone shimmer
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.0, time);

      const g2 = this.ctx.createGain();
      g2.gain.setValueAtTime(0.16, time);
      g2.gain.exponentialRampToValueAtTime(0.001, time + 0.45);

      const dur = ev.dur ?? 2.4;
      const peak = ev.vel * 0.22;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(peak, time + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc1.connect(g);
      osc2.connect(g2);
      g2.connect(g);
      g.connect(this.musicGain);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur + 0.05);
      osc2.stop(time + dur + 0.05);
    } else if (ev.kind === 'harp') {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, time);
      filter.frequency.exponentialRampToValueAtTime(420, time + (ev.dur ?? 2.0));

      const dur = ev.dur ?? 2.0;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(ev.vel * 0.14, time + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + dur + 0.05);
    } else {
      // Soft atmospheric warm pad chord
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(580, time);

      const dur = ev.dur ?? 3.0;
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(ev.vel * 0.11, time + 0.75);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + dur + 0.1);
    }
  }

  public playBoxOpen(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.reverbNode || !this.isEnabled) return;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      osc.connect(g);
      g.connect(this.reverbNode!);
      osc.start(t);
      osc.stop(t + 1.85);
    });
  }

  public playSpiralSparkle(): void {
    const ctx = this.ctx;
    if (!ctx || !this.reverbNode || !this.isEnabled) return;
    const now = ctx.currentTime;
    const run = ['F4', 'A4', 'C5', 'F5', 'G5', 'A5', 'C6', 'D6', 'F6'];
    run.forEach((n, i) => {
      const f = NOTE_FREQ[n];
      if (!f) return;
      const t = now + i * 0.28;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);
      osc.connect(g);
      g.connect(this.reverbNode!);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  public playTreeIgnite(): void {
    const ctx = this.ctx;
    if (!ctx || !this.reverbNode || !this.isEnabled) return;
    const now = ctx.currentTime;
    const chord = [349.23, 523.25, 698.46, 880.0, 1046.5, 1396.91];
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx < 2 ? 0.08 : 0.1, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
      osc.connect(g);
      g.connect(this.reverbNode!);
      osc.start(t);
      osc.stop(t + 3.1);
    });
  }

  public playFireworkBurst(distanceScale = 1.0): void {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain || !this.reverbNode || !this.isEnabled) return;
    const now = ctx.currentTime;
    const vol = Math.max(0.08, Math.min(1, distanceScale));

    // Soft filtered air-puff burst (romantic, never harsh)
    const bufferSize = Math.floor(ctx.sampleRate * 0.42);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620 + Math.random() * 480, now);
    filter.Q.value = 1.1;

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, now);
    ng.gain.linearRampToValueAtTime(0.11 * vol, now + 0.015);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.reverbNode);
    noise.start(now);

    // Delicate crystalline star twinkle chime accompanying each burst
    const sparkleNotes = [1046.5, 1174.66, 1318.51, 1396.91, 1567.98];
    const base = sparkleNotes[Math.floor(Math.random() * sparkleNotes.length)];
    [base, base * 1.25].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.05;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.042 * vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(g);
      g.connect(this.reverbNode!);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  public dispose(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.isPlayingMusic = false;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
