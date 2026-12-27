import {
  unlockAudio,
  playClick,
  playDrum,
  LookaheadScheduler,
  scheduleVisual,
} from "./audio.js";
import { parseRudiment, stickingLabel } from "./parser.js";
import { clampBpm } from "./timing.js";

const root = document.getElementById("rudiment-app");
const data = JSON.parse(document.getElementById("rudiment-data").textContent);
const lesson = parseRudiment(data);

const state = {
  bpm: lesson.startBpm,
  playing: false,
  loop: true,
  click: true,
  ramp: true,
  bar: 0,
  sixteenth: 0,
  barsPlayed: 0,
};

let scheduler = null;
let timers = [];
const $ = (id) => document.getElementById(id);

function renderGrid() {
  const host = $("sticking-grid");
  host.innerHTML = "";
  lesson.bars.forEach((bar, barIndex) => {
    const block = document.createElement("div");
    block.className = "bar-block";
    const title = document.createElement("div");
    title.className = "muted";
    title.textContent = `Bar ${barIndex + 1}`;
    const steps = document.createElement("div");
    steps.className = "steps";
    steps.dataset.bar = String(barIndex);
    const cells = Array.from({ length: 16 }, () => null);
    bar.events.forEach((event) => {
      cells[event.start] = event;
    });
    for (let i = 0; i < 16; i++) {
      const cell = document.createElement("div");
      cell.className = "step";
      cell.dataset.bar = String(barIndex);
      cell.dataset.step = String(i);
      const event = cells[i];
      if (event && !event.rest) {
        cell.classList.add("hit");
        if (event.accent) cell.classList.add("accent");
        cell.innerHTML = `${stickingLabel(event)}<span class="voice">${event.playVoices.join("+") || ""}</span>`;
      } else if (event && event.stroke === "z") {
        cell.textContent = "·";
      }
      steps.appendChild(cell);
    }
    block.append(title, steps);
    host.appendChild(block);
  });
}

function setBpm(value) {
  state.bpm = clampBpm(value);
  $("rud-bpm").textContent = String(state.bpm);
  $("rud-slider").value = String(state.bpm);
}

function highlight(bar, step) {
  document.querySelectorAll(".step.now").forEach((el) => el.classList.remove("now"));
  const cell = document.querySelector(`.step[data-bar="${bar}"][data-step="${step}"]`);
  if (cell) cell.classList.add("now");
}

function eventsAt(bar, sixteenth) {
  return lesson.bars[bar].events.filter((event) => event.start === sixteenth);
}

function onTick(step, time) {
  const ctx = scheduler.ctx;
  const total = lesson.bars.length * 16;
  if (step > 0 && step % total === 0) {
    if (!state.loop) {
      queueMicrotask(() => stop());
      return 60 / state.bpm / 4;
    }
  }
  const pos = step % total;
  const bar = Math.floor(pos / 16);
  const sixteenth = pos % 16;
  if (sixteenth === 0 && step > 0) {
    state.barsPlayed += 1;
    if (state.ramp && state.barsPlayed % 4 === 0 && state.bpm < lesson.goalBpm) {
      state.bpm = clampBpm(Math.min(lesson.goalBpm, state.bpm + 5));
      queueMicrotask(() => setBpm(state.bpm));
    }
  }
  const sixteenthSec = 60 / state.bpm / 4;
  if (state.click && sixteenth % 4 === 0) {
    playClick(ctx, time, "woodblock", sixteenth === 0);
  }
  for (const event of eventsAt(bar, sixteenth)) {
    const voices = event.playVoices;
    if (event.grace.length) {
      event.grace.forEach((_, i) => {
        const offset = (event.grace.length - i) * 0.028;
        playDrum(ctx, Math.max(ctx.currentTime, time - offset), voices[0] || "s", false, lesson.latin ? "latin" : "studio");
      });
    }
    voices.forEach((voice) => playDrum(ctx, time, voice, event.accent, lesson.latin ? "latin" : "studio"));
  }
  // Bass tumbao under the latin clave lessons: & of 2 and beat 4.
  if (lesson.latin && (sixteenth === 6 || sixteenth === 12)) {
    playDrum(ctx, time, "b", sixteenth === 12);
  }
  timers.push(scheduleVisual(ctx, time, () => {
    highlight(bar, sixteenth);
    $("rud-status").textContent = `Bar ${bar + 1} · 16th ${sixteenth + 1} · ${state.bpm} BPM`;
  }));
  return sixteenthSec;
}

function stop() {
  scheduler?.stop();
  state.playing = false;
  $("rud-play").textContent = "Start";
  timers.forEach(clearTimeout);
  timers = [];
  document.querySelectorAll(".step.now").forEach((el) => el.classList.remove("now"));
  $("rud-status").textContent = "Ready";
}

async function toggle() {
  await unlockAudio();
  if (state.playing) {
    stop();
    return;
  }
  state.bpm = lesson.startBpm;
  setBpm(state.bpm);
  state.barsPlayed = 0;
  state.playing = true;
  $("rud-play").textContent = "Stop";
  const ctx = await unlockAudio();
  scheduler = new LookaheadScheduler(ctx, onTick);
  scheduler.start();
}

function bind() {
  $("rud-play").addEventListener("click", toggle);
  $("rud-slider").addEventListener("input", (e) => setBpm(e.target.value));
  $("rud-loop").addEventListener("click", () => {
    state.loop = !state.loop;
    $("rud-loop").setAttribute("aria-pressed", String(state.loop));
  });
  $("rud-click").addEventListener("click", () => {
    state.click = !state.click;
    $("rud-click").setAttribute("aria-pressed", String(state.click));
    $("rud-click").textContent = state.click ? "Click on" : "Click muted";
  });
  $("rud-ramp").addEventListener("click", () => {
    state.ramp = !state.ramp;
    $("rud-ramp").setAttribute("aria-pressed", String(state.ramp));
  });
  setBpm(lesson.startBpm);
  renderGrid();
  $("rud-range").textContent = `${lesson.startBpm} → ${lesson.goalBpm} BPM`;
}

if (root) bind();
