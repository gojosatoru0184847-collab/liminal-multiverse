// ============================================================
// audio.js — Âm thanh môi trường TỰ TẠO bằng WebAudio
// (không file ngoài, không bản quyền). Mặc định TẮT.
// Ambient pad + whoosh chuyển portal + click nhẹ.
// ============================================================

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = false;
    this.ambientNodes = null;
    this.volume = 0.5;
  }

  ensureCtx() {
    if (this.ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume * 0.6;
    this.master.connect(this.ctx.destination);
    return true;
  }

  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, v));
    if (this.master) this.master.gain.setTargetAtTime(this.volume * 0.6, this.ctx.currentTime, 0.08);
  }

  /** Bật/tắt ambient. rootHz đổi theo world (mỗi thế giới một tông nền). */
  toggle(on, rootHz = 110) {
    if (!this.ensureCtx()) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (on) { this.startAmbient(rootHz); this.enabled = true; }
    else { this.stopAmbient(); this.enabled = false; }
    return this.enabled;
  }

  startAmbient(rootHz) {
    if (this.ambientNodes) { this.retune(rootHz); return; }
    const ctx = this.ctx;
    const gain = ctx.createGain(); gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.16, ctx.currentTime, 1.2);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 0.6;

    const oscs = [1, 1.5, 2.02].map((mult, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = rootHz * mult;
      o.detune.value = i * 6 - 6;
      const g = ctx.createGain(); g.gain.value = i === 0 ? 0.7 : 0.25;
      o.connect(g); g.connect(filter); o.start();
      return o;
    });

    // LFO thở cho filter — cảm giác không gian sống
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 160;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();

    // Noise mềm rất nhỏ như gió vũ trụ
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = noiseBuf; noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter(); noiseFilter.type = 'bandpass'; noiseFilter.frequency.value = 400; noiseFilter.Q.value = 0.4;
    const noiseGain = ctx.createGain(); noiseGain.gain.value = 0.035;
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(gain); noise.start();

    filter.connect(gain); gain.connect(this.master);
    this.ambientNodes = { gain, filter, oscs, lfo, noise };
  }

  retune(rootHz) {
    if (!this.ambientNodes) return;
    const now = this.ctx.currentTime;
    this.ambientNodes.oscs.forEach((o, i) => {
      const mult = [1, 1.5, 2.02][i];
      o.frequency.setTargetAtTime(rootHz * mult, now, 0.8);
    });
  }

  stopAmbient() {
    if (!this.ambientNodes) return;
    const { gain, oscs, lfo, noise } = this.ambientNodes;
    gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    const stopAt = this.ctx.currentTime + 1.2;
    oscs.forEach(o => o.stop(stopAt)); lfo.stop(stopAt); noise.stop(stopAt);
    this.ambientNodes = null;
  }

  /** Tiếng mở portal: sweep lên + shimmer. */
  whoosh() {
    if (!this.enabled || !this.ensureCtx()) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(180, now);
    o.frequency.exponentialRampToValueAtTime(1400, now + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 1.15);
  }

  /** Click UI nhẹ. */
  blip() {
    if (!this.enabled || !this.ensureCtx()) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 880;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    o.connect(g); g.connect(this.master); o.start(now); o.stop(now + 0.15);
  }
}
