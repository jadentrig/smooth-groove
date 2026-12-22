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

function envGain(ctx, time, peak, attack, decay) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + attack + decay);
  gain.connect(ctx.destination);
  return gain;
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

function playNoise(ctx, time, { peak, decay, type, freq, q = 0.7 }) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(freq, time);
  filter.Q.value = q;
  const gain = envGain(ctx, time, peak, 0.002, decay);
  src.connect(filter);
  filter.connect(gain);
  src.start(time);
  src.stop(time + decay + 0.05);
}

function playTone(ctx, time, { freq, endFreq, peak, decay, type = "sine" }) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), time + decay);
  const gain = envGain(ctx, time, peak, 0.003, decay);
  osc.connect(gain);
  osc.start(time);
  osc.stop(time + decay + 0.04);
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
  k: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 150 : 130, endFreq: 42, peak: accent ? 1 : 0.85, decay: 0.28 });
  },
  s: (ctx, time, accent) => {
    playNoise(ctx, time, { peak: accent ? 0.7 : 0.38, decay: accent ? 0.16 : 0.11, type: "bandpass", freq: 1800, q: 0.8 });
    playTone(ctx, time, { freq: accent ? 220 : 190, endFreq: 140, peak: accent ? 0.45 : 0.25, decay: 0.09, type: "triangle" });
  },
  h: (ctx, time, accent) => {
    playNoise(ctx, time, { peak: accent ? 0.38 : 0.22, decay: accent ? 0.08 : 0.04, type: "highpass", freq: 7500 });
  },
  c: (ctx, time, accent) => {
    playNoise(ctx, time, { peak: accent ? 0.55 : 0.4, decay: 1.1, type: "highpass", freq: 4500 });
    playTone(ctx, time, { freq: 520, peak: 0.08, decay: 0.4 });
  },
  t1: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 280 : 250, endFreq: 160, peak: accent ? 0.8 : 0.55, decay: 0.28, type: "sine" });
  },
  t2: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 210 : 185, endFreq: 120, peak: accent ? 0.8 : 0.55, decay: 0.32, type: "sine" });
  },
  f: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 140 : 120, endFreq: 70, peak: accent ? 0.9 : 0.6, decay: 0.4, type: "sine" });
  },
  clave: (ctx, time) => {
    playTone(ctx, time, { freq: 2450, endFreq: 1800, peak: 0.7, decay: 0.07, type: "sine" });
    playTone(ctx, time, { freq: 3200, peak: 0.25, decay: 0.04 });
  },
  b: (ctx, time, accent) => {
    playTone(ctx, time, { freq: accent ? 82 : 73, endFreq: 55, peak: 0.7, decay: 0.35, type: "sawtooth" });
  },
};

export function playDrum(ctx, time, voice, accent = false) {
  const fn = DRUM[voice] || DRUM.s;
  fn(ctx, time, accent);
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
