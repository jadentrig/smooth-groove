import { unlockAudio, startTone, playClick, LookaheadScheduler } from "./audio.js";
import { clampBpm } from "./timing.js";

const A4 = 440;
function midiFreq(midi) {
  return A4 * 2 ** ((midi - 69) / 12);
}

const STRINGS = {
  "4": [
    ["E1", 28],
    ["A1", 33],
    ["D2", 38],
    ["G2", 43],
  ],
  "5": [
    ["B0", 23],
    ["E1", 28],
    ["A1", 33],
    ["D2", 38],
    ["G2", 43],
  ],
  dropd: [
    ["D1", 26],
    ["A1", 33],
    ["D2", 38],
    ["G2", 43],
  ],
};

const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

let stopTone = null;
let clicker = null;
let clickOn = false;
let bpm = 90;
const $ = (id) => document.getElementById(id);

function renderStrings() {
  const set = $("bass-set").value;
  const host = $("string-buttons");
  host.innerHTML = "";
  STRINGS[set].forEach(([name, midi]) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = `${name} · ${midiFreq(midi).toFixed(2)} Hz`;
    btn.addEventListener("click", () => playMidi(midi, name));
    host.appendChild(btn);
  });
}

async function playMidi(midi, label) {
  const ctx = await unlockAudio();
  if (stopTone) stopTone();
  stopTone = startTone(ctx, midiFreq(midi), { peak: 0.2 });
  $("tuner-now").textContent = `${label} · ${midiFreq(midi).toFixed(2)} Hz`;
}

async function playDrone() {
  const ctx = await unlockAudio();
  const key = Number($("drone-key").value);
  const octave = Number($("drone-octave").value);
  const midi = 12 * (octave + 1) + key;
  if (stopTone) stopTone();
  stopTone = startTone(ctx, midiFreq(midi), { type: "sine", peak: 0.16 });
  $("tuner-now").textContent = `${KEYS[key]}${octave} drone · ${midiFreq(midi).toFixed(2)} Hz`;
}

function stopAll() {
  if (stopTone) stopTone();
  stopTone = null;
  $("tuner-now").textContent = "Silent";
}

async function toggleClick() {
  const ctx = await unlockAudio();
  if (clickOn) {
    clicker?.stop();
    clickOn = false;
    $("tuner-click").textContent = "Mini click off";
    return;
  }
  clickOn = true;
  $("tuner-click").textContent = "Mini click on";
  let beat = 0;
  clicker = new LookaheadScheduler(ctx, (_step, time) => {
    playClick(ctx, time, "woodblock", beat % 4 === 0);
    beat += 1;
    return 60 / bpm;
  });
  clicker.start();
}

function bind() {
  $("bass-set").addEventListener("change", renderStrings);
  $("drone-play").addEventListener("click", playDrone);
  $("tuner-stop").addEventListener("click", stopAll);
  $("tuner-click").addEventListener("click", toggleClick);
  $("tuner-bpm").addEventListener("input", (e) => {
    bpm = clampBpm(e.target.value);
    $("tuner-bpm-val").textContent = String(bpm);
  });
  const keySel = $("drone-key");
  KEYS.forEach((name, i) => {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = name;
    if (name === "A") opt.selected = true;
    keySel.appendChild(opt);
  });
  renderStrings();
}

bind();
