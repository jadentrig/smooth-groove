import { unlockAudio } from "./audio.js";
import { BASS_STRINGS, NOTE_NAMES, midiToFreq, midiToLabel, scalePitchClasses } from "./pitch.js";

const $ = (id) => document.getElementById(id);
const state = {
  strings: "4",
  root: "A",
  scale: "pentatonic",
  highlightNote: "",
  quiz: false,
  target: null,
  score: 0,
  asked: 0,
};

function playPluck(ctx, freq) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(freq, now);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(Math.min(1800, freq * 8), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 2), now + 0.35);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.6);
}

function positions() {
  const cells = [];
  BASS_STRINGS[state.strings].forEach((string, stringIndex) => {
    for (let fret = 0; fret <= 12; fret++) {
      const midi = string.midi + fret;
      cells.push({ stringIndex, fret, midi, label: midiToLabel(midi), pc: midi % 12 });
    }
  });
  return cells;
}

function isHighlighted(cell) {
  if (state.highlightNote) return NOTE_NAMES[cell.pc] === state.highlightNote;
  const pcs = scalePitchClasses(state.root, state.scale);
  return pcs.includes(cell.pc);
}

function render() {
  const board = $("fretboard");
  board.innerHTML = "";
  const header = document.createElement("div");
  header.className = "fret-row";
  header.innerHTML = `<div class="fret-label"></div>` + Array.from({ length: 13 }, (_, fret) => `<div class="fret-num">${fret}</div>`).join("");
  board.appendChild(header);

  BASS_STRINGS[state.strings].forEach((string, stringIndex) => {
    const row = document.createElement("div");
    row.className = "fret-row";
    const label = document.createElement("div");
    label.className = "fret-label";
    label.textContent = string.name;
    row.appendChild(label);
    for (let fret = 0; fret <= 12; fret++) {
      const midi = string.midi + fret;
      const cell = {
        stringIndex,
        fret,
        midi,
        label: midiToLabel(midi),
        pc: midi % 12,
      };
      const button = document.createElement("button");
      button.type = "button";
      button.className = "fret";
      button.dataset.midi = String(midi);
      button.dataset.label = cell.label;
      const rootPc = NOTE_NAMES.indexOf(state.root);
      if (!state.quiz && isHighlighted(cell)) button.classList.add("in-scale");
      if (!state.quiz && !state.highlightNote && cell.pc === rootPc) button.classList.add("root");
      if (!state.quiz && state.highlightNote && NOTE_NAMES[cell.pc] === state.highlightNote) button.classList.add("root");
      button.textContent = state.quiz ? "" : NOTE_NAMES[cell.pc];
      button.setAttribute("aria-label", `${string.name} string fret ${fret}, ${cell.label}`);
      button.addEventListener("click", () => onFret(cell, button));
      row.appendChild(button);
    }
    board.appendChild(row);
  });
}

async function onFret(cell, button) {
  const ctx = await unlockAudio();
  playPluck(ctx, midiToFreq(cell.midi));
  $("fret-now").textContent = `${cell.label} · ${midiToFreq(cell.midi).toFixed(2)} Hz`;
  if (!state.quiz || !state.target) return;
  state.asked += 1;
  const correct = cell.pc === state.target.pc;
  if (correct) state.score += 1;
  button.classList.add(correct ? "correct" : "wrong");
  $("quiz-status").textContent = correct
    ? `Yes — ${state.target.name}. ${state.score}/${state.asked}`
    : `That was ${cell.label}. Find ${state.target.name}. ${state.score}/${state.asked}`;
  window.setTimeout(nextQuestion, 700);
}

function nextQuestion() {
  const pool = positions();
  const pick = pool[Math.floor(Math.random() * pool.length)];
  state.target = { pc: pick.pc, name: NOTE_NAMES[pick.pc] };
  $("quiz-prompt").textContent = `Find ${state.target.name}`;
  render();
}

function setQuiz(on) {
  state.quiz = on;
  $("quiz-toggle").setAttribute("aria-pressed", String(on));
  $("quiz-panel").hidden = !on;
  if (on) {
    state.score = 0;
    state.asked = 0;
    nextQuestion();
  } else {
    state.target = null;
    $("quiz-prompt").textContent = "";
    $("quiz-status").textContent = "";
    render();
  }
}

function bind() {
  NOTE_NAMES.forEach((name) => {
    const root = document.createElement("option");
    root.value = name;
    root.textContent = name;
    if (name === "A") root.selected = true;
    $("scale-root").appendChild(root);
    const note = document.createElement("option");
    note.value = name;
    note.textContent = name;
    $("note-find").appendChild(note);
  });
  $("bass-strings").addEventListener("change", (event) => {
    state.strings = event.target.value;
    render();
  });
  $("scale-root").addEventListener("change", (event) => {
    state.root = event.target.value;
    state.highlightNote = "";
    $("note-find").value = "";
    render();
  });
  $("scale-type").addEventListener("change", (event) => {
    state.scale = event.target.value;
    state.highlightNote = "";
    $("note-find").value = "";
    render();
  });
  $("note-find").addEventListener("change", (event) => {
    state.highlightNote = event.target.value;
    render();
  });
  $("quiz-toggle").addEventListener("click", () => setQuiz(!state.quiz));
  render();
}

bind();
