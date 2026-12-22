import { unlockAudio, playClick, LookaheadScheduler, scheduleVisual } from "./audio.js";
import { clampBpm, noteDurations, msToHz } from "./timing.js";

const $ = (id) => document.getElementById(id);

function renderCalc() {
  const bpm = clampBpm($("calc-bpm").value);
  $("calc-bpm").value = String(bpm);
  $("calc-bpm-val").textContent = String(bpm);
  const d = noteDurations(bpm);
  const rows = [
    ["Whole", d.whole],
    ["Half", d.half],
    ["Quarter", d.quarter],
    ["Eighth", d.eighth],
    ["Sixteenth", d.sixteenth],
    ["Dotted half", d.dottedHalf],
    ["Dotted quarter", d.dottedQuarter],
    ["Dotted eighth", d.dottedEighth],
    ["Quarter triplet", d.quarterTriplet],
    ["Eighth triplet", d.eighthTriplet],
    ["Sixteenth triplet", d.sixteenthTriplet],
  ];
  $("calc-body").innerHTML = rows
    .map(([name, ms]) => `<tr><td>${name}</td><td>${ms.toFixed(2)} ms</td><td>${msToHz(ms).toFixed(3)} Hz</td></tr>`)
    .join("");
}

const poly = { x: 3, y: 2, bpm: 90, playing: false };
let scheduler = null;
let timers = [];

function setRatio(x, y) {
  poly.x = Math.max(1, Math.min(12, Math.round(x)));
  poly.y = Math.max(1, Math.min(12, Math.round(y)));
  $("poly-x").value = String(poly.x);
  $("poly-y").value = String(poly.y);
  $("poly-label").textContent = `${poly.x}:${poly.y}`;
  drawPulses();
}

function drawPulses() {
  const stage = $("poly-stage");
  stage.querySelectorAll(".pulse").forEach((el) => el.remove());
  const place = (count, row, cls) => {
    for (let i = 0; i < count; i++) {
      const el = document.createElement("div");
      el.className = `pulse ${cls}`;
      el.dataset.i = String(i);
      el.style.left = `${((i + 0.5) / count) * 100}%`;
      row.appendChild(el);
    }
  };
  place(poly.x, stage.querySelector(".poly-row.a"), "a");
  place(poly.y, stage.querySelector(".poly-row.b"), "b");
}

function onTick(step, time) {
  const ctx = scheduler.ctx;
  const cycle = 60 / poly.bpm * 4;
  const slice = cycle / (poly.x * poly.y);
  const i = step % (poly.x * poly.y);
  const xHit = i % poly.y === 0;
  const yHit = i % poly.x === 0;
  if (xHit) playClick(ctx, time, "woodblock", true);
  if (yHit) playClick(ctx, time, "rimshot", false);
  const xIndex = Math.floor(i / poly.y);
  const yIndex = Math.floor(i / poly.x);
  timers.push(scheduleVisual(ctx, time, () => {
    $("poly-stage").querySelectorAll(".pulse").forEach((el) => el.classList.remove("on"));
    if (xHit) $("poly-stage").querySelector(`.pulse.a[data-i="${xIndex}"]`)?.classList.add("on");
    if (yHit) $("poly-stage").querySelector(`.pulse.b[data-i="${yIndex}"]`)?.classList.add("on");
    $("poly-head").style.left = `${(i / (poly.x * poly.y)) * 100}%`;
  }));
  return slice;
}

async function togglePoly() {
  const ctx = await unlockAudio();
  if (poly.playing) {
    scheduler?.stop();
    poly.playing = false;
    $("poly-play").textContent = "Play polyrhythm";
    timers.forEach(clearTimeout);
    timers = [];
    return;
  }
  poly.playing = true;
  $("poly-play").textContent = "Stop";
  scheduler = new LookaheadScheduler(ctx, onTick);
  scheduler.start();
}

function bind() {
  $("calc-bpm").addEventListener("input", renderCalc);
  document.querySelectorAll("[data-ratio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [x, y] = btn.dataset.ratio.split(":").map(Number);
      setRatio(x, y);
    });
  });
  $("poly-apply").addEventListener("click", () => setRatio(Number($("poly-x").value), Number($("poly-y").value)));
  $("poly-bpm").addEventListener("input", (e) => {
    poly.bpm = clampBpm(e.target.value);
    $("poly-bpm-val").textContent = String(poly.bpm);
  });
  $("poly-play").addEventListener("click", togglePoly);
  renderCalc();
  setRatio(3, 2);
}

bind();
