import { clampBpm } from "./timing.js";

const taps = [];
const $ = (id) => document.getElementById(id);

function intervalsFrom(times) {
  const gaps = [];
  for (let i = 1; i < times.length; i++) gaps.push(times[i] - times[i - 1]);
  return gaps;
}

function rollingBpm(times) {
  const gaps = intervalsFrom(times);
  if (!gaps.length) return null;
  const recent = gaps.slice(-8);
  const avg = recent.reduce((sum, gap) => sum + gap, 0) / recent.length;
  return 60000 / avg;
}

function stability(times) {
  const gaps = intervalsFrom(times).slice(-8);
  if (gaps.length < 3) return { label: "Keep tapping", level: "wait" };
  const avg = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const variance = gaps.reduce((sum, gap) => sum + (gap - avg) ** 2, 0) / gaps.length;
  const cv = Math.sqrt(variance) / avg;
  if (cv < 0.04) return { label: "Stable", level: "stable" };
  if (cv < 0.09) return { label: "Settling", level: "settling" };
  return { label: "Uneven", level: "uneven" };
}

function render() {
  const bpm = rollingBpm(taps);
  if (!bpm) {
    $("finder-bpm").textContent = "—";
    $("finder-double").textContent = "—";
    $("finder-half").textContent = "—";
    $("finder-stability").textContent = "Tap the pad or press Space";
    $("finder-stability").dataset.level = "wait";
    $("finder-open").setAttribute("aria-disabled", "true");
    $("finder-open").removeAttribute("href");
    return;
  }
  const rounded = Math.round(bpm);
  $("finder-bpm").textContent = String(rounded);
  $("finder-bpm-copy").textContent = String(rounded);
  $("finder-double").textContent = String(Math.round(bpm * 2));
  $("finder-half").textContent = String(Math.round(bpm / 2));
  const state = stability(taps);
  $("finder-stability").textContent = state.label;
  $("finder-stability").dataset.level = state.level;
  const target = clampBpm(rounded);
  $("finder-open").href = `/smooth-groove/?bpm=${target}`;
  $("finder-open").removeAttribute("aria-disabled");
  $("finder-count").textContent = `${taps.length} taps`;
}

function tap() {
  const now = performance.now();
  if (taps.length && now - taps[taps.length - 1] > 2000) taps.length = 0;
  taps.push(now);
  if (taps.length > 12) taps.shift();
  render();
}

function reset() {
  taps.length = 0;
  $("finder-count").textContent = "0 taps";
  render();
}

function bind() {
  $("finder-tap").addEventListener("click", tap);
  $("finder-reset").addEventListener("click", reset);
  document.addEventListener("keydown", (event) => {
    if (event.code !== "Space") return;
    if (event.target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(event.target.tagName)) return;
    event.preventDefault();
    tap();
  });
  render();
}

bind();
