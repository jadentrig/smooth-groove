/** BPM math shared by the metronome, calculator, and tests. */

export const BPM_MIN = 30;
export const BPM_MAX = 260;

export function clampBpm(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 120;
  return Math.min(BPM_MAX, Math.max(BPM_MIN, n));
}

/** Quarter-note duration in milliseconds. */
export function quarterMs(bpm) {
  return 60000 / bpm;
}

export function noteDurations(bpm) {
  const q = quarterMs(bpm);
  return {
    whole: q * 4,
    half: q * 2,
    quarter: q,
    eighth: q / 2,
    sixteenth: q / 4,
    dottedHalf: q * 3,
    dottedQuarter: q * 1.5,
    dottedEighth: q * 0.75,
    dottedSixteenth: q * 0.375,
    quarterTriplet: (q * 2) / 3,
    eighthTriplet: q / 3,
    sixteenthTriplet: q / 6,
  };
}

export function msToHz(ms) {
  return 1000 / ms;
}

export function beatsForSignature(signature) {
  const [num] = String(signature).split("/").map(Number);
  return num;
}

/** Seconds per metronome beat. /8 meters treat BPM as the eighth-note pulse. */
export function beatSeconds(bpm, signature) {
  const den = Number(String(signature).split("/")[1] || 4);
  const quarter = 60 / bpm;
  return den === 8 ? quarter / 2 : quarter;
}

export function subdivisionCount(name) {
  if (name === "eighths") return 2;
  if (name === "triplets") return 3;
  if (name === "sixteenths") return 4;
  return 1;
}
