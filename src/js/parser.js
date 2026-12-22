/** Parse lern-bot rudiment note strings into timed 16th-note events. */

const TOKEN =
  /(?:\(([rlRL]+)\))?([rlRLz_])(?:@([a-z0-9+]+))?(?:\*(\d+))?/g;

export function parseTempo(tempo) {
  const match = String(tempo).match(/Start\s+(\d+)\s*BPM\s*>\s*Goal\s+(\d+)\s*BPM/i);
  if (!match) throw new Error(`Bad tempo: ${tempo}`);
  return { start: Number(match[1]), goal: Number(match[2]) };
}

export function slugify(name) {
  return String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function voicesFromAt(at) {
  if (!at) return null;
  return at.split("+").filter(Boolean);
}

export function parseNotes(notes) {
  const text = String(notes).trim();
  const events = [];
  let cursor = 0;
  let consumed = 0;
  TOKEN.lastIndex = 0;
  let match;
  while ((match = TOKEN.exec(text))) {
    const gap = text.slice(consumed, match.index).trim();
    if (gap) throw new Error(`Unparsed notes "${gap}" in "${notes}"`);
    consumed = match.index + match[0].length;
    const grace = match[1] ? match[1].split("") : [];
    const stroke = match[2];
    const voices = voicesFromAt(match[3]);
    const dur = match[4] ? Number(match[4]) : 1;
    if (!Number.isFinite(dur) || dur < 1) throw new Error(`Bad duration in "${notes}"`);
    const accent = stroke === "R" || stroke === "L";
    const hand = stroke === "R" || stroke === "r" ? "R" : stroke === "L" || stroke === "l" ? "L" : null;
    events.push({
      start: cursor,
      dur,
      stroke,
      hand,
      accent,
      grace,
      voices,
      rest: stroke === "z" && !voices,
      raw: match[0],
    });
    cursor += dur;
  }
  const tail = text.slice(consumed).trim();
  if (tail) throw new Error(`Unparsed tail "${tail}" in "${notes}"`);
  return { events, sixteenths: cursor };
}

export function resolveVoices(event, bar, beatIndex) {
  if (event.voices && event.voices.length) return event.voices;
  if (event.rest || event.stroke === "z" || event.stroke === "_") return [];
  if (event.accent && bar.accent_voice) return [bar.accent_voice];
  if (Array.isArray(bar.beat_voices) && bar.beat_voices[beatIndex]) {
    return [bar.beat_voices[beatIndex]];
  }
  return ["s"];
}

export function parseBar(bar) {
  const parsed = parseNotes(bar.notes);
  if (parsed.sixteenths !== 16) {
    throw new Error(`Bar is ${parsed.sixteenths} sixteenths, expected 16: ${bar.notes}`);
  }
  const events = parsed.events.map((event) => {
    const beatIndex = Math.min(3, Math.floor(event.start / 4));
    return {
      ...event,
      beatIndex,
      playVoices: resolveVoices(event, bar, beatIndex),
    };
  });
  return { ...bar, events, sixteenths: parsed.sixteenths };
}

export function parseRudiment(rudiment) {
  const tempo = parseTempo(rudiment.tempo);
  const bars = rudiment.bars.map(parseBar);
  return {
    ...rudiment,
    slug: slugify(rudiment.name),
    startBpm: tempo.start,
    goalBpm: tempo.goal,
    bars,
  };
}

export function stickingLabel(event) {
  if (event.stroke === "z") return "·";
  if (event.stroke === "_") return "–";
  const grace = event.grace.length ? `(${event.grace.join("")})` : "";
  return `${grace}${event.stroke}`;
}
