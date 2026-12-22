import { mkdir, readFile, writeFile, cp, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseRudiment, slugify } from "../src/js/parser.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "out");
const BASE = "/smooth-groove";
const ORIGIN = "https://jadentrig.github.io/smooth-groove";
const INDEXNOW_KEY = "6ba19139c8e1d91ab1e7d1fe370b2dbb";

const specs = JSON.parse(await readFile(path.join(root, "src/data/practice-specs.json"), "utf8"));

function lessons() {
  const list = [];
  for (const [file, spec] of Object.entries(specs.specs)) {
    for (const rudiment of spec.rudiments) {
      const parsed = parseRudiment(rudiment);
      const latin = file.includes("latin");
      list.push({
        ...rudiment,
        file,
        date: spec.date,
        reconstructed: Boolean(spec.reconstructed),
        latin,
        slug: parsed.slug,
        startBpm: parsed.startBpm,
        goalBpm: parsed.goalBpm,
      });
    }
  }
  return list;
}

const allLessons = lessons();

function nav(current) {
  const items = [
    ["/", "Metronome"],
    ["/rudiments/", "Rudiments"],
    ["/grooves/", "Jam grooves"],
    ["/bass-tuner/", "Bass tuner"],
    ["/tools/", "Tools"],
  ];
  return items
    .map(([href, label]) => {
      const currentAttr = current === href ? ' aria-current="page"' : "";
      return `<a href="${BASE}${href === "/" ? "/" : href}"${currentAttr}>${label}</a>`;
    })
    .join("");
}

function layout({ title, description, canonicalPath, current, body, extraHead = "" }) {
  const canonical = canonicalPath === "/" ? `${ORIGIN}/` : `${ORIGIN}${canonicalPath}`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:type" content="website">
  <meta name="theme-color" content="#0b0a09">
  <link rel="icon" href="${BASE}/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${BASE}/css/site.css">
  ${extraHead}
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-row">
      <a class="brand" href="${BASE}/"><span class="brand-mark" aria-hidden="true"></span> Smooth Groove</a>
      <nav class="nav" aria-label="Primary">${nav(current)}</nav>
    </div>
  </header>
  <main id="main" class="wrap">
    ${body}
  </main>
  <footer class="footer">
    <div class="wrap">
      <p>Smooth Groove is a free, static practice room for metronome work, 21 drum rudiments, Latin clave and tumbao, bass tuning, and pocket grooves. Audio is synthesized in your browser.</p>
      <p><a href="${BASE}/">Home</a> · <a href="${ORIGIN}/sitemap.xml">Sitemap</a></p>
    </div>
  </footer>
  <script type="module" src="${BASE}/js/analytics.js"></script>
</body>
</html>
`;
}

function homePage() {
  return layout({
    title: "Smooth Groove — Free Online Metronome, Speed Trainer & Gap Click",
    description:
      "Free browser metronome with Web Audio lookahead timing, tap tempo, time signatures, subdivisions, accent toggles, speed trainer, and silent gap-click bars.",
    canonicalPath: "/",
    current: "/",
    extraHead: `<script type="module" src="${BASE}/js/metronome.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">Free practice tools</p>
        <h1>Pro web metronome for the pocket</h1>
        <p class="lede">Accurate lookahead click, tap tempo, speed ramp, and gap-click silent bars. Then take the same clock into rudiments, bass grooves, and drones.</p>
      </section>
      <section class="panel">
        <div class="grid-2">
          <div>
            <div class="bpm-readout"><span id="bpm-value">120</span><small>BPM</small></div>
            <div class="row" style="margin: 16px 0;">
              <button class="primary" id="play-btn" type="button">Start</button>
              <button id="tap-btn" type="button">Tap tempo</button>
              <button id="bpm-down" type="button" aria-label="Decrease BPM">−</button>
              <button id="bpm-up" type="button" aria-label="Increase BPM">+</button>
            </div>
            <label for="bpm-slider">Tempo 30–260</label>
            <input id="bpm-slider" type="range" min="30" max="260" value="120">
            <label for="bpm-input">BPM</label>
            <input id="bpm-input" type="number" min="30" max="260" value="120">
            <div class="beats" id="beat-lights" aria-label="Beat indicator and accent toggles"></div>
            <p class="muted" id="status-line">Stopped</p>
          </div>
          <div class="stack">
            <div>
              <label for="voice">Click voice</label>
              <select id="voice">
                <option value="woodblock">Woodblock</option>
                <option value="click">Crisp click</option>
                <option value="rimshot">Rimshot</option>
                <option value="hihat">Hi-hat</option>
              </select>
            </div>
            <div>
              <label for="signature">Time signature</label>
              <select id="signature">
                <option>4/4</option>
                <option>3/4</option>
                <option>6/8</option>
                <option>5/4</option>
                <option>7/8</option>
              </select>
            </div>
            <div>
              <label for="subdivision">Subdivision</label>
              <select id="subdivision">
                <option value="quarters">Quarters</option>
                <option value="eighths">8ths</option>
                <option value="triplets">Triplets</option>
                <option value="sixteenths">16ths</option>
              </select>
            </div>
            <p class="muted">Tap a beat light to toggle its accent.</p>
          </div>
        </div>
      </section>
      <section class="grid-2">
        <div class="panel">
          <h2>Speed trainer</h2>
          <p class="muted">Auto-ramp from a start tempo to a goal tempo.</p>
          <div class="row">
            <button id="ramp-toggle" type="button" aria-pressed="false">Enable ramp</button>
          </div>
          <div class="grid-2">
            <label>Start BPM <input id="ramp-start" type="number" min="30" max="260" value="80"></label>
            <label>Step <input id="ramp-step" type="number" min="1" max="40" value="5"></label>
            <label>Bars per step <input id="ramp-bars" type="number" min="1" max="32" value="4"></label>
            <label>Goal BPM <input id="ramp-goal" type="number" min="30" max="260" value="140"></label>
          </div>
        </div>
        <div class="panel">
          <h2>Gap click</h2>
          <p class="muted">Play N bars, then mute M bars and keep the internal clock.</p>
          <div class="row">
            <button id="gap-toggle" type="button" aria-pressed="false">Enable gap click</button>
          </div>
          <div class="grid-2">
            <label>Play bars <input id="gap-play" type="number" min="1" max="16" value="2"></label>
            <label>Silent bars <input id="gap-mute" type="number" min="1" max="16" value="2"></label>
          </div>
        </div>
      </section>
      <section class="cards">
        <a class="card" href="${BASE}/rudiments/"><strong>Rudiment library</strong><span>21 rudiments plus 2-3 son clave, cascara, and tumbao.</span></a>
        <a class="card" href="${BASE}/grooves/"><strong>Jam grooves</strong><span>Mute or solo kick, snare, hat, and percussion.</span></a>
        <a class="card" href="${BASE}/bass-tuner/"><strong>Bass tuner & drone</strong><span>4-string, 5-string, Drop D, and key drones.</span></a>
        <a class="card" href="${BASE}/tools/"><strong>BPM tools</strong><span>Milliseconds, Hz, and a polyrhythm player.</span></a>
      </section>
    `,
  });
}

function libraryPage() {
  const cards = allLessons
    .map((lesson) => {
      const href = lesson.latin
        ? `${BASE}/rudiments/${lesson.slug}/`
        : `${BASE}/rudiments/${lesson.slug}/`;
      return `<a class="card" href="${href}"><strong>${lesson.name}</strong><span>${lesson.startBpm} → ${lesson.goalBpm} BPM · ${lesson.date}</span></a>`;
    })
    .join("");
  return layout({
    title: "Drum Rudiment Library — Playable Stickings, Clave & Tumbao | Smooth Groove",
    description:
      "Play all 21 practice-bot drum rudiments plus 2-3 son clave, cascara, and bass tumbao with synthesized drums, sticking grids, and start-to-goal tempos.",
    canonicalPath: "/rudiments/",
    current: "/rudiments/",
    body: `
      <section class="hero">
        <p class="kicker">Rudiments</p>
        <h1>Playable rudiment library</h1>
        <p class="lede">Each lesson uses the practice-bot bar grids: sticking, accents, kit voices, and the start and goal tempos. Open a rudiment to hear the synthesized kit against a muteable click.</p>
      </section>
      <p><a class="btn" href="${BASE}/rudiments/latin-2-3-son-clave-tumbao/">Latin 2-3 son clave, cascara & tumbao</a></p>
      <section class="cards">${cards}</section>
    `,
  });
}

function rudimentPage(lesson) {
  const payload = {
    name: lesson.name,
    tempo: lesson.tempo,
    bars: lesson.bars,
    latin: lesson.latin,
  };
  const note = lesson.reconstructed
    ? `<p class="muted">This rudiment is named in the 2026-12-14 practice log. The attached spec JSON omitted its bar grid, so this page uses standard sticking in the same 4-bar lesson shape as the other December 14 lessons.</p>`
    : `<p class="muted">Bars and tempo come from the ${lesson.date} practice spec <code>${lesson.file}</code>.</p>`;
  const latinNote = lesson.latin
    ? `<p>Cascara, clave, and kit voices follow the spec. A bass tumbao is layered on the and of 2 and beat 4 so the rhythm section can lock the 2-3 son.</p>`
    : "";
  return layout({
    title: `${lesson.name} — sticking, tempo & play-along | Smooth Groove`,
    description: `Practice ${lesson.name} from ${lesson.startBpm} to ${lesson.goalBpm} BPM with synthesized drums, R/L sticking grid, loop, and click mute.`,
    canonicalPath: `/rudiments/${lesson.slug}/`,
    current: "/rudiments/",
    extraHead: `<script type="module" src="${BASE}/js/rudiment.js"></script>`,
    body: `
      <section class="hero" id="rudiment-app">
        <p class="kicker">${lesson.latin ? "Latin groove" : "Rudiment"}</p>
        <h1>${lesson.name}</h1>
        <p class="lede">Start ${lesson.startBpm} BPM, goal ${lesson.goalBpm} BPM. Capitals are accents. Parentheses are flams or drags.</p>
        ${note}
        ${latinNote}
      </section>
      <section class="panel">
        <div class="row">
          <button class="primary" id="rud-play" type="button">Start</button>
          <button id="rud-loop" type="button" aria-pressed="true">Loop</button>
          <button id="rud-click" type="button" aria-pressed="true">Click on</button>
          <button id="rud-ramp" type="button" aria-pressed="true">Ramp to goal</button>
          <span class="muted" id="rud-range"></span>
        </div>
        <div class="bpm-readout" style="font-size:3rem;margin-top:12px;"><span id="rud-bpm">${lesson.startBpm}</span><small>BPM</small></div>
        <input id="rud-slider" type="range" min="30" max="260" value="${lesson.startBpm}">
        <p class="muted" id="rud-status">Ready</p>
        <div class="note-grid" id="sticking-grid"></div>
      </section>
      <p><a href="${BASE}/rudiments/">Back to the library</a></p>
      <script type="application/json" id="rudiment-data">${JSON.stringify(payload).replace(/</g, "\\u003c")}</script>
    `,
  });
}

function latinHub(groove1) {
  return layout({
    title: "2-3 Son Clave, Cascara & Bass Tumbao Trainer | Smooth Groove",
    description:
      "Practice 2-3 son clave with cascara and a bass tumbao, using the December 15 Latin groove specs, synthesized clave, and start-to-goal tempo.",
    canonicalPath: "/rudiments/latin-2-3-son-clave-tumbao/",
    current: "/rudiments/",
    extraHead: `<script type="module" src="${BASE}/js/rudiment.js"></script>`,
    body: `
      <section class="hero" id="rudiment-app">
        <p class="kicker">Latin groove</p>
        <h1>2-3 son clave, cascara & tumbao</h1>
        <p class="lede">The play-along uses the exact cascara and 2-3 son clave bars from the 2026-12-15 Latin spec, with a bass tumbao on the and of 2 and beat 4.</p>
      </section>
      <section class="panel">
        <div class="row">
          <button class="primary" id="rud-play" type="button">Start</button>
          <button id="rud-loop" type="button" aria-pressed="true">Loop</button>
          <button id="rud-click" type="button" aria-pressed="true">Click on</button>
          <button id="rud-ramp" type="button" aria-pressed="true">Ramp to goal</button>
          <span class="muted" id="rud-range"></span>
        </div>
        <div class="bpm-readout" style="font-size:3rem;margin-top:12px;"><span id="rud-bpm">${groove1.startBpm}</span><small>BPM</small></div>
        <input id="rud-slider" type="range" min="30" max="260" value="${groove1.startBpm}">
        <p class="muted" id="rud-status">Ready</p>
        <div class="note-grid" id="sticking-grid"></div>
      </section>
      <section class="cards">
        <a class="card" href="${BASE}/rudiments/salsa-groove-1-cascara-2-3-son-clave/"><strong>Salsa groove 1</strong><span>Cascara + 2-3 son clave, 70 → 95 BPM.</span></a>
        <a class="card" href="${BASE}/rudiments/salsa-groove-2-bell-clave-fill/"><strong>Salsa groove 2</strong><span>Bell, clave, and fill, 75 → 100 BPM.</span></a>
      </section>
      <script type="application/json" id="rudiment-data">${JSON.stringify({
        name: groove1.name,
        tempo: groove1.tempo,
        bars: groove1.bars,
        latin: true,
      }).replace(/</g, "\\u003c")}</script>
    `,
  });
}

function groovesPage() {
  return layout({
    title: "Jam Grooves for Bass & Rhythm Practice — Funk, Rock, Latin | Smooth Groove",
    description:
      "Playable drum grooves for bassists: funk, rock, R&B, trap, blues shuffle, and Latin tumbao, with kick, snare, hi-hat, and percussion mute and solo.",
    canonicalPath: "/grooves/",
    current: "/grooves/",
    extraHead: `<script type="module" src="${BASE}/js/grooves.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">Rhythm section</p>
        <h1>Jam grooves for bass pocket</h1>
        <p class="lede">Solo the kick to lock the pocket, or mute the hats and keep the backbeat. Every voice is synthesized in the browser.</p>
      </section>
      <section class="panel">
        <div class="row">
          <label for="groove-select">Groove
            <select id="groove-select">
              <option value="funk">Funk</option>
              <option value="rock">Rock</option>
              <option value="rnb">R&B</option>
              <option value="trap">Hip-Hop / Trap</option>
              <option value="shuffle">Blues Shuffle</option>
              <option value="latin">Latin Tumbao / Clave</option>
            </select>
          </label>
          <button class="primary" id="groove-play" type="button">Start</button>
        </div>
        <div class="bpm-readout" style="font-size:3rem;"><span id="groove-bpm">98</span><small>BPM</small></div>
        <input id="groove-slider" type="range" min="30" max="260" value="98">
        <div class="grid-2" style="margin-top:16px;">
          ${["k", "s", "h", "p"]
            .map((part, i) => {
              const names = ["Kick", "Snare", "Hi-hat", "Percussion"];
              return `<div class="row"><strong>${names[i]}</strong>
                <button id="mute-${part}" type="button" aria-pressed="false">Mute</button>
                <button id="solo-${part}" type="button" aria-pressed="false">Solo</button></div>`;
            })
            .join("")}
        </div>
        <div id="groove-grid" style="margin-top:16px;"></div>
      </section>
    `,
  });
}

function tunerPage() {
  return layout({
    title: "Bass Tuner & Key Drone — 4-String, 5-String, Drop D | Smooth Groove",
    description:
      "Free bass tuner with synthesized E-A-D-G, 5-string B-E-A-D-G, and Drop D reference tones, plus 12 key drones and a mini click.",
    canonicalPath: "/bass-tuner/",
    current: "/bass-tuner/",
    extraHead: `<script type="module" src="${BASE}/js/tuner.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">Bass</p>
        <h1>Bass tuner and key drone</h1>
        <p class="lede">Reference tones for standard 4-string, 5-string, and Drop D, plus a sustained drone in any key while a mini click keeps the pulse.</p>
      </section>
      <section class="panel stack">
        <label for="bass-set">Bass setup
          <select id="bass-set">
            <option value="4">4-string E A D G</option>
            <option value="5">5-string B E A D G</option>
            <option value="dropd">Drop D</option>
          </select>
        </label>
        <div class="chips" id="string-buttons"></div>
        <p id="tuner-now" class="muted">Silent</p>
        <div class="row">
          <label>Key <select id="drone-key"></select></label>
          <label>Octave
            <select id="drone-octave">
              <option value="1">1</option>
              <option value="2" selected>2</option>
              <option value="3">3</option>
            </select>
          </label>
          <button class="primary" id="drone-play" type="button">Play drone</button>
          <button id="tuner-stop" type="button">Stop tone</button>
        </div>
        <div class="row">
          <button id="tuner-click" type="button">Mini click off</button>
          <label>Click BPM <input id="tuner-bpm" type="range" min="30" max="260" value="90"> <span id="tuner-bpm-val">90</span></label>
        </div>
      </section>
    `,
  });
}

function toolsPage() {
  return layout({
    title: "BPM to Milliseconds Calculator & Polyrhythm Player | Smooth Groove",
    description:
      "Convert BPM to milliseconds and Hz for whole, half, quarter, eighth, sixteenth, dotted, and triplet notes, and play 3:2, 4:3, 5:4, or custom polyrhythms.",
    canonicalPath: "/tools/",
    current: "/tools/",
    extraHead: `<script type="module" src="${BASE}/js/tools.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">Tools</p>
        <h1>BPM math and polyrhythms</h1>
        <p class="lede">Delay times, LFO rates, and a two-voice polyrhythm player with a moving pulse.</p>
      </section>
      <section class="panel">
        <h2>BPM to milliseconds & Hz</h2>
        <label for="calc-bpm">BPM <span id="calc-bpm-val">120</span></label>
        <input id="calc-bpm" type="range" min="30" max="260" value="120">
        <table class="table">
          <thead><tr><th>Note</th><th>Milliseconds</th><th>Hz</th></tr></thead>
          <tbody id="calc-body"></tbody>
        </table>
      </section>
      <section class="panel">
        <h2>Polyrhythm visualizer</h2>
        <p class="muted" id="poly-label">3:2</p>
        <div class="row">
          <button type="button" data-ratio="3:2">3:2</button>
          <button type="button" data-ratio="4:3">4:3</button>
          <button type="button" data-ratio="5:4">5:4</button>
          <label>X <input id="poly-x" type="number" min="1" max="12" value="3"></label>
          <label>Y <input id="poly-y" type="number" min="1" max="12" value="2"></label>
          <button type="button" id="poly-apply">Custom</button>
        </div>
        <label>Cycle BPM <span id="poly-bpm-val">90</span></label>
        <input id="poly-bpm" type="range" min="30" max="260" value="90">
        <div class="poly-stage" id="poly-stage">
          <div class="poly-row a"></div>
          <div class="poly-row b"></div>
          <div class="playhead" id="poly-head"></div>
        </div>
        <p><button class="primary" id="poly-play" type="button">Play polyrhythm</button></p>
      </section>
    `,
  });
}

function notFoundPage() {
  return layout({
    title: "Page not found | Smooth Groove",
    description: "That Smooth Groove page is not in the practice room.",
    canonicalPath: "/404.html",
    current: "/",
    body: `<section class="hero"><h1>Page not found</h1><p><a href="${BASE}/">Back to the metronome</a></p></section>`,
  });
}

async function writePage(rel, html) {
  const file = path.join(out, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, html);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(path.join(root, "src/css"), path.join(out, "css"), { recursive: true });
await cp(path.join(root, "src/js"), path.join(out, "js"), { recursive: true });
await cp(path.join(root, "src/data"), path.join(out, "data"), { recursive: true });

await writePage("index.html", homePage());
await writePage("rudiments/index.html", libraryPage());
for (const lesson of allLessons) {
  await writePage(`rudiments/${lesson.slug}/index.html`, rudimentPage(lesson));
}
const groove1 = allLessons.find((lesson) => lesson.slug === "salsa-groove-1-cascara-2-3-son-clave");
await writePage("rudiments/latin-2-3-son-clave-tumbao/index.html", latinHub(groove1));
await writePage("grooves/index.html", groovesPage());
await writePage("bass-tuner/index.html", tunerPage());
await writePage("tools/index.html", toolsPage());
await writePage("404.html", notFoundPage());

const urls = [
  "/",
  "/rudiments/",
  "/rudiments/latin-2-3-son-clave-tumbao/",
  ...allLessons.map((lesson) => `/rudiments/${lesson.slug}/`),
  "/grooves/",
  "/bass-tuner/",
  "/tools/",
];
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map((item) => {
    const loc = item === "/" ? `${ORIGIN}/` : `${ORIGIN}${item}`;
    return `  <url><loc>${loc}</loc></url>`;
  })
  .join("\n")}
</urlset>
`;
await writeFile(path.join(out, "sitemap.xml"), sitemap);
await writeFile(
  path.join(out, "robots.txt"),
  `User-agent: *\nAllow: /\nSitemap: ${ORIGIN}/sitemap.xml\n`,
);
await writeFile(path.join(out, `${INDEXNOW_KEY}.txt`), `${INDEXNOW_KEY}\n`);
await writeFile(path.join(out, ".nojekyll"), "");
await writeFile(
  path.join(out, "favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#e0a325"/><circle cx="32" cy="32" r="10" fill="#1a1206"/></svg>`,
);
await writeFile(
  path.join(root, "out/urls.json"),
  JSON.stringify(urls.map((item) => (item === "/" ? `${ORIGIN}/` : `${ORIGIN}${item}`)), null, 2),
);

console.log(`Built ${urls.length} indexable pages into out/`);
