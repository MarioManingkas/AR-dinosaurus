/**
 * ============================================================================
 * AUDIO SYSTEM & SYNTHESIZER (audio-synth.js)
 * ============================================================================
 * Modul pemutar suara presisi tinggi:
 * 1. Preload & decode audio (.mp3/.wav) di background saat dinosaurus terdeteksi.
 * 2. Pemutaran sinkron via Web Audio API (AudioBufferSourceNode + AnalyserNode)
 *    agar animasi GLB & gerakan tulang rahang/kepala dimulai pada frame yang sama.
 * 3. Ekstraksi energi/amplitudo audio real-time untuk animasi tulang prosedural.
 * 4. Generator efek suara langkah kaki (footstep thud) & impact bertarung.
 * 5. Fallback otomatis ke Synthesizer Web Audio API jika file gagal dimuat.
 * ============================================================================
 */

class DinoAudioSystem {
  constructor() {
    this.audioCtx = null;
    this.analyser = null;
    this.freqData = null;

    // Cache preload: url -> { arrayBuffer, audioBuffer, promise }
    this.cache = new Map();

    // State pemutaran aktif
    this.currentBufferSource = null;
    this.currentAudioElement = null;
    this.mediaSourceMap = new WeakMap();
    this.synthTimeoutId = null;
    this.isPlaying = false;
    this.playbackStartTime = 0;
    this.playbackDuration = 0;
    this.playbackMode = null; // 'buffer' | 'element' | 'synth'
    this.smoothEnergy = 0;
    this.smoothLow = 0;
    this.smoothMid = 0;
  }

  /**
   * Inisialisasi & unlock AudioContext (aman dipanggil dari user gesture)
   */
  getAudioContext() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    if (this.audioCtx && !this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.65;
      this.analyser.connect(this.audioCtx.destination);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    return this.audioCtx;
  }

  /**
   * Preload audio di background saat marker/dinosaurus terdeteksi
   * @param {string} url
   */
  preload(url) {
    if (!url) return Promise.resolve(null);
    const existing = this.cache.get(url);
    if (existing) {
      if (existing.audioBuffer) return Promise.resolve(existing.audioBuffer);
      if (existing.promise) return existing.promise;
    }

    const entry = { arrayBuffer: null, audioBuffer: null, promise: null };
    entry.promise = fetch(url)
      .then(res => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then(buf => {
        entry.arrayBuffer = buf;
        // Jika AudioContext sudah ada & aktif, langsung decode agar siap instan
        if (this.audioCtx && this.audioCtx.state === 'running') {
          return this.decodeCachedEntry(entry);
        }
        return null;
      })
      .catch(err => {
        console.warn(`[Audio] Preload gagal untuk '${url}':`, err);
        return null;
      });

    this.cache.set(url, entry);
    return entry.promise;
  }

  async decodeCachedEntry(entry) {
    if (!entry || !entry.arrayBuffer) return null;
    if (entry.audioBuffer) return entry.audioBuffer;
    const ctx = this.getAudioContext();
    if (!ctx) return null;
    try {
      // Salin buffer karena decodeAudioData me-detach ArrayBuffer sumber
      const copy = entry.arrayBuffer.slice(0);
      entry.audioBuffer = await ctx.decodeAudioData(copy);
      return entry.audioBuffer;
    } catch (err) {
      console.warn('[Audio] decodeAudioData gagal:', err);
      return null;
    }
  }

  /**
   * Putar suara dinosaurus dengan sinkronisasi presisi
   * @param {Object} soundConfig - { url: string, synthType: string }
   * @param {Function} onStart - Callback tepat saat audio mulai berbunyi ({ duration })
   * @param {Function} onEnd - Callback saat audio selesai
   */
  async playRoar(soundConfig, onStart, onEnd) {
    this.stop();
    this.isPlaying = true;
    const mySessionToken = Symbol('roarSession');
    this._activeSession = mySessionToken;

    const ctx = this.getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (e) {}
    }

    if (this._activeSession !== mySessionToken || !this.isPlaying) return;

    const finishSession = () => {
      if (this._activeSession !== mySessionToken) return;
      this.isPlaying = false;
      this.playbackMode = null;
      this.playbackDuration = 0;
      this.smoothEnergy = 0;
      this.smoothLow = 0;
      this.smoothMid = 0;
      if (onEnd) onEnd();
    };

    // 1. Prioritas: AudioBufferSourceNode dari hasil preload (zero-latency start)
    if (soundConfig && soundConfig.url && ctx) {
      try {
        let entry = this.cache.get(soundConfig.url);
        if (!entry) {
          await this.preload(soundConfig.url);
          entry = this.cache.get(soundConfig.url);
        } else if (!entry.arrayBuffer && entry.promise) {
          await entry.promise;
        }

        if (this._activeSession !== mySessionToken || !this.isPlaying) return;

        if (entry && entry.arrayBuffer) {
          const audioBuffer = await this.decodeCachedEntry(entry);
          if (this._activeSession !== mySessionToken || !this.isPlaying) return;

          if (audioBuffer) {
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(this.analyser || ctx.destination);

            this.currentBufferSource = source;
            this.playbackMode = 'buffer';
            this.playbackDuration = audioBuffer.duration;
            this.playbackStartTime = ctx.currentTime;

            source.onended = () => {
              if (this.currentBufferSource === source) {
                this.currentBufferSource = null;
              }
              finishSession();
            };

            source.start(0);
            if (onStart) onStart({ duration: audioBuffer.duration, mode: 'buffer' });
            return;
          }
        }
      } catch (err) {
        console.warn(`[Audio] Buffer playback gagal untuk '${soundConfig.url}', coba HTMLAudioElement:`, err);
      }

      // 2. Fallback: HTMLAudioElement + MediaElementAudioSourceNode
      try {
        if (this._activeSession !== mySessionToken || !this.isPlaying) return;
        const audio = new Audio(soundConfig.url);
        audio.crossOrigin = 'anonymous';
        this.currentAudioElement = audio;
        this.playbackMode = 'element';

        if (ctx && this.analyser) {
          try {
            let mediaNode = this.mediaSourceMap.get(audio);
            if (!mediaNode) {
              mediaNode = ctx.createMediaElementSource(audio);
              this.mediaSourceMap.set(audio, mediaNode);
            }
            mediaNode.connect(this.analyser);
          } catch (e) {}
        }

        audio.onended = () => {
          if (this.currentAudioElement === audio) {
            this.currentAudioElement = null;
          }
          finishSession();
        };

        audio.onerror = () => {
          if (this.currentAudioElement === audio) {
            this.currentAudioElement = null;
          }
          if (this._activeSession !== mySessionToken) return;
          this.synthesizeRoar(soundConfig.synthType || 'trex', onStart, finishSession);
        };

        await audio.play();
        if (this._activeSession !== mySessionToken || !this.isPlaying) {
          audio.pause();
          return;
        }
        this.playbackDuration = isFinite(audio.duration) ? audio.duration : 0;
        this.playbackStartTime = ctx ? ctx.currentTime : performance.now() / 1000;
        if (onStart) onStart({ duration: this.playbackDuration, mode: 'element' });
        return;
      } catch (err) {
        console.warn('[Audio] HTMLAudioElement fallback gagal, pakai synthesizer:', err);
      }
    }

    // 3. Fallback terakhir: Web Audio API Synthesizer bawaan
    if (this._activeSession !== mySessionToken || !this.isPlaying) return;
    this.synthesizeRoar(soundConfig ? soundConfig.synthType : 'trex', onStart, finishSession);
  }

  /**
   * Ambil informasi waktu pemutaran saat ini untuk sinkronisasi fase animasi
   */
  getPlaybackInfo() {
    if (!this.isPlaying) {
      return { isPlaying: false, currentTime: 0, duration: 0, progress: 0 };
    }
    let currentTime = 0;
    let duration = this.playbackDuration || 0;

    if (this.playbackMode === 'element' && this.currentAudioElement) {
      currentTime = this.currentAudioElement.currentTime || 0;
      if (isFinite(this.currentAudioElement.duration) && this.currentAudioElement.duration > 0) {
        duration = this.currentAudioElement.duration;
      }
    } else if (this.audioCtx) {
      currentTime = Math.max(0, this.audioCtx.currentTime - this.playbackStartTime);
    }

    const progress = duration > 0 ? Math.min(1, currentTime / duration) : 0;
    return { isPlaying: true, currentTime, duration, progress };
  }

  /**
   * Ambil energi amplitudo audio real-time (0..1) untuk menggerakkan rahang, kepala, & getaran
   */
  getAudioEnergy() {
    if (!this.isPlaying || !this.analyser || !this.freqData) {
      this.smoothEnergy *= 0.8;
      this.smoothLow *= 0.8;
      this.smoothMid *= 0.8;
      return { overall: this.smoothEnergy, low: this.smoothLow, mid: this.smoothMid };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length;
    let sumLow = 0;
    let sumMid = 0;
    let sumAll = 0;

    const lowEnd = Math.max(1, Math.floor(len * 0.14));
    const midEnd = Math.max(lowEnd + 1, Math.floor(len * 0.5));

    for (let i = 0; i < len; i++) {
      const v = this.freqData[i] / 255;
      sumAll += v;
      if (i < lowEnd) sumLow += v;
      else if (i < midEnd) sumMid += v;
    }

    const rawLow = sumLow / lowEnd;
    const rawMid = sumMid / Math.max(1, midEnd - lowEnd);
    const rawAll = sumAll / len;

    // Sedikit boost agar responsif di ponsel dengan volume sedang
    const targetOverall = Math.min(1, rawAll * 1.85);
    const targetLow = Math.min(1, rawLow * 1.55);
    const targetMid = Math.min(1, rawMid * 1.8);

    this.smoothEnergy += (targetOverall - this.smoothEnergy) * 0.45;
    this.smoothLow += (targetLow - this.smoothLow) * 0.4;
    this.smoothMid += (targetMid - this.smoothMid) * 0.45;

    return {
      overall: this.smoothEnergy,
      low: this.smoothLow,
      mid: this.smoothMid
    };
  }

  /**
   * Hentikan suara roar yang sedang berjalan
   */
  stop() {
    this._activeSession = null;
    if (this.synthTimeoutId) {
      clearTimeout(this.synthTimeoutId);
      this.synthTimeoutId = null;
    }
    if (this.currentBufferSource) {
      try {
        this.currentBufferSource.onended = null;
        this.currentBufferSource.stop(0);
        this.currentBufferSource.disconnect();
      } catch (e) {}
      this.currentBufferSource = null;
    }
    if (this.currentAudioElement) {
      try {
        this.currentAudioElement.onended = null;
        this.currentAudioElement.onerror = null;
        this.currentAudioElement.pause();
        this.currentAudioElement.currentTime = 0;
      } catch (e) {}
      this.currentAudioElement = null;
    }
    this.isPlaying = false;
    this.playbackMode = null;
    this.playbackDuration = 0;
    this.smoothEnergy = 0;
    this.smoothLow = 0;
    this.smoothMid = 0;
  }

  /**
   * Efek suara langkah kaki / hentakan (Footstep thud) via Web Audio API
   * @param {number} weightScale - 0.5 (ringan/raptor) hingga 1.6 (raksasa/brachio)
   */
  playFootstep(weightScale = 1.0) {
    const ctx = this.getAudioContext();
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const dur = 0.16 + Math.min(0.14, weightScale * 0.06);
    const vol = Math.min(0.45, 0.16 * weightScale);

    // Sub-bass thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const startFreq = Math.max(55, 105 - weightScale * 22);
    const endFreq = Math.max(24, 38 - weightScale * 8);
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Sedikit noise tanah/kerikil
    const bufLen = Math.floor(ctx.sampleRate * 0.09);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * 0.35, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.1);
  }

  /**
   * Efek suara benturan (Impact) untuk mode Simulasi Bertarung
   */
  playImpact(intensity = 1.0) {
    const ctx = this.getAudioContext();
    if (!ctx || ctx.state !== 'running') return;
    this.playFootstep(1.35 * intensity);

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.2);

    gain.gain.setValueAtTime(0.28 * intensity, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /**
   * Procedural Audio Synthesizer via Web Audio API (Fallback)
   */
  synthesizeRoar(type = 'trex', onStart, onFinished) {
    const ctx = this.getAudioContext();
    if (!ctx) {
      if (onStart) onStart({ duration: 0, mode: 'synth' });
      if (onFinished) onFinished();
      return;
    }

    const duration = type === 'raptor' ? 1.8 : (type === 'brachio' ? 3.0 : 2.5);
    const now = ctx.currentTime;

    let baseFreq = 70;
    if (type === 'spino') baseFreq = 85;
    else if (type === 'raptor') baseFreq = 160;
    else if (type === 'brachio') baseFreq = 48;

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.8, now + 0.25);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(baseFreq * 8, now);
    filter.frequency.exponentialRampToValueAtTime(baseFreq * 2, now + duration * 0.8);
    filter.Q.setValueAtTime(4, now);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(baseFreq * 1.5, now);
    osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, now + duration);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(baseFreq * 0.8, now);
    osc2.frequency.linearRampToValueAtTime(baseFreq * 0.4, now + duration);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(18, now);
    lfoGain.gain.setValueAtTime(30, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
    const whiteNoise = ctx.createBufferSource();
    whiteNoise.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(baseFreq * 4, now);
    noiseFilter.Q.setValueAtTime(2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.3, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(masterGain);

    whiteNoise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(masterGain);

    masterGain.connect(this.analyser || ctx.destination);

    this.playbackMode = 'synth';
    this.playbackDuration = duration;
    this.playbackStartTime = now;

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);
    whiteNoise.start(now);

    osc1.stop(now + duration);
    osc2.stop(now + duration);
    lfo.stop(now + duration);
    whiteNoise.stop(now + duration);

    if (onStart) onStart({ duration, mode: 'synth' });

    this.synthTimeoutId = setTimeout(() => {
      this.synthTimeoutId = null;
      if (onFinished) onFinished();
    }, duration * 1000);
  }
}

window.DinoAudio = new DinoAudioSystem();
