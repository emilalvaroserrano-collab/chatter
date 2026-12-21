/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Web Audio synthesizer that produces atmospheric, characterful backing tones
 * for the featured winter songs ("Do You Want to Build a Snowman?" and "Let It Go").
 * Uses a Web Worker scheduler so backing tones remain steady even in background tabs.
 */

export type SongToneId = 'none' | 'snowman' | 'let-it-go';

type NoteEvent = {
  freq: number;
  duration: number;
  gain?: number;
  type?: OscillatorType;
};

// Musical note frequencies (Hz)
const N: Record<string, number> = {
  C3: 130.81, Db3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Gb3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Db4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Gb4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Db5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Gb5: 739.99, G5: 783.99, Ab5: 830.61, A5: 880.0, Bb5: 932.33, B5: 987.77,
  C6: 1046.5, Db6: 1108.73, D6: 1174.66, Eb6: 1244.51, F6: 1396.91, G6: 1567.98, Ab6: 1661.22,
};

class SongToneEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private worker: Worker | null = null;
  private fallbackTimer: number | null = null;
  private activeTone: SongToneId = 'none';
  private step = 0;
  private volume = 0.34;
  private nextStepTime = 0;

  constructor() {
    this.initWorker();
  }

  private initWorker() {
    try {
      if (typeof window !== 'undefined' && window.Worker && window.Blob) {
        const code = `
          let timer = null;
          self.onmessage = function(e) {
            if (e.data === 'start') {
              if (!timer) {
                timer = setInterval(() => self.postMessage('tick'), 60);
              }
            } else if (e.data === 'stop') {
              if (timer) {
                clearInterval(timer);
                timer = null;
              }
            }
          };
        `;
        const blob = new Blob([code], { type: 'application/javascript' });
        this.worker = new Worker(URL.createObjectURL(blob));
        this.worker.onmessage = () => this.schedulerTick();
      }
    } catch {
      this.worker = null;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.04));
    }
    return buffer;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.masterGain && this.activeTone !== 'none') {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(this.volume, this.ctx.currentTime + 0.12);
    }
  }

  public getActiveTone(): SongToneId {
    return this.activeTone;
  }

  public start(tone: SongToneId) {
    if (tone === 'none') {
      this.stop();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.activeTone = tone;
    this.step = 0;
    this.nextStepTime = ctx.currentTime + 0.08;

    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(this.volume, ctx.currentTime + 0.35);

    this.stopTimers();
    if (this.worker) {
      this.worker.postMessage('start');
    } else {
      this.fallbackTimer = window.setInterval(() => this.schedulerTick(), 60);
    }
    this.schedulerTick();
  }

  public stop(fadeSeconds = 0.45) {
    this.activeTone = 'none';
    this.stopTimers();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0, now + fadeSeconds);
    }
  }

  private stopTimers() {
    if (this.worker) {
      this.worker.postMessage('stop');
    }
    if (this.fallbackTimer !== null) {
      clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
  }

  private schedulerTick() {
    if (this.activeTone === 'none' || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const lookahead = 0.35;
    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      if (this.activeTone === 'snowman') {
        const stepDur = 0.27; // ~111 BPM 3/4 playful music-box waltz
        this.playSnowmanStep(this.step, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.step = (this.step + 1) % 48;
      } else if (this.activeTone === 'let-it-go') {
        const stepDur = 0.22; // ~136 BPM eighth-note winter piano arpeggio
        this.playLetItGoStep(this.step, this.nextStepTime, stepDur);
        this.nextStepTime += stepDur;
        this.step = (this.step + 1) % 64;
      } else {
        break;
      }
    }
  }

  /**
   * "Snowman" tone: Playful, bright winter music-box / celesta waltz in Eb major
   * with soft wooden door-knock accents on the intro beat.
   */
  private playSnowmanStep(step: number, time: number, dur: number) {
    // 48 steps = 8 measures of 6 eighth-notes (3/4 waltz)
    const bar = Math.floor(step / 6);
    const beatInBar = step % 6;

    // Gentle chord progression in Eb major: Eb -> Cm -> Ab -> Bb -> Eb -> Bb -> Fm -> Bb
    const chords: number[][] = [
      [N.Eb3, N.G3, N.Bb3, N.Eb4],
      [N.C3, N.Eb3, N.G3, N.C4],
      [N.Ab3, N.C4, N.Eb4, N.Ab4],
      [N.Bb3, N.D4, N.F4, N.Bb4],
      [N.Eb3, N.G3, N.Bb3, N.Eb4],
      [N.Bb3, N.D4, N.F4, N.G4],
      [N.F3, N.Ab3, N.C4, N.Eb4],
      [N.Bb3, N.D4, N.F4, N.Ab4],
    ];
    const chord = chords[bar % chords.length];

    // Soft playful wooden knocks on very start of phrase (bar 0, beats 0, 2, 4)
    if (bar === 0 && (beatInBar === 0 || beatInBar === 2 || beatInBar === 4)) {
      this.playWoodKnock(time);
    }

    // Warm waltz bass on beat 0
    if (beatInBar === 0) {
      this.playTone({ freq: chord[0], duration: dur * 2.8, gain: 0.22, type: 'triangle' }, time);
      this.playWarmPad(chord.slice(1, 3), time, dur * 5.6, 0.055);
    }

    // Delicate music-box pizzicato chords on beats 2 & 4 (classic "oom-pah-pah")
    if (beatInBar === 2 || beatInBar === 4) {
      this.playMusicBoxNote(chord[1] * 2, time, dur * 1.4, 0.09);
      this.playMusicBoxNote(chord[2] * 2, time, dur * 1.4, 0.075);
    }

    // Playful sparkling celesta upper motif (original gentle winter melody feel)
    const motifMap: Record<number, number> = {
      1: N.G5, 3: N.Bb5, 5: N.Eb6,
      7: N.C6, 9: N.G5, 11: N.Eb5,
      13: N.Ab5, 15: N.C6, 17: N.Eb6,
      18: N.D6, 20: N.Bb5, 22: N.F5,
      25: N.G5, 27: N.Bb5, 29: N.G5,
      31: N.F5, 33: N.D5, 35: N.Bb5,
      37: N.C6, 39: N.Ab5, 41: N.F5,
      42: N.Bb5, 44: N.G5, 46: N.Eb5,
    };
    const freq = motifMap[step];
    if (freq) {
      this.playMusicBoxNote(freq, time, dur * 2.4, 0.14);
    }
  }

  /**
   * "Let It Go" tone: Crystalline F-minor → Ab-major → Eb → Bb power-ballad
   * with shimmering icy piano arpeggios, frost sparkles, and sweeping string pads.
   */
  private playLetItGoStep(step: number, time: number, dur: number) {
    // 64 steps = 8 measures of 8 eighth-notes (4/4 soaring ballad)
    const bar = Math.floor(step / 8);
    const beat = step % 8;

    // Dramatic winter ballad progression:
    // Bars 0-3 (verse feel): Fm -> Db -> Eb -> Bbm
    // Bars 4-7 (soaring chorus feel): Ab -> Eb -> Fm -> Db
    const progression: number[][] = [
      [N.F3, N.C4, N.Ab4, N.F4],
      [N.Db3, N.Ab3, N.F4, N.Db4],
      [N.Eb3, N.Bb3, N.G4, N.Eb4],
      [N.Bb3, N.F4, N.Db4, N.F4],
      [N.Ab3, N.Eb4, N.C5, N.Ab4],
      [N.Eb3, N.Bb3, N.G4, N.Eb5],
      [N.F3, N.C4, N.Ab4, N.C5],
      [N.Db3, N.Ab3, N.F4, N.Db5],
    ];
    const chord = progression[bar % progression.length];
    const isChorus = bar >= 4;

    // Deep resonant piano bass + sweeping atmospheric pad at bar start
    if (beat === 0) {
      this.playTone(
        { freq: chord[0] / (isChorus ? 1 : 1), duration: dur * 7.5, gain: isChorus ? 0.25 : 0.18, type: 'triangle' },
        time
      );
      this.playWarmPad(
        isChorus ? [chord[1], chord[2], chord[3]] : [chord[1], chord[2]],
        time,
        dur * 7.8,
        isChorus ? 0.11 : 0.065
      );
    }

    // Rolling icy piano arpeggio pattern
    const arpOrder = [1, 2, 3, 2, 1, 2, 3, 2];
    const noteFreq = chord[arpOrder[beat]];
    this.playIcyPianoNote(noteFreq, time, dur * (isChorus ? 2.6 : 2.1), isChorus ? 0.15 : 0.11);

    // Shimmering high ice-crystal sparkles during the soaring chorus
    if (isChorus && (beat === 0 || beat === 3 || beat === 6)) {
      const sparkle = chord[2] * 2;
      this.playCrystalBell(sparkle, time, dur * 3.8, 0.065);
    }
    if (!isChorus && beat === 4) {
      this.playCrystalBell(chord[2] * 2, time, dur * 3.0, 0.04);
    }

    // Gentle triumphant rhythmic pulse on chorus beats 0 & 4
    if (isChorus && (beat === 0 || beat === 4)) {
      this.playTone({ freq: chord[0], duration: dur * 3.0, gain: 0.13, type: 'sine' }, time);
    }
  }

  private playTone(note: NoteEvent, time: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = note.type || 'sine';
    osc.frequency.setValueAtTime(note.freq, time);
    const peak = note.gain ?? 0.15;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peak, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + note.duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + note.duration + 0.04);
  }

  private playMusicBoxNote(freq: number, time: number, duration: number, peakGain: number) {
    if (!this.ctx || !this.masterGain) return;
    // Fundamental sine + gentle metallic harmonic overtone
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.18, time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc1.connect(g);
    osc2.connect(g2);
    g2.connect(g);
    g.connect(this.masterGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.05);
    osc2.stop(time + duration + 0.05);
  }

  private playIcyPianoNote(freq: number, time: number, duration: number, peakGain: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2.002, time); // slight crystalline detune

    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.28, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, time);
    filter.frequency.exponentialRampToValueAtTime(750, time + duration);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    overtone.connect(og);
    og.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);

    osc.start(time);
    overtone.start(time);
    osc.stop(time + duration + 0.05);
    overtone.stop(time + duration + 0.05);
  }

  private playCrystalBell(freq: number, time: number, duration: number, peakGain: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  private playWarmPad(freqs: number[], time: number, duration: number, peakGain: number) {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, time);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(peakGain, time + 0.45);
    g.gain.linearRampToValueAtTime(peakGain * 0.85, time + duration * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    filter.connect(g);
    g.connect(this.masterGain);

    freqs.forEach(f => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      const subGain = this.ctx!.createGain();
      subGain.gain.setValueAtTime(1 / freqs.length, time);
      osc.connect(subGain);
      subGain.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.06);
    });
  }

  private playWoodKnock(time: number) {
    if (!this.ctx || !this.masterGain) return;
    // Soft hollow wooden door knock for the Snowman intro
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(95, time + 0.06);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.28, time + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.09);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, time);
      bp.Q.setValueAtTime(3.2, time);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.11, time);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      noise.start(time);
      noise.stop(time + 0.07);
    }
  }
}

export const songToneEngine = new SongToneEngine();
