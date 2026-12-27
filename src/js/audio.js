/** Web Audio synthesis and a lookahead scheduler. Timing uses AudioContext, never setInterval. */

export function getAudioContext() {
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!getAudioContext.ctx) getAudioContext.ctx = new Ctor();
  return getAudioContext.ctx;
}

export async function unlockAudio() {
  const ctx = getAudioContext();
  if (ctx.state !== "running") await ctx.resume();
  return ctx;
}

function finite(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeTime(ctx, time) {
  const now = finite(ctx.currentTime, 0);
  const t = finite(time, now);
  return Math.max(now, t);
}

function envGain(ctx, time, peak, attack, decay, destination) {
  const gain = ctx.createGain();
  const start = safeTime(ctx, time);
  const level = Math.max(0.0002, finite(peak, 0.2));
  const attackSec = Math.max(0.001, finite(attack, 0.002));
  const decaySec = Math.max(0.02, finite(decay, 0.1));
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + attackSec);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + attackSec + decaySec);
  gain.connect(destination || ctx.destination);
  return gain;
}

function softClipCurve() {
  if (softClipCurve.curve) return softClipCurve.curve;
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / (n - 1) - 1;
    curve[i] = Math.tanh(x * 1.35);
  }
  softClipCurve.curve = curve;
  return curve;
}

/** Shared drum bus: light saturation and compression so stacked hits stay clean. */
function drumBus(ctx) {
  if (drumBus.input && drumBus.ctx === ctx) return drumBus.input;
  const input = ctx.createGain();
  input.gain.value = 0.92;
  const shaper = ctx.createWaveShaper();
  shaper.curve = softClipCurve();
  shaper.oversample = "2x";
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -12;
  comp.knee.value = 10;
  comp.ratio.value = 3.2;
  comp.attack.value = 0.003;
  comp.release.value = 0.14;
  const out = ctx.createGain();
  out.gain.value = 0.88;
  input.connect(shaper);
  shaper.connect(comp);
  comp.connect(out);
  out.connect(ctx.destination);
  drumBus.ctx = ctx;
  drumBus.input = input;
  return input;
}

/** Kit flavor stays subtle. Every kick still lands as a tight acoustic beater hit. */
export const KIT_PRESETS = {
  studio: { kickFund: 52, kickDrop: 0.032, kickDecay: 0.2, clickHz: 3200, clickSec: 0.008, snareBody: 200, snareDecay: 0.155, snareWire: 4200 },
  funk: { kickFund: 54, kickDrop: 0.028, kickDecay: 0.17, clickHz: 3600, clickSec: 0.007, snareBody: 210, snareDecay: 0.14, snareWire: 4800 },
  rock: { kickFund: 50, kickDrop: 0.034, kickDecay: 0.22, clickHz: 3000, clickSec: 0.009, snareBody: 195, snareDecay: 0.165, snareWire: 3900 },
  rnb: { kickFund: 49, kickDrop: 0.036, kickDecay: 0.23, clickHz: 2800, clickSec: 0.01, snareBody: 188, snareDecay: 0.17, snareWire: 3600 },
  trap: { kickFund: 48, kickDrop: 0.03, kickDecay: 0.24, clickHz: 3400, clickSec: 0.006, snareBody: 215, snareDecay: 0.135, snareWire: 5200 },
  shuffle: { kickFund: 51, kickDrop: 0.035, kickDecay: 0.21, clickHz: 2900, clickSec: 0.009, snareBody: 198, snareDecay: 0.16, snareWire: 4000 },
  latin: { kickFund: 55, kickDrop: 0.026, kickDecay: 0.165, clickHz: 3800, clickSec: 0.006, snareBody: 208, snareDecay: 0.145, snareWire: 4600 },
  jazz: { kickFund: 53, kickDrop: 0.03, kickDecay: 0.19, clickHz: 3100, clickSec: 0.008, snareBody: 205, snareDecay: 0.15, snareWire: 4400 },
  metal: { kickFund: 50, kickDrop: 0.027, kickDecay: 0.18, clickHz: 3700, clickSec: 0.006, snareBody: 218, snareDecay: 0.13, snareWire: 5400 },
};

function kitPreset(kit) {
  return KIT_PRESETS[kit] || KIT_PRESETS.studio;
}

function noiseBuffer(ctx) {
  if (noiseBuffer.buf && noiseBuffer.buf.sampleRate === ctx.sampleRate) return noiseBuffer.buf;
  const length = ctx.sampleRate * 1.2;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffer.buf = buffer;
  return buffer;
}

function playNoise(ctx, time, { peak, decay, type, freq, q = 0.7, attack = 0.002, destination }) {
  const start = safeTime(ctx, time);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(Math.max(40, finite(freq, 1000)), start);
  filter.Q.value = Math.max(0.1, finite(q, 0.7));
  const gain = envGain(ctx, start, peak, attack, decay, destination);
  src.connect(filter);
  filter.connect(gain);
  src.start(start);
  src.stop(start + finite(decay, 0.1) + 0.05);
}

function playTone(ctx, time, { freq, endFreq, peak, decay, type = "sine", attack = 0.003, destination, dropSec }) {
  const start = safeTime(ctx, time);
  const osc = ctx.createOscillator();
  osc.type = type;
  const startFreq = Math.max(20, finite(freq, 110));
  osc.frequency.setValueAtTime(startFreq, start);
  if (endFreq) {
    const drop = Math.max(0.008, finite(dropSec, decay));
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, finite(endFreq, startFreq)), start + drop);
  }
  const gain = envGain(ctx, start, peak, attack, decay, destination);
  osc.connect(gain);
  osc.start(start);
  osc.stop(start + finite(decay, 0.1) + 0.04);
}

function playKick(ctx, time, accent, kit, freqOverride) {
  const preset = kitPreset(kit);
  const dest = drumBus(ctx);
  const start = safeTime(ctx, time);
  const fund = freqOverride == null
    ? preset.kickFund
    : Math.min(120, Math.max(28, finite(freqOverride, preset.kickFund)));
  const drop = Math.min(0.04, Math.max(0.025, preset.kickDrop));
  const decay = Math.min(0.24, Math.max(0.16, preset.kickDecay));
  const clickHz = Math.min(4000, Math.max(2000, preset.clickHz));
  const clickSec = Math.min(0.012, Math.max(0.005, preset.clickSec));
  const peak = accent ? 0.95 : 0.78;

  // Beater click: short band-passed tick so the hit on the head is audible.
  playNoise(ctx, start, {
    peak: accent ? 0.42 : 0.32,
    decay: clickSec,
    attack: 0.001,
    type: "bandpass",
    freq: clickHz,
    q: 1.8,
    destination: dest,
  });
  playTone(ctx, start, {
    freq: clickHz * 0.72,
    peak: accent ? 0.16 : 0.11,
    decay: clickSec,
    attack: 0.001,
    type: "triangle",
    destination: dest,
  });

  // Fast drop into a steady low fundamental. The pitch does not keep sweeping.
  playTone(ctx, start, {
    freq: Math.min(190, fund * 3.15),
    endFreq: fund,
    dropSec: drop,
    peak,
    decay,
    attack: 0.002,
    type: "sine",
    destination: dest,
  });
  playTone(ctx, start, {
    freq: fund * 2,
    endFreq: fund * 1.5,
    dropSec: drop,
    peak: peak * 0.18,
    decay: decay * 0.45,
    attack: 0.002,
    type: "sine",
    destination: dest,
  });
}

function playSnare(ctx, time, accent, kit, freqOverride) {
  const preset = kitPreset(kit);
  const dest = drumBus(ctx);
  const start = safeTime(ctx, time);
  const body = freqOverride == null
    ? preset.snareBody
    : Math.min(520, Math.max(110, finite(freqOverride, preset.snareBody)));
  const decay = Math.min(0.18, Math.max(0.13, preset.snareDecay));
  const wire = Math.min(8000, Math.max(1500, preset.snareWire));

  // Shell pop: tight body so the hit has impact.
  playTone(ctx, start, {
    freq: body * 1.08,
    endFreq: body,
    dropSec: 0.028,
    peak: accent ? 0.62 : 0.42,
    decay: 0.09,
    attack: 0.0015,
    type: "triangle",
    destination: dest,
  });
  playTone(ctx, start, {
    freq: body * 1.6,
    endFreq: body * 1.15,
    dropSec: 0.02,
    peak: accent ? 0.18 : 0.12,
    decay: 0.05,
    attack: 0.001,
    type: "sine",
    destination: dest,
  });

  // Snare-wire crack: immediate snap, then a clean short decay.
  playNoise(ctx, start, {
    peak: accent ? 0.78 : 0.52,
    decay,
    attack: 0.001,
    type: "highpass",
    freq: 1500,
    q: 0.7,
    destination: dest,
  });
  playNoise(ctx, start, {
    peak: accent ? 0.55 : 0.36,
    decay: decay * 0.85,
    attack: 0.001,
    type: "bandpass",
    freq: wire,
    q: 0.9,
    destination: dest,
  });
  playNoise(ctx, start, {
    peak: accent ? 0.28 : 0.18,
    decay: 0.035,
    attack: 0.001,
    type: "bandpass",
    freq: 1800,
    q: 1.2,
    destination: dest,
  });
}

export function playClick(ctx, time, voice, accent) {
  const peak = accent ? 0.9 : 0.45;
  if (voice === "woodblock") {
    playTone(ctx, time, { freq: accent ? 920 : 740, endFreq: accent ? 640 : 520, peak, decay: 0.07, type: "triangle" });
    playTone(ctx, time, { freq: accent ? 1840 : 1480, peak: peak * 0.25, decay: 0.04 });
    return;
  }
  if (voice === "rimshot") {
    playNoise(ctx, time, { peak: peak * 0.7, decay: 0.05, type: "bandpass", freq: 1800, q: 1.4 });
    playTone(ctx, time, { freq: accent ? 420 : 340, endFreq: 180, peak, decay: 0.06, type: "square" });
    return;
  }
  if (voice === "hihat") {
    playNoise(ctx, time, { peak: peak * 0.55, decay: accent ? 0.09 : 0.045, type: "highpass", freq: 7000 });
    return;
  }
  playTone(ctx, time, { freq: accent ? 2100 : 1600, peak, decay: 0.035, type: "square" });
  playNoise(ctx, time, { peak: peak * 0.2, decay: 0.02, type: "highpass", freq: 4000 });
}

const DRUM = {
  k: (ctx, time, accent, kit, freq) => playKick(ctx, time, accent, kit, freq),
  s: (ctx, time, accent, kit, freq) => playSnare(ctx, time, accent, kit, freq),
  h: (ctx, time, accent) => {
    playNoise(ctx, time, { peak: accent ? 0.38 : 0.22, decay: accent ? 0.08 : 0.04, type: "highpass", freq: 7500, destination: drumBus(ctx) });
  },
  c: (ctx, time, accent) => {
    const dest = drumBus(ctx);
    playNoise(ctx, time, { peak: accent ? 0.55 : 0.4, decay: 1.1, type: "highpass", freq: 4500, destination: dest });
    playTone(ctx, time, { freq: 520, peak: 0.08, decay: 0.4, destination: dest });
  },
  t1: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 280 : 250, endFreq: 160, peak: accent ? 0.8 : 0.55, decay: 0.28, type: "sine", destination: drumBus(ctx) });
  },
  t2: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 210 : 185, endFreq: 120, peak: accent ? 0.8 : 0.55, decay: 0.32, type: "sine", destination: drumBus(ctx) });
  },
  f: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 140 : 120, endFreq: 70, peak: accent ? 0.9 : 0.6, decay: 0.4, type: "sine", destination: drumBus(ctx) });
  },
  clave: (ctx, time) => {
    const dest = drumBus(ctx);
    playTone(ctx, time, { freq: 2450, endFreq: 1800, peak: 0.7, decay: 0.07, type: "sine", destination: dest });
    playTone(ctx, time, { freq: 3200, peak: 0.25, decay: 0.04, destination: dest });
  },
  b: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 82 : 73, endFreq: 55, peak: 0.7, decay: 0.35, type: "sawtooth", destination: drumBus(ctx) });
  },
};

export function playDrum(ctx, time, voice, accent = false, kit = "studio", freq) {
  const fn = DRUM[voice] || DRUM.s;
  fn(ctx, time, accent, kit, freq);
}

export function playGrace(ctx, time, voice = "s") {
  playDrum(ctx, time, voice, false);
}

/** Sustained reference tone. Returns a stop function. */
export function startTone(ctx, freq, { type = "sawtooth", peak = 0.18 } = {}) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  osc.type = type;
  osc2.type = "sine";
  osc.frequency.value = freq;
  osc2.frequency.value = freq * 2;
  filter.type = "lowpass";
  filter.frequency.value = Math.min(2400, freq * 8);
  gain.gain.value = 0.0001;
  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  const now = ctx.currentTime;
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.03);
  osc.start(now);
  osc2.start(now);
  return () => {
    const t = ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.stop(t + 0.06);
    osc2.stop(t + 0.06);
  };
}

export class LookaheadScheduler {
  constructor(ctx, onTick) {
    this.ctx = ctx;
    this.onTick = onTick;
    this.lookahead = 0.12;
    this.intervalMs = 25;
    this.timer = null;
    this.running = false;
    this.nextTime = 0;
    this.step = 0;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    this.loop();
  }

  stop() {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  loop() {
    if (!this.running) return;
    while (this.nextTime < this.ctx.currentTime + this.lookahead) {
      const stepSeconds = this.onTick(this.step, this.nextTime);
      this.nextTime += Math.max(0.01, stepSeconds);
      this.step += 1;
    }
    this.timer = setTimeout(() => this.loop(), this.intervalMs);
  }
}

export function scheduleVisual(ctx, time, fn) {
  const delay = Math.max(0, (time - ctx.currentTime) * 1000);
  return setTimeout(fn, delay);
}
