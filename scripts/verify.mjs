import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseRudiment } from "../src/js/parser.js";
import { noteDurations, msToHz, quarterMs } from "../src/js/timing.js";
import { AFFILIATE_RECOMMENDATIONS_ENABLED } from "../src/data/affiliate-config.js";
import { midiToFreq, noteToMidi, scalePitchClasses, DRUM_TUNINGS } from "../src/js/pitch.js";
import { KIT_PRESETS } from "../src/js/audio.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");
const ORIGIN = "https://jadentrig.github.io/smooth-groove";

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

const specs = JSON.parse(await readFile(path.join(root, "src/data/practice-specs.json"), "utf8"));
const source = JSON.parse(await readFile(path.join(root, "src/data/lern-bot-specs.json"), "utf8"));

let parsed = 0;
for (const spec of Object.values(specs.specs)) {
  for (const rudiment of spec.rudiments) {
    const lesson = parseRudiment(rudiment);
    assert(lesson.bars.length === 4, `${rudiment.name} should have 4 bars`);
    parsed += 1;
  }
}
assert(parsed === 23, `expected 23 lessons, got ${parsed}`);

for (const spec of Object.values(source.specs)) {
  for (const rudiment of spec.rudiments) parseRudiment(rudiment);
}

const d = noteDurations(120);
assert(quarterMs(120) === 500, "120 BPM quarter should be 500 ms");
assert(d.eighth === 250, "eighth");
assert(d.sixteenth === 125, "sixteenth");
assert(d.half === 1000, "half");
assert(d.whole === 2000, "whole");
assert(d.dottedQuarter === 750, "dotted quarter");
assert(Math.abs(d.eighthTriplet - 166.6666667) < 0.001, "eighth triplet");
assert(Math.abs(msToHz(500) - 2) < 1e-9, "2 Hz");

const urls = JSON.parse(await readFile(path.join(out, "urls.json"), "utf8"));
for (const url of urls) {
  const rel = url.replace(`${ORIGIN}/`, "").replace(/\/$/, "");
  const file = rel ? path.join(out, rel, "index.html") : path.join(out, "index.html");
  const html = await readFile(file, "utf8");
  assert(html.includes(`rel="canonical"`), `canonical missing in ${file}`);
  assert(html.includes(url === `${ORIGIN}/` ? `${ORIGIN}/` : url), `canonical url missing in ${file}`);
  assert(html.includes("<title>"), `title missing in ${file}`);
  for (const policy of ["/about/", "/privacy/", "/disclosure/", "/contact/"]) {
    assert(html.includes(`/smooth-groove${policy}`), `footer missing ${policy} in ${file}`);
  }
  if (!AFFILIATE_RECOMMENDATIONS_ENABLED) {
    assert(!html.includes("gear-box"), `affiliate box rendered while disabled in ${file}`);
    assert(!html.includes("amazon.com") && !html.includes("guitarcenter.com") && !html.includes("musiciansfriend.com"), `affiliate link rendered while disabled in ${file}`);
  }
  const hrefs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const href of hrefs) {
    if (href.startsWith("http") || href.startsWith("#")) continue;
    assert(href.startsWith("/smooth-groove/"), `asset ${href} is not under /smooth-groove/`);
    const local = href.replace("/smooth-groove/", "");
    const target = local === "" || local.endsWith("/")
      ? path.join(out, local, "index.html")
      : path.join(out, local);
    await access(target);
  }
}

for (const file of ["sitemap.xml", "robots.txt", "6ba19139c8e1d91ab1e7d1fe370b2dbb.txt", ".nojekyll"]) {
  await access(path.join(out, file));
}

const home = await readFile(path.join(out, "index.html"), "utf8");
assert(home.includes("/smooth-groove/js/metronome.js"), "metronome script");
assert(!home.includes("setInterval"), "home should not use setInterval");
assert(AFFILIATE_RECOMMENDATIONS_ENABLED === false, "affiliate flag must default to false");
assert(Math.abs(midiToFreq(noteToMidi("A", 4)) - 440) < 1e-9, "A4 is 440 Hz");
assert(scalePitchClasses("A", "pentatonic").includes(9) && scalePitchClasses("A", "pentatonic").includes(0), "A pentatonic");
assert(DRUM_TUNINGS.rock.drums.snare.batter.note === "D3", "rock snare batter");
for (const [name, kit] of Object.entries(KIT_PRESETS)) {
  for (const [key, value] of Object.entries(kit)) {
    assert(Number.isFinite(value), `${name}.${key} is not finite`);
  }
  assert(kit.kickFund >= 48 && kit.kickFund <= 58, `${name} kick fundamental`);
  assert(kit.kickDrop >= 0.025 && kit.kickDrop <= 0.04, `${name} kick drop`);
  assert(kit.kickDecay >= 0.16 && kit.kickDecay <= 0.24, `${name} kick decay`);
  assert(kit.clickHz >= 2000 && kit.clickHz <= 4000, `${name} beater click`);
  assert(kit.clickSec >= 0.005 && kit.clickSec <= 0.012, `${name} click length`);
  assert(kit.snareBody >= 185 && kit.snareBody <= 220, `${name} snare body`);
  assert(kit.snareDecay >= 0.13 && kit.snareDecay <= 0.18, `${name} snare decay`);
}
const audioSrc = await readFile(path.join(root, "src/js/audio.js"), "utf8");
assert(!audioSrc.includes("endFreq: 42"), "old bouncing kick sweep is gone");
assert(audioSrc.includes("function playKick"), "shared kick synth");
assert(audioSrc.includes("function playSnare"), "shared snare synth");
const sitemap = await readFile(path.join(out, "sitemap.xml"), "utf8");
for (const pathName of ["/tools/bpm-finder/", "/tools/drum-tuning/", "/tools/bass-fretboard/", "/about/", "/privacy/", "/disclosure/", "/contact/"]) {
  assert(sitemap.includes(`https://jadentrig.github.io/smooth-groove${pathName}`), `sitemap missing ${pathName}`);
}

console.log(`Verified ${parsed} lessons, BPM math, and ${urls.length} pages`);
