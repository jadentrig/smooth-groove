import { unlockAudio, playDrum } from "./audio.js";
import { DRUM_TUNINGS } from "./pitch.js";

const DRUMS = [
  ["snare", "Snare"],
  ["rack", "Rack tom"],
  ["floor", "Floor tom"],
  ["kick", "Kick"],
];

const $ = (id) => document.getElementById(id);

function playPitch(ctx, hz, kind, kit) {
  const now = ctx.currentTime;
  if (kind === "kick") {
    playDrum(ctx, now, "k", true, kit, hz);
    return;
  }
  if (kind === "snare") {
    playDrum(ctx, now, "s", true, kit, hz);
    return;
  }
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(hz, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.28, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.6);
}

function render() {
  const style = DRUM_TUNINGS[$("tuning-style").value];
  const body = $("tuning-body");
  body.innerHTML = "";
  DRUMS.forEach(([id, label]) => {
    const drum = style.drums[id];
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${label}</td>
      <td>${drum.batter.note}<br><span class="muted">${drum.batter.hz.toFixed(2)} Hz</span></td>
      <td><button type="button" data-hz="${drum.batter.hz}" data-kind="${id}">Play batter</button></td>
      <td>${drum.resonant.note}<br><span class="muted">${drum.resonant.hz.toFixed(2)} Hz</span></td>
      <td><button type="button" data-hz="${drum.resonant.hz}" data-kind="${id}">Play resonant</button></td>
    `;
    body.appendChild(row);
  });
  body.querySelectorAll("button").forEach((button) => {
    button.addEventListener("click", async () => {
      const ctx = await unlockAudio();
      playPitch(ctx, Number(button.dataset.hz), button.dataset.kind, $("tuning-style").value);
      $("tuning-now").textContent = `${button.textContent} · ${Number(button.dataset.hz).toFixed(2)} Hz`;
    });
  });
}

function bind() {
  $("tuning-style").addEventListener("change", render);
  render();
}

bind();
