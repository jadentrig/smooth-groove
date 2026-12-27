import { unlockAudio, playDrum, playClick, LookaheadScheduler, scheduleVisual } from "./audio.js";
import { clampBpm } from "./timing.js";

const GROOVES = {
  funk: {
    name: "Funk",
    bpm: 98,
    steps: {
      k: [1,0,0,0, 0,0,1,0, 0,0,1,0, 0,0,0,0],
      s: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
      h: [1,0,1,0, 1,0,1,1, 1,0,1,0, 1,0,1,0],
      p: [0,0,0,1, 0,0,0,0, 0,1,0,0, 0,0,0,0],
    },
  },
  rock: {
    name: "Rock",
    bpm: 112,
    steps: {
      k: [1,0,0,0, 0,0,0,0, 1,0,1,0, 0,0,0,0],
      s: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      h: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      p: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    },
  },
  rnb: {
    name: "R&B",
    bpm: 86,
    steps: {
      k: [1,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
      s: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      h: [1,0,1,1, 1,0,1,0, 1,0,1,1, 1,0,1,0],
      p: [0,0,0,0, 0,0,0,1, 0,0,0,0, 0,0,1,0],
    },
  },
  trap: {
    name: "Hip-Hop / Trap",
    bpm: 140,
    steps: {
      k: [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,1,0,0],
      s: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      h: [1,1,1,1, 1,1,1,1, 1,1,1,1, 1,1,1,1],
      p: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,1],
    },
  },
  shuffle: {
    name: "Blues Shuffle",
    bpm: 92,
    swing: true,
    steps: {
      k: [1,0,0,0, 0,0,1,0, 1,0,0,0, 0,0,1,0],
      s: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,0],
      h: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      p: [0,0,0,0, 0,0,0,0, 0,0,0,0, 0,0,0,0],
    },
  },
  latin: {
    name: "Latin Tumbao / Clave",
    bpm: 90,
    steps: {
      k: [0,0,0,0, 0,0,1,0, 0,0,0,0, 1,0,0,0],
      s: [0,0,0,0, 0,0,0,0, 1,0,0,0, 0,0,1,0],
      h: [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,0],
      p: [0,0,1,0, 0,0,1,0, 0,0,0,0, 1,0,0,1],
    },
  },
};

const VOICE = { k: "k", s: "s", h: "h", p: "clave" };
const state = {
  id: "funk",
  bpm: 98,
  playing: false,
  mute: { k: false, s: false, h: false, p: false },
  solo: { k: false, s: false, h: false, p: false },
};
let scheduler = null;
let timers = [];
const $ = (id) => document.getElementById(id);

function audible(part) {
  const anySolo = Object.values(state.solo).some(Boolean);
  if (anySolo) return state.solo[part] && !state.mute[part];
  return !state.mute[part];
}

function renderGrid() {
  const groove = GROOVES[state.id];
  const host = $("groove-grid");
  host.innerHTML = "";
  ["k", "s", "h", "p"].forEach((part) => {
    const row = document.createElement("div");
    row.className = "steps";
    row.style.marginBottom = "6px";
    groove.steps[part].forEach((hit, i) => {
      const cell = document.createElement("div");
      cell.className = `step${hit ? " hit" : ""}`;
      cell.dataset.step = String(i);
      cell.dataset.part = part;
      cell.textContent = hit ? part.toUpperCase() : "";
      row.appendChild(cell);
    });
    host.appendChild(row);
  });
}

function setBpm(value) {
  state.bpm = clampBpm(value);
  $("groove-bpm").textContent = String(state.bpm);
  $("groove-slider").value = String(state.bpm);
}

function onTick(step, time) {
  const ctx = scheduler.ctx;
  const groove = GROOVES[state.id];
  const i = step % 16;
  const sixteenth = 60 / state.bpm / 4;
  if (i % 4 === 0) playClick(ctx, time, "woodblock", i === 0);
  ["k", "s", "h", "p"].forEach((part) => {
    if (groove.steps[part][i] && audible(part)) playDrum(ctx, time, VOICE[part], part === "s" || i === 0, state.id);
  });
  if (state.id === "latin" && audible("k") && (i === 6 || i === 12)) {
    playDrum(ctx, time, "b", i === 12);
  }
  timers.push(scheduleVisual(ctx, time, () => {
    document.querySelectorAll("#groove-grid .step").forEach((el) => {
      el.classList.toggle("now", Number(el.dataset.step) === i);
    });
  }));
  if (groove.swing) {
    const swing = i % 2 === 0 ? sixteenth * 1.15 : sixteenth * 0.85;
    return swing;
  }
  return sixteenth;
}

async function toggle() {
  const ctx = await unlockAudio();
  if (state.playing) {
    scheduler?.stop();
    state.playing = false;
    $("groove-play").textContent = "Start";
    timers.forEach(clearTimeout);
    timers = [];
    return;
  }
  state.playing = true;
  $("groove-play").textContent = "Stop";
  scheduler = new LookaheadScheduler(ctx, onTick);
  scheduler.start();
}

function bindPart(part) {
  $(`mute-${part}`).addEventListener("click", () => {
    state.mute[part] = !state.mute[part];
    $(`mute-${part}`).setAttribute("aria-pressed", String(state.mute[part]));
  });
  $(`solo-${part}`).addEventListener("click", () => {
    state.solo[part] = !state.solo[part];
    $(`solo-${part}`).setAttribute("aria-pressed", String(state.solo[part]));
  });
}

function bind() {
  $("groove-play").addEventListener("click", toggle);
  $("groove-slider").addEventListener("input", (e) => setBpm(e.target.value));
  $("groove-select").addEventListener("change", (e) => {
    state.id = e.target.value;
    setBpm(GROOVES[state.id].bpm);
    renderGrid();
  });
  ["k", "s", "h", "p"].forEach(bindPart);
  setBpm(state.bpm);
  renderGrid();
}

bind();
