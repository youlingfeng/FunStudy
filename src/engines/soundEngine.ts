class SoundEngine {
  private ctx: AudioContext | null = null;
  private cachedLocalVoice: SpeechSynthesisVoice | null = null;
  private voiceInitBound = false;
  private audioCache = new Map<string, HTMLAudioElement>();
  private activeAudio: HTMLAudioElement | null = null;
  private speakSeq = 0;
  private fallbackTimer: number | null = null;
  public muted = false;

  constructor() {
    this.initVoiceCache();
  }

  private initVoiceCache() {
    if (this.voiceInitBound || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.voiceInitBound = true;
    this.pickLocalOfflineVoice();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        this.pickLocalOfflineVoice();
      });
    } catch {
      // Ignore on older browsers
    }
  }

  /**
   * Pick ONLY an offline local OS voice (localService === true).
   * Never pick Edge's "Microsoft ... Online (Natural)" cloud voices, which stall 1-3s per word in China.
   * On Chinese Windows where no local en-US voice is installed, local zh-CN SAPI5 still speaks English offline in ~30ms.
   */
  private pickLocalOfflineVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return null;

      const isOffline = (v: SpeechSynthesisVoice) =>
        v.localService === true && !/online|natural/i.test(v.name);
      const localEnUs = voices.filter((v) => isOffline(v) && /^en[-_]US$/i.test(v.lang));
      const localEnAny = voices.filter((v) => isOffline(v) && /^en([-_]|$)/i.test(v.lang));
      const localAny = voices.filter((v) => isOffline(v));

      const chosen =
        localEnUs.find((v) => /zira|samantha|mark|alex|david/i.test(v.name)) ||
        localEnUs[0] ||
        localEnAny[0] ||
        localAny[0] ||
        null;

      this.cachedLocalVoice = chosen;
      return chosen;
    } catch {
      return null;
    }
  }

  private getAudioUrl(word: string): string {
    // Domestic CDN real US pronunciation (type=2 = American English)
    return `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word)}&type=2`;
  }

  private getOrCreateAudio(word: string): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const key = word.trim().toLowerCase();
    if (!key) return null;
    let audio = this.audioCache.get(key);
    if (!audio) {
      if (this.audioCache.size >= 240) {
        const oldestKey = this.audioCache.keys().next().value;
        if (oldestKey) this.audioCache.delete(oldestKey);
      }
      audio = new Audio(this.getAudioUrl(word.trim()));
      audio.preload = 'auto';
      this.audioCache.set(key, audio);
    }
    return audio;
  }

  /** Preload audio silently into memory (e.g. on card hover or next battle word) for 0ms click playback */
  public prefetchWord(word: string) {
    if (this.muted || !word?.trim()) return;
    const audio = this.getOrCreateAudio(word);
    if (audio && audio.readyState === 0) {
      try {
        audio.load();
      } catch {
        // Ignore preload errors
      }
    }
  }

  private speakOfflineFallback(word: string) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
      const utter = new SpeechSynthesisUtterance(word);
      const voice = this.cachedLocalVoice ?? this.pickLocalOfflineVoice();
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang || 'en-US';
      } else {
        utter.lang = 'en-US';
      }
      utter.rate = 0.96;
      utter.pitch = 1.0;
      synth.speak(utter);
    } catch {
      // Ignore speech synthesis errors on unsupported browsers
    }
  }

  public stopSpeaking() {
    this.speakSeq += 1;
    if (this.fallbackTimer !== null) {
      window.clearTimeout(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.activeAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending) {
        synth.cancel();
      }
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public speakWord(word: string) {
    const clean = word?.trim();
    if (this.muted || !clean || typeof window === 'undefined') return;

    this.stopSpeaking();
    const mySeq = this.speakSeq;

    const audio = this.getOrCreateAudio(clean);
    if (!audio) {
      this.speakOfflineFallback(clean);
      return;
    }

    let settled = false;
    const clearTimer = () => {
      if (this.fallbackTimer !== null) {
        window.clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
    };
    const triggerFallback = () => {
      if (settled || mySeq !== this.speakSeq) return;
      settled = true;
      clearTimer();
      try {
        audio.pause();
      } catch {
        // Ignore
      }
      this.speakOfflineFallback(clean);
    };

    this.activeAudio = audio;
    audio.currentTime = 0;

    // Fast path: if audio is already buffered (prefetched or previously played), play immediately (<10ms)
    const onPlaying = () => {
      if (mySeq !== this.speakSeq) return;
      settled = true;
      clearTimer();
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('error', triggerFallback);
    };
    audio.addEventListener('playing', onPlaying, { once: true });
    audio.addEventListener('error', triggerFallback, { once: true });

    // If domestic audio hasn't started playing within 650ms (e.g. offline/blocked), immediately fall back to local offline speech
    this.fallbackTimer = window.setTimeout(triggerFallback, 650);

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        triggerFallback();
      });
    }
  }

  public playClick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playCorrect(isCrit = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Pentatonic Chinese chime (宫商角徵羽)
    const notes = isCrit ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isCrit ? 'triangle' : 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playWrong() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(115, now + 0.24);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playSlash(isCrit = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // White noise swoosh for sword blade
    const bufferSize = ctx.sampleRate * 0.18;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isCrit ? 2200 : 1500, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.16);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isCrit ? 0.28 : 0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    // Metallic sword ring
    const ring = ctx.createOscillator();
    const ringGain = ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(isCrit ? 1680 : 1240, now + 0.03);
    ring.frequency.exponentialRampToValueAtTime(720, now + 0.24);
    ringGain.gain.setValueAtTime(isCrit ? 0.14 : 0.08, now + 0.03);
    ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    ring.connect(ringGain);
    ringGain.connect(ctx.destination);
    ring.start(now + 0.03);
    ring.stop(now + 0.26);
  }

  public playUltimate() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep resonant gong + ascending celestial sweep
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(52, now + 0.65);
    bassGain.gain.setValueAtTime(0.28, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.72);

    const chord = [440, 554.37, 659.25, 880, 1174.66];
    chord.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2400;
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.07, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  public playVictory() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.1;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.52);
    });
  }

  public playDefeat() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392, 349.23, 293.66, 220];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.15;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  public playThunder(intensity = 1) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = Math.min(1.6, 0.75 + intensity * 0.1);
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 1.45);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420 + intensity * 70, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.min(0.32, 0.14 + intensity * 0.025), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  public playBreakthrough() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Radiant celestial pentatonic ascension arpeggio
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      const t = now + idx * 0.085;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.75);
    });
  }
}

export const soundEngine = new SoundEngine();
