const SECTIONS = ['intro', 'groove', 'breakdown', 'peak'];

function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export class GrooveEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.filter = null;
    this.crackleGain = null;
    this.crackleSource = null;
    this.ambienceGain = null;
    this.ambienceFilter = null;
    this.ambienceSource = null;
    this.headphonesOn = false;
    this.record = null;
    this.playing = false;
    this.pitch = 0;
    this.volume = 0.8;
    this.muted = false;
    this.section = 'groove';
    this.step = 0;
    this.nextNoteTime = 0;
    this.raf = 0;
    this.pattern = null;
  }

  async unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.filter = this.ctx.createBiquadFilter();
      this.crackleGain = this.ctx.createGain();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 3800;
      this.filter.Q.value = 0.7;
      this.musicGain.connect(this.filter);
      this.filter.connect(this.master);
      this.crackleGain.connect(this.master);
      this.ambienceFilter = this.ctx.createBiquadFilter();
      this.ambienceFilter.type = 'lowpass';
      this.ambienceFilter.frequency.value = 1800;
      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = 0.0001;
      this.ambienceFilter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVolume();
      this.buildCrackle();
      this.startAmbience();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
  }

  buildCrackle() {
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      const noise = (Math.random() * 2 - 1) * 0.035;
      const pop = Math.random() > 0.997 ? (Math.random() * 2 - 1) * 0.45 : 0;
      data[i] = noise + pop;
    }
    this.crackleBuffer = buffer;
  }

  startCrackle() {
    this.stopCrackle();
    if (!this.ctx) return;
    const source = this.ctx.createBufferSource();
    source.buffer = this.crackleBuffer;
    source.loop = true;
    source.connect(this.crackleGain);
    source.start();
    this.crackleSource = source;
    this.crackleGain.gain.setTargetAtTime(this.record?.condition === 'VG' ? 0.22 : 0.12, this.ctx.currentTime, 0.05);
  }

  stopCrackle() {
    if (this.crackleSource) {
      try { this.crackleSource.stop(); } catch { /* already stopped */ }
      this.crackleSource.disconnect();
      this.crackleSource = null;
    }
    if (this.crackleGain && this.ctx) {
      this.crackleGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    }
  }

  startAmbience() {
    if (!this.ctx || this.ambienceSource) return;
    const length = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i += 1) {
      brown = (brown + (Math.random() * 2 - 1) * 0.02) * 0.98;
      const street = Math.sin(i * 0.0007) * 0.01;
      data[i] = brown + street;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(this.ambienceFilter);
    source.start();
    this.ambienceSource = source;
    this.applyHeadphones();
  }

  setHeadphones(on) {
    this.headphonesOn = Boolean(on);
    this.applyHeadphones();
  }

  applyHeadphones() {
    if (!this.ctx || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    this.ambienceGain.gain.setTargetAtTime(this.headphonesOn ? 0.012 : 0.07, now, 0.18);
    this.ambienceFilter.frequency.setTargetAtTime(this.headphonesOn ? 520 : 1900, now, 0.2);
    if (this.musicGain) this.musicGain.gain.setTargetAtTime(this.playing ? (this.headphonesOn ? 0.95 : 0.9) : 0.0001, now, 0.08);
  }

  applyVolume() {
    if (!this.master || !this.ctx) return;
    const level = this.muted ? 0.0001 : this.volume;
    this.master.gain.setTargetAtTime(level, this.ctx.currentTime, 0.03);
  }

  setVolume(value) {
    this.volume = clamp(value, 0, 1);
    this.applyVolume();
  }

  setMuted(muted) {
    this.muted = muted;
    this.applyVolume();
  }

  setPitch(percent) {
    this.pitch = clamp(percent, -8, 8) / 100;
  }

  pitchRatio() {
    return 1 + this.pitch;
  }

  load(record) {
    this.stop(true);
    this.record = record;
    this.pattern = buildPattern(record);
    this.section = 'intro';
    this.step = 0;
  }

  sectionFromPosition(position) {
    const index = clamp(Math.floor(position * SECTIONS.length), 0, SECTIONS.length - 1);
    return SECTIONS[index];
  }

  seek(position) {
    this.section = this.sectionFromPosition(position);
    this.step = SECTIONS.indexOf(this.section) * 64;
    if (this.playing && this.ctx) this.nextNoteTime = this.ctx.currentTime + 0.04;
  }

  async start() {
    await this.unlock();
    if (!this.record) return;
    this.playing = true;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.musicGain.gain.setTargetAtTime(0.9, this.ctx.currentTime, 0.04);
    this.startCrackle();
    this.tick();
  }

  stop(immediate = false) {
    this.playing = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0.0001, now, immediate ? 0.01 : 0.06);
    }
    this.stopCrackle();
  }

  tick = () => {
    if (!this.playing || !this.ctx) return;
    const lookAhead = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      this.scheduleStep(this.step, this.nextNoteTime);
      const secondsPerStep = (60 / (this.record.bpm * this.pitchRatio())) / 4;
      this.nextNoteTime += secondsPerStep;
      this.step += 1;
      if (this.step > 0 && this.step % 64 === 0) {
        const sectionIndex = Math.floor(this.step / 64) % SECTIONS.length;
        this.section = SECTIONS[sectionIndex];
      }
    }
    this.raf = requestAnimationFrame(this.tick);
  };

  scheduleStep(step, time) {
    const local = step % 16;
    const bar = Math.floor(step / 16) % 4;
    const section = this.section;
    const pattern = this.pattern;
    const ratio = this.pitchRatio();
    const swing = local % 2 === 1 ? pattern.swing * (60 / (this.record.bpm * ratio)) : 0;
    const t = time + swing;

    const intro = section === 'intro';
    const breakdown = section === 'breakdown';
    const peak = section === 'peak';

    if (!breakdown && pattern.kick[local]) this.kick(t, ratio, peak ? 1 : 0.86);
    if (pattern.hat[local] && !(intro && local % 4 === 0)) this.hat(t, ratio, peak ? 0.09 : 0.06);
    if (!intro && pattern.clap[local]) this.clap(t, ratio);
    if (pattern.openHat[local] && !intro) this.hat(t, ratio, 0.05, true);

    const bassNote = pattern.bass[local];
    if (bassNote != null && !intro) this.bass(t, midiToFreq(bassNote) * ratio, breakdown ? 0.18 : 0.28);

    if (pattern.chordSteps.includes(local) && (intro || breakdown || local === 0)) {
      this.chord(t, pattern.chord.map((note) => midiToFreq(note) * ratio), breakdown || intro ? 0.16 : 0.1);
    }

    if (pattern.acid && (section === 'groove' || peak) && pattern.acid[local] != null) {
      this.acid(t, midiToFreq(pattern.acid[local]) * ratio, peak ? 0.16 : 0.12);
    }

    if (pattern.stab && pattern.stab[local] && !intro) {
      this.stab(t, pattern.chord.map((note) => midiToFreq(note + 12) * ratio));
    }

    if (peak && bar === 3 && local === 14) this.hat(t, ratio, 0.08, true);
  }

  envGain(time, peak, attack, release) {
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + release);
    gain.connect(this.musicGain);
    return gain;
  }

  kick(time, ratio, peak) {
    const osc = this.ctx.createOscillator();
    const gain = this.envGain(time, peak, 0.004, 0.28);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 * ratio, time);
    osc.frequency.exponentialRampToValueAtTime(42 * ratio, time + 0.12);
    osc.connect(gain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  hat(time, ratio, peak, open = false) {
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = (open ? 5000 : 7000) * ratio;
    const gain = this.envGain(time, peak, 0.002, open ? 0.16 : 0.05);
    source.connect(filter);
    filter.connect(gain);
    source.start(time);
    source.stop(time + 0.2);
  }

  clap(time, ratio) {
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 * ratio;
    const gain = this.envGain(time, 0.22, 0.002, 0.14);
    source.connect(filter);
    filter.connect(gain);
    source.start(time);
    source.stop(time + 0.2);
  }

  bass(time, freq, peak) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.envGain(time, peak, 0.01, 0.22);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420 * this.pitchRatio(), time);
    osc.connect(filter);
    filter.connect(gain);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  chord(time, freqs, peak) {
    freqs.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.envGain(time, peak / freqs.length, 0.04, 0.7);
      osc.type = index === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(gain);
      osc.start(time);
      osc.stop(time + 0.75);
    });
  }

  acid(time, freq, peak) {
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.envGain(time, peak, 0.005, 0.16);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.Q.value = 12;
    filter.frequency.setValueAtTime(280 * this.pitchRatio(), time);
    filter.frequency.exponentialRampToValueAtTime(1800 * this.pitchRatio(), time + 0.05);
    filter.frequency.exponentialRampToValueAtTime(240 * this.pitchRatio(), time + 0.15);
    osc.connect(filter);
    filter.connect(gain);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  stab(time, freqs) {
    freqs.forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.envGain(time, 0.05, 0.005, 0.18);
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      filter.type = 'lowpass';
      filter.frequency.value = 1400 * this.pitchRatio();
      osc.connect(filter);
      filter.connect(gain);
      osc.start(time);
      osc.stop(time + 0.2);
    });
  }
}

function buildPattern(record) {
  const style = record.groove.style;
  const root = record.groove.root;
  const swing = record.groove.swing;
  const kick = Array(16).fill(0);
  const hat = Array(16).fill(0);
  const openHat = Array(16).fill(0);
  const clap = Array(16).fill(0);
  const bass = Array(16).fill(null);
  const acid = Array(16).fill(null);
  const stab = Array(16).fill(0);

  if (style === 'house' || style === 'dub') {
    for (let i = 0; i < 16; i += 4) kick[i] = 1;
    for (let i = 2; i < 16; i += 4) hat[i] = 1;
    hat[7] = 1;
    hat[15] = 1;
    clap[4] = 1;
    clap[12] = 1;
    openHat[14] = 1;
    bass[0] = root;
    bass[3] = root;
    bass[6] = root + 7;
    bass[8] = root;
    bass[11] = root + 3;
    bass[14] = root + 7;
  }

  if (style === 'ukg') {
    kick[0] = 1;
    kick[6] = 1;
    kick[10] = 1;
    hat[2] = 1;
    hat[3] = 1;
    hat[6] = 1;
    hat[9] = 1;
    hat[11] = 1;
    hat[14] = 1;
    clap[4] = 1;
    clap[12] = 1;
    openHat[7] = 1;
    bass[0] = root;
    bass[3] = root + 12;
    bass[6] = root + 7;
    bass[9] = root;
    bass[11] = root + 3;
    bass[14] = root + 10;
  }

  if (style === 'breaks') {
    kick[0] = 1;
    kick[3] = 1;
    kick[8] = 1;
    kick[10] = 1;
    hat[2] = 1;
    hat[4] = 1;
    hat[6] = 1;
    hat[10] = 1;
    hat[12] = 1;
    hat[14] = 1;
    clap[4] = 1;
    clap[12] = 1;
    bass[0] = root;
    bass[4] = root + 7;
    bass[8] = root;
    bass[12] = root + 5;
  }

  if (style === 'techno' || style === 'acid') {
    for (let i = 0; i < 16; i += 4) kick[i] = 1;
    for (let i = 0; i < 16; i += 1) hat[i] = i % 2;
    clap[4] = 1;
    clap[12] = 1;
    bass[0] = root;
    bass[4] = root;
    bass[8] = root + 12;
    bass[12] = root + 7;
    stab[0] = 1;
    stab[8] = 1;
  }

  if (style === 'acid') {
    const line = [0, 0, 3, 0, 7, 5, 3, 0, 0, 12, 10, 7, 5, 3, 0, 7];
    line.forEach((offset, index) => {
      acid[index] = root + 12 + offset;
    });
  }

  if (style === 'electro') {
    kick[0] = 1;
    kick[3] = 1;
    kick[8] = 1;
    kick[11] = 1;
    hat[2] = 1;
    hat[6] = 1;
    hat[10] = 1;
    hat[14] = 1;
    clap[4] = 1;
    clap[12] = 1;
    bass[0] = root;
    bass[2] = root + 12;
    bass[6] = root;
    bass[8] = root + 7;
    bass[10] = root + 12;
    bass[14] = root + 3;
  }

  if (style === 'dub') {
    kick[0] = 1;
    kick[8] = 1;
    hat[4] = 1;
    hat[12] = 1;
    stab[2] = 1;
    stab[10] = 1;
  }

  const minor = style !== 'house';
  const chord = minor
    ? [root + 12, root + 15, root + 19, root + 22]
    : [root + 12, root + 16, root + 19, root + 23];

  return {
    kick,
    hat,
    openHat,
    clap,
    bass,
    acid: style === 'acid' ? acid : null,
    stab: style === 'dub' || style === 'techno' ? stab : null,
    chord,
    chordSteps: style === 'ukg' ? [0, 8] : [0],
    swing,
  };
}

export { SECTIONS };
