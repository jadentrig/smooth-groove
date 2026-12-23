import {
  unlockAudio,
  playClick,
  LookaheadScheduler,
  scheduleVisual,
} from "./audio.js";
import {
  clampBpm,
  beatSeconds,
  beatsForSignature,
  subdivisionCount,
} from "./timing.js";

const state = {
  bpm: 120,
  signature: "4/4",
  subdivision: "quarters",
  voice: "woodblock",
  accents: [true, false, false, false],
  playing: false,
  ramp: false,
  rampStart: 80,
  rampStep: 5,
  rampBars: 4,
  rampGoal: 140,
  gap: false,
  gapPlay: 2,
  gapMute: 2,
  bar: 0,
  beat: 0,
  sub: 0,
};

let scheduler = null;
let visualTimers = [];
const taps = [];

const $ = (id) => document.getElementById(id);

function beats() {
  return beatsForSignature(state.signature);
}

function ensureAccents() {
  const n = beats();
  const next = [];
  for (let i = 0; i < n; i++) next.push(state.accents[i] ?? i === 0);
  state.accents = next;
}

function renderBeats() {
  ensureAccents();
  const host = $("beat-lights");
  host.innerHTML = "";
  for (let i = 0; i < beats(); i++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `beat${state.accents[i] ? " accent" : ""}`;
    btn.textContent = String(i + 1);
    btn.setAttribute("aria-pressed", state.accents[i] ? "true" : "false");
    btn.title = state.accents[i] ? "Accent on" : "Accent off";
    btn.addEventListener("click", () => {
      state.accents[i] = !state.accents[i];
      renderBeats();
    });
    host.appendChild(btn);
  }
}

function setBpm(value) {
  state.bpm = clampBpm(value);
  $("bpm-value").textContent = String(state.bpm);
  $("bpm-slider").value = String(state.bpm);
  $("bpm-input").value = String(state.bpm);
}

function clearVisuals() {
  visualTimers.forEach(clearTimeout);
  visualTimers = [];
  document.querySelectorAll(".beat").forEach((el) => el.classList.remove("on", "gap"));
}

function gapMuted() {
  if (!state.gap) return false;
  const cycle = Math.max(1, state.gapPlay) + Math.max(0, state.gapMute);
  const pos = state.bar % cycle;
  return pos >= state.gapPlay;
}

function onTick(step, time) {
  const ctx = scheduler.ctx;
  const subs = subdivisionCount(state.subdivision);
  const beatIndex = Math.floor(step / subs) % beats();
  const subIndex = step % subs;
  const isBeat = subIndex === 0;
  if (isBeat && beatIndex === 0 && step > 0) {
    state.bar += 1;
    if (state.ramp && state.bar % Math.max(1, state.rampBars) === 0 && state.bpm < state.rampGoal) {
      state.bpm = clampBpm(Math.min(state.rampGoal, state.bpm + state.rampStep));
      queueMicrotask(() => setBpm(state.bpm));
    }
  }
  state.beat = beatIndex;
  state.sub = subIndex;
  const muted = gapMuted();
  if (!muted) {
    const accent = isBeat && state.accents[beatIndex];
    playClick(ctx, time, state.voice, accent || (!isBeat && false));
    if (!isBeat) {
      // subdivision clicks are quieter via non-accent voice
    }
  }
  const timer = scheduleVisual(ctx, time, () => {
    document.querySelectorAll(".beat").forEach((el, i) => {
      el.classList.toggle("on", i === beatIndex && isBeat);
      el.classList.toggle("gap", muted);
    });
    $("status-line").textContent = muted
      ? `Gap click · bar ${state.bar + 1} silent`
      : `Bar ${state.bar + 1} · beat ${beatIndex + 1}`;
  });
  visualTimers.push(timer);
  return beatSeconds(state.bpm, state.signature) / subs;
}

async function toggle() {
  const ctx = await unlockAudio();
  if (state.playing) {
    scheduler?.stop();
    state.playing = false;
    $("play-btn").textContent = "Start";
    $("status-line").textContent = "Stopped";
    clearVisuals();
    return;
  }
  if (state.ramp) setBpm(state.rampStart);
  state.bar = 0;
  state.playing = true;
  $("play-btn").textContent = "Stop";
  scheduler = new LookaheadScheduler(ctx, onTick);
  scheduler.start();
}

function tap() {
  const now = performance.now();
  if (taps.length && now - taps[taps.length - 1] > 2000) taps.length = 0;
  taps.push(now);
  if (taps.length > 5) taps.shift();
  if (taps.length >= 2) {
    const intervals = [];
    for (let i = 1; i < taps.length; i++) intervals.push(taps[i] - taps[i - 1]);
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    setBpm(60000 / avg);
  }
}

function bind() {
  $("play-btn").addEventListener("click", toggle);
  $("tap-btn").addEventListener("click", tap);
  $("bpm-slider").addEventListener("input", (e) => setBpm(e.target.value));
  $("bpm-input").addEventListener("change", (e) => setBpm(e.target.value));
  $("bpm-down").addEventListener("click", () => setBpm(state.bpm - 1));
  $("bpm-up").addEventListener("click", () => setBpm(state.bpm + 1));
  $("signature").addEventListener("change", (e) => {
    state.signature = e.target.value;
    renderBeats();
  });
  $("subdivision").addEventListener("change", (e) => {
    state.subdivision = e.target.value;
  });
  $("voice").addEventListener("change", (e) => {
    state.voice = e.target.value;
  });
  $("ramp-toggle").addEventListener("click", () => {
    state.ramp = !state.ramp;
    $("ramp-toggle").setAttribute("aria-pressed", String(state.ramp));
  });
  $("gap-toggle").addEventListener("click", () => {
    state.gap = !state.gap;
    $("gap-toggle").setAttribute("aria-pressed", String(state.gap));
  });
  ["ramp-start", "ramp-step", "ramp-bars", "ramp-goal"].forEach((id) => {
    $(id).addEventListener("change", () => {
      state.rampStart = clampBpm($("ramp-start").value);
      state.rampStep = Math.max(1, Number($("ramp-step").value) || 5);
      state.rampBars = Math.max(1, Number($("ramp-bars").value) || 4);
      state.rampGoal = clampBpm($("ramp-goal").value);
    });
  });
  ["gap-play", "gap-mute"].forEach((id) => {
    $(id).addEventListener("change", () => {
      state.gapPlay = Math.max(1, Number($("gap-play").value) || 2);
      state.gapMute = Math.max(0, Number($("gap-mute").value) || 0);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.code === "Space" && e.target === document.body) {
      e.preventDefault();
      toggle();
    }
  });
  const requested = Number(new URLSearchParams(window.location.search).get("bpm"));
  setBpm(Number.isFinite(requested) && requested > 0 ? requested : 120);
  renderBeats();
}

bind();
