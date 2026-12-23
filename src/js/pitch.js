/** Note names and frequencies shared by the drum and bass tools. */

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiToFreq(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function noteToMidi(name, octave) {
  const index = NOTE_NAMES.indexOf(name);
  if (index < 0) throw new Error(`Unknown note ${name}`);
  return (octave + 1) * 12 + index;
}

export function midiToLabel(midi) {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function pitch(name, octave) {
  const midi = noteToMidi(name, octave);
  return { note: `${name}${octave}`, midi, hz: midiToFreq(midi) };
}

/** Practice starting targets, not a single required tuning. */
export const DRUM_TUNINGS = {
  jazz: {
    label: "Jazz",
    drums: {
      snare: { batter: pitch("G", 3), resonant: pitch("D", 4) },
      rack: { batter: pitch("C", 4), resonant: pitch("G", 4) },
      floor: { batter: pitch("G", 3), resonant: pitch("D", 4) },
      kick: { batter: pitch("G", 1), resonant: pitch("D", 2) },
    },
  },
  rock: {
    label: "Rock",
    drums: {
      snare: { batter: pitch("D", 3), resonant: pitch("A", 3) },
      rack: { batter: pitch("A", 3), resonant: pitch("E", 4) },
      floor: { batter: pitch("E", 3), resonant: pitch("B", 3) },
      kick: { batter: pitch("E", 1), resonant: pitch("B", 1) },
    },
  },
  funk: {
    label: "Funk",
    drums: {
      snare: { batter: pitch("A", 3), resonant: pitch("E", 4) },
      rack: { batter: pitch("B", 3), resonant: pitch("F#", 4) },
      floor: { batter: pitch("F#", 3), resonant: pitch("C#", 4) },
      kick: { batter: pitch("F", 1), resonant: pitch("C", 2) },
    },
  },
  rnb: {
    label: "R&B",
    drums: {
      snare: { batter: pitch("C", 3), resonant: pitch("G", 3) },
      rack: { batter: pitch("G", 3), resonant: pitch("D", 4) },
      floor: { batter: pitch("D", 3), resonant: pitch("A", 3) },
      kick: { batter: pitch("D", 1), resonant: pitch("A", 1) },
    },
  },
  metal: {
    label: "Metal",
    drums: {
      snare: { batter: pitch("B", 3), resonant: pitch("F#", 4) },
      rack: { batter: pitch("E", 4), resonant: pitch("B", 4) },
      floor: { batter: pitch("A", 3), resonant: pitch("E", 4) },
      kick: { batter: pitch("C", 1), resonant: pitch("G", 1) },
    },
  },
};

export const BASS_STRINGS = {
  4: [
    { name: "G", midi: 43 },
    { name: "D", midi: 38 },
    { name: "A", midi: 33 },
    { name: "E", midi: 28 },
  ],
  5: [
    { name: "G", midi: 43 },
    { name: "D", midi: 38 },
    { name: "A", midi: 33 },
    { name: "E", midi: 28 },
    { name: "B", midi: 23 },
  ],
};

export const SCALES = {
  pentatonic: { label: "Pentatonic", intervals: [0, 3, 5, 7, 10] },
  major: { label: "Major", intervals: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: "Minor", intervals: [0, 2, 3, 5, 7, 8, 10] },
  blues: { label: "Blues", intervals: [0, 3, 5, 6, 7, 10] },
  dorian: { label: "Dorian", intervals: [0, 2, 3, 5, 7, 9, 10] },
};

export function scalePitchClasses(rootName, scaleId) {
  const root = NOTE_NAMES.indexOf(rootName);
  const scale = SCALES[scaleId];
  if (root < 0 || !scale) return [];
  return scale.intervals.map((step) => (root + step) % 12);
}
