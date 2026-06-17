/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

class AmbientAudioController {
  private ctx: AudioContext | null = null;
  private musicInterval: any = null;
  private isMusicEnabled = false;
  private isSfxEnabled = true;

  private musicGainNode: GainNode | null = null;
  private sfxGainNode: GainNode | null = null;
  private echoGainNode: GainNode | null = null;
  private echoDelayNode: DelayNode | null = null;

  // F# Major Pentatonic is incredibly serene and sounds heavenly in any random combination
  private readonly pentatonicFrequencies = [
    185.00, // F#3
    207.65, // G#3
    233.08, // A#3
    277.18, // C#4
    311.13, // D#4
    369.99, // F#4
    415.30, // G#4
    466.16, // A#4
    554.37, // C#5
    622.25, // D#5
    739.99, // F#5
    830.61, // G#5
    932.33, // A#5
  ];

  constructor() {
    // Audio will initialize upon first user tapping due to browser security restrictions.
  }

  public init() {
    if (this.ctx) return;
    try {
      const AudioCtxClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtxClass) return;
      this.ctx = new AudioCtxClass();

      // Master volume nodes
      this.musicGainNode = this.ctx.createGain();
      this.musicGainNode.gain.setValueAtTime(0.04, this.ctx.currentTime); // Low background volume
      this.musicGainNode.connect(this.ctx.destination);

      this.sfxGainNode = this.ctx.createGain();
      this.sfxGainNode.gain.setValueAtTime(0.3, this.ctx.currentTime); // standard SFX volume
      this.sfxGainNode.connect(this.ctx.destination);

      // Relaxing space echo/delay loop for sounds
      this.echoDelayNode = this.ctx.createDelay(1.5);
      this.echoDelayNode.delayTime.setValueAtTime(0.35, this.ctx.currentTime);

      this.echoGainNode = this.ctx.createGain();
      this.echoGainNode.gain.setValueAtTime(0.4, this.ctx.currentTime); // Echo feedback amount

      // Connect feedback delay: sfx -> delay -> multiplier feedback -> delay
      this.echoDelayNode.connect(this.echoGainNode);
      this.echoGainNode.connect(this.echoDelayNode);
      // Echo output to main destination
      this.echoDelayNode.connect(this.ctx.destination);

    } catch (e) {
      console.warn("Could not start Web Audio API:", e);
    }
  }

  private resumeCtx() {
    this.init();
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  public setMusicEnabled(enabled: boolean) {
    this.resumeCtx();
    this.isMusicEnabled = enabled;
    if (enabled) {
      this.startAmbientScheduler();
    } else {
      this.stopAmbientScheduler();
    }
  }

  public toggleMusic(): boolean {
    this.setMusicEnabled(!this.isMusicEnabled);
    return this.isMusicEnabled;
  }

  public toggleSfx(): boolean {
    this.isSfxEnabled = !this.isSfxEnabled;
    return this.isSfxEnabled;
  }

  public getMusicStatus(): boolean {
    return this.isMusicEnabled;
  }

  public getSfxStatus(): boolean {
    return this.isSfxEnabled;
  }

  private startAmbientScheduler() {
    this.stopAmbientScheduler();
    this.playAmbientDrone(); // Play immediately

    // Trigger a long, comforting, ambient note every 4.5 seconds
    this.musicInterval = setInterval(() => {
      this.playAmbientDrone();
    }, 4500);
  }

  private stopAmbientScheduler() {
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  private playAmbientDrone() {
    if (!this.isMusicEnabled || !this.ctx || !this.musicGainNode) return;

    try {
      const now = this.ctx.currentTime;
      
      // Select 1 primary base note and 1 high arpeggio note
      const baseFreq = this.pentatonicFrequencies[Math.floor(Math.random() * 5)]; // Lower octaves
      const airFreq = this.pentatonicFrequencies[5 + Math.floor(Math.random() * (this.pentatonicFrequencies.length - 5))];

      // Play soft base drone note
      this.synthNote(baseFreq, 1.5, 4.5, 0.5, "triangle", this.musicGainNode);

      // Occasionally add a sweet high twinkling note
      if (Math.random() > 0.3) {
        setTimeout(() => {
          if (!this.isMusicEnabled || !this.ctx || !this.musicGainNode) return;
          this.synthNote(airFreq, 1.0, 3.0, 0.3, "sine", this.musicGainNode);
        }, 800 + Math.random() * 1500);
      }
    } catch (e) {
      // Ignore audio errors during sleep/suspend
    }
  }

  private synthNote(
    frequency: number,
    attack: number,
    release: number,
    peakVolume: number,
    type: OscillatorType,
    outputNode: AudioNode
  ) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);

    // Apply soft bandpass filter to give notes a warm, submerged vibe
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1000, now);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(outputNode);

    // Envelope
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peakVolume, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + attack + release);

    osc.start(now);
    osc.stop(now + attack + release + 0.1);
  }

  /**
   * Sound of water pouring. Synthesized by making a sequence of short high frequency
   * bubblings/drips that descend/ascend in pitching.
   */
  public playPour() {
    this.resumeCtx();
    if (!this.isSfxEnabled || !this.ctx || !this.sfxGainNode) return;

    try {
      const now = this.ctx.currentTime;
      const pitchBase = 280 + Math.random() * 80;

      // Play 3 fast sequential drips for a natural running splash feel!
      for (let i = 0; i < 3; i++) {
        const timeOffset = i * 0.08;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        // Each drip pitches upward to mimic water filling a reservoir
        osc.frequency.setValueAtTime(pitchBase + (i * 90), now + timeOffset);
        osc.frequency.exponentialRampToValueAtTime((pitchBase + 200) + (i * 120), now + timeOffset + 0.08);

        gain.gain.setValueAtTime(0, now + timeOffset);
        gain.gain.linearRampToValueAtTime(0.15, now + timeOffset + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + timeOffset + 0.08);

        osc.connect(gain);
        gain.connect(this.sfxGainNode);
        
        // Feed slightly into space echo for depth
        if (this.echoDelayNode) {
          gain.connect(this.echoDelayNode);
        }

        osc.start(now + timeOffset);
        osc.stop(now + timeOffset + 0.1);
      }
    } catch {}
  }

  /**
   * Sound played when a tube is successfully sorted (all 4 spaces are identical).
   * Play a cute high frequency harmonic interval.
   */
  public playTubeComplete() {
    this.resumeCtx();
    if (!this.isSfxEnabled || !this.ctx || !this.sfxGainNode) return;

    try {
      const now = this.ctx.currentTime;
      // F#5 and A#5 and C#6 major triad chord to sound extremely heavenly
      const tones = [739.99, 932.33, 1108.73];

      tones.forEach((freq, idx) => {
        const delay = idx * 0.05;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + delay);

        gain.gain.setValueAtTime(0, now + delay);
        gain.gain.linearRampToValueAtTime(0.2, now + delay + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.55);

        osc.connect(gain);
        gain.connect(this.sfxGainNode);
        
        if (this.echoDelayNode) {
          gain.connect(this.echoDelayNode);
        }

        osc.start(now + delay);
        osc.stop(now + delay + 0.6);
      });
    } catch {}
  }

  /**
   * Sound played when the level is won! Play a majestic pentatonic scale run!
   */
  public playLevelSuccess() {
    this.resumeCtx();
    if (!this.isSfxEnabled || !this.ctx || !this.sfxGainNode) return;

    try {
      const now = this.ctx.currentTime;
      // Beautiful ascending arpeggio
      const notes = [466.16, 554.37, 622.25, 739.99, 932.33, 1108.73];

      notes.forEach((freq, idx) => {
        const toneTime = now + (idx * 0.1);
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, toneTime);

        gain.gain.setValueAtTime(0, toneTime);
        gain.gain.linearRampToValueAtTime(0.25, toneTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, toneTime + 0.82);

        osc.connect(gain);
        gain.connect(this.sfxGainNode);

        if (this.echoDelayNode) {
          gain.connect(this.echoDelayNode);
        }

        osc.start(toneTime);
        osc.stop(toneTime + 0.9);
      });
    } catch {}
  }
}

export const gameAudio = new AmbientAudioController();
