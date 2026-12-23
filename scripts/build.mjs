import { mkdir, readFile, writeFile, cp, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseRudiment } from "../src/js/parser.js";
import { AFFILIATE_RECOMMENDATIONS_ENABLED, AFFILIATE_IDS } from "../src/data/affiliate-config.js";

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
    ["/tools/bpm-finder/", "BPM finder"],
    ["/tools/drum-tuning/", "Drum tuning"],
    ["/tools/bass-fretboard/", "Fretboard"],
  ];
  return items
    .map(([href, label]) => {
      const currentAttr = current === href ? ' aria-current="page"' : "";
      return `<a href="${BASE}${href === "/" ? "/" : href}"${currentAttr}>${label}</a>`;
    })
    .join("");
}

function affiliateBox() {
  if (!AFFILIATE_RECOMMENDATIONS_ENABLED) return "";
  const idsReady = Object.values(AFFILIATE_IDS).some((value) => String(value).trim());
  if (!idsReady) return "";
  return `<aside class="gear-box" aria-label="Recommended practice gear">
    <p class="ad-label">Recommended Practice Gear · affiliate links</p>
    <p>These recommendations may earn Smooth Groove a commission. See the <a href="${BASE}/disclosure/">affiliate disclosure</a>.</p>
  </aside>`;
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
    ${affiliateBox()}
  </main>
  <footer class="footer">
    <div class="wrap">
      <p>Smooth Groove is a free, static practice room for metronome work, 21 drum rudiments, Latin clave and tumbao, bass tuning, and pocket grooves. Audio is synthesized in your browser.</p>
      <nav class="footer-links" aria-label="Site">
        <a href="${BASE}/">Home</a>
        <a href="${BASE}/about/">About</a>
        <a href="${BASE}/privacy/">Privacy</a>
        <a href="${BASE}/disclosure/">Disclosure</a>
        <a href="${BASE}/contact/">Contact</a>
        <a href="${ORIGIN}/sitemap.xml">Sitemap</a>
      </nav>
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
        <a class="card" href="${BASE}/tools/bpm-finder/"><strong>Song BPM finder</strong><span>Tap tempo, stability, and half-time or double-time.</span></a>
        <a class="card" href="${BASE}/tools/drum-tuning/"><strong>Drum tuning</strong><span>Jazz, rock, funk, R&amp;B, and metal pitch targets.</span></a>
        <a class="card" href="${BASE}/tools/bass-fretboard/"><strong>Bass fretboard</strong><span>Notes, scales, and a find-the-note quiz.</span></a>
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
      <section class="cards">
        <a class="card" href="${BASE}/tools/bpm-finder/"><strong>Tap tempo &amp; song BPM finder</strong><span>Spacebar or tap pad, rolling average, stability, half and double time.</span></a>
        <a class="card" href="${BASE}/tools/drum-tuning/"><strong>Drum tuning reference</strong><span>Snare, toms, and kick targets with batter and resonant tones.</span></a>
        <a class="card" href="${BASE}/tools/bass-fretboard/"><strong>Bass fretboard trainer</strong><span>4-string and 5-string notes, scales, and a quiz.</span></a>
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

function aboutPage() {
  return layout({
    title: "About Smooth Groove — Free Rhythm Practice Tools",
    description:
      "Smooth Groove is a free browser practice room for drummers, bass players, and rhythm-section musicians: metronome, rudiments, grooves, tuning, and fretboard tools.",
    canonicalPath: "/about/",
    current: "/about/",
    body: `
      <section class="hero">
        <p class="kicker">About</p>
        <h1>A free practice room for the rhythm section</h1>
        <p class="lede">Smooth Groove is for drummers, bass players, and anyone locking a pocket. The tools run in the browser. There is no account, download, or subscription.</p>
      </section>
      <section class="panel prose">
        <h2>Who it is for</h2>
        <p>Drummers can work rudiments, check a song tempo, and hear drum-tuning reference pitches. Bass players can tune, hold a key drone, mute a groove down to the kick, and learn the fretboard. Rhythm-section players can practice clave, cascara, and tumbao against the same clock.</p>
        <h2>How the tools work</h2>
        <p>Clicks, drums, bass notes, and drones are synthesized with the Web Audio API on your device. Timing uses an audio lookahead scheduler so the pulse stays steady. Pages are static files hosted on GitHub Pages. Practice audio is not uploaded.</p>
        <h2>What stays free</h2>
        <p>The metronome, rudiment library, jam grooves, tuners, and practice tools are free to use. If labeled affiliate recommendations are added later, they will sit below the tools and will be disclosed on the <a href="${BASE}/disclosure/">disclosure page</a>.</p>
      </section>
    `,
  });
}

function privacyPage() {
  return layout({
    title: "Privacy Policy | Smooth Groove",
    description:
      "Smooth Groove privacy policy: local browser storage, an aggregate pageview counter, and third-party advertising cookie opt-out information.",
    canonicalPath: "/privacy/",
    current: "/privacy/",
    body: `
      <section class="hero">
        <p class="kicker">Privacy</p>
        <h1>Privacy policy</h1>
        <p class="lede">Smooth Groove does not require an account and does not ask for your name, email, or payment details to use the practice tools.</p>
      </section>
      <section class="panel prose">
        <h2>Local browser storage</h2>
        <p>The site may store a small session flag in your browser so the same pageview is not counted twice during one visit. That flag stays on your device. Clearing site data removes it. Tempo and tool settings are kept only while the page is open unless your browser restores the page.</p>
        <h2>Aggregate pageview counter</h2>
        <p>On the public site, each page may send an anonymous hit to a public counter at abacus.jasoncameron.dev. The counter records aggregate visit totals for the site and for each page. It is not used to build a personal profile, and localhost previews do not send hits.</p>
        <h2>Hosting</h2>
        <p>The site is served by GitHub Pages. GitHub may process standard technical logs such as IP address and browser type as part of delivering the pages. See GitHub’s privacy statement for that processing.</p>
        <h2>Advertising and cookies</h2>
        <p>Smooth Groove may later show third-party ads, including Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on prior visits to this site or other sites. Google’s use of advertising cookies enables it and its partners to serve ads based on visits to this site and/or other sites on the internet.</p>
        <p>You may opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads">Google Ads Settings</a>. You can also opt out of some third-party vendors’ use of cookies for personalized advertising at <a href="https://www.aboutads.info/choices/">www.aboutads.info/choices</a> or <a href="https://www.youronlinechoices.eu/">Your Online Choices</a>. Browser controls can block or delete cookies. Ads are not loaded on the current site.</p>
        <h2>Contact</h2>
        <p>Privacy questions can be sent through the <a href="${BASE}/contact/">contact page</a>.</p>
      </section>
    `,
  });
}

function disclosurePage() {
  return layout({
    title: "Affiliate Disclosure | Smooth Groove",
    description:
      "FTC affiliate disclosure for Smooth Groove. Recommendation boxes stay off until Amazon Associates, Guitar Center, or Musician's Friend IDs are added.",
    canonicalPath: "/disclosure/",
    current: "/disclosure/",
    body: `
      <section class="hero">
        <p class="kicker">Disclosure</p>
        <h1>Affiliate disclosure</h1>
        <p class="lede">Smooth Groove may later recommend practice gear. If a link is an affiliate link, this page explains that relationship.</p>
      </section>
      <section class="panel prose">
        <h2>Current status</h2>
        <p>Affiliate recommendation boxes are turned off. The live site does not show placeholder product links, and no Amazon Associates, Guitar Center, or Musician’s Friend tracking IDs are installed yet.</p>
        <h2>If recommendations are enabled</h2>
        <p>Some links may be affiliate links. If you buy through those links, Smooth Groove may earn a commission at no extra cost to you. That commission does not change the price you pay. Recommendations, when shown, will be labeled “Recommended Practice Gear” and placed below the practice controls, not over them.</p>
        <h2>Programs this page is ready for</h2>
        <p>Amazon Associates, Guitar Center affiliate links, and Musician’s Friend affiliate links. As an Amazon Associate, Smooth Groove may earn from qualifying purchases once an Associates ID is added. Guitar Center and Musician’s Friend links will be identified the same way when those IDs are added.</p>
        <h2>Editorial independence</h2>
        <p>A commission does not decide which rudiment, groove, or tuning target a lesson uses. Practice tools remain free whether or not you use a recommendation.</p>
      </section>
    `,
  });
}

function contactPage() {
  return layout({
    title: "Contact & Feedback | Smooth Groove",
    description:
      "Send Smooth Groove feedback through the public GitHub repository. No personal email address or phone number is published on this site.",
    canonicalPath: "/contact/",
    current: "/contact/",
    body: `
      <section class="hero">
        <p class="kicker">Contact</p>
        <h1>Contact and feedback</h1>
        <p class="lede">Use the public repository for bug reports, lesson corrections, and tool requests. This site does not publish a personal email address or phone number.</p>
      </section>
      <section class="panel prose">
        <h2>GitHub</h2>
        <p>Open an issue at <a href="https://github.com/jadentrig/smooth-groove/issues">github.com/jadentrig/smooth-groove/issues</a>. Include the page URL and what you expected the tool to do.</p>
        <h2>What to include</h2>
        <p>For a timing or audio problem, note the browser, the BPM, and whether headphones or speakers were in use. For a rudiment page, name the lesson and the bar that looks wrong.</p>
        <p>Please do not send passwords, payment details, or private recordings through a public issue.</p>
      </section>
    `,
  });
}

function bpmFinderPage() {
  return layout({
    title: "Tap Tempo & Song BPM Finder | Smooth Groove",
    description:
      "Find a song tempo by tapping. Spacebar and a large tap button, rolling average BPM, stability indicator, half-time and double-time, and a link into the metronome.",
    canonicalPath: "/tools/bpm-finder/",
    current: "/tools/bpm-finder/",
    extraHead: `<script type="module" src="${BASE}/js/bpm-finder.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">BPM finder</p>
        <h1>Tap tempo and song BPM finder</h1>
        <p class="lede">Tap along with a song. The readout uses a rolling average of your recent taps, then shows half-time and double-time.</p>
      </section>
      <section class="panel stack">
        <div class="bpm-readout"><span id="finder-bpm">—</span><small>BPM</small></div>
        <button class="tap-pad" id="finder-tap" type="button">Tap</button>
        <p class="muted">Press Space, or tap the button. A pause longer than 2 seconds starts a new count.</p>
        <p id="finder-stability" data-level="wait">Tap the pad or press Space</p>
        <p class="muted" id="finder-count">0 taps</p>
        <div class="stat-row">
          <div class="stat"><span class="muted">Half-time</span><strong id="finder-half">—</strong></div>
          <div class="stat"><span class="muted">Tapped tempo</span><strong id="finder-bpm-copy">rolling</strong></div>
          <div class="stat"><span class="muted">Double-time</span><strong id="finder-double">—</strong></div>
        </div>
        <div class="row">
          <a class="btn primary" id="finder-open" aria-disabled="true">Open in Metronome</a>
          <button id="finder-reset" type="button">Reset</button>
        </div>
      </section>
    `,
  });
}

function drumTuningPage() {
  return layout({
    title: "Drum Tuning Reference — Jazz, Rock, Funk, R&B, Metal | Smooth Groove",
    description:
      "Interactive drum tuning reference for snare, rack tom, floor tom, and kick. Hear batter and resonant pitches for jazz, rock, funk, R&B, and metal.",
    canonicalPath: "/tools/drum-tuning/",
    current: "/tools/drum-tuning/",
    extraHead: `<script type="module" src="${BASE}/js/drum-tuning.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">Drum tuning</p>
        <h1>Drum tuning reference</h1>
        <p class="lede">Starting pitch targets for snare, rack tom, floor tom, and kick. Play the batter or resonant reference tone, then match the drum by ear.</p>
      </section>
      <section class="panel">
        <label for="tuning-style">Style
          <select id="tuning-style">
            <option value="jazz">Jazz</option>
            <option value="rock" selected>Rock</option>
            <option value="funk">Funk</option>
            <option value="rnb">R&amp;B</option>
            <option value="metal">Metal</option>
          </select>
        </label>
        <p class="muted" id="tuning-now">Choose a head to hear its reference pitch.</p>
        <table class="table">
          <thead><tr><th>Drum</th><th>Batter</th><th></th><th>Resonant</th><th></th></tr></thead>
          <tbody id="tuning-body"></tbody>
        </table>
        <p class="muted">These are practice starting points. Drum size, head choice, and the room still decide the final pitch.</p>
      </section>
    `,
  });
}

function fretboardPage() {
  return layout({
    title: "Bass Fretboard Note Trainer — 4-String & 5-String | Smooth Groove",
    description:
      "Interactive bass fretboard trainer for 4-string EADG and 5-string BEADG. Highlight notes and scales from frets 0 to 12, hear plucked tones, and use find-the-note quiz mode.",
    canonicalPath: "/tools/bass-fretboard/",
    current: "/tools/bass-fretboard/",
    extraHead: `<script type="module" src="${BASE}/js/bass-fretboard.js"></script>`,
    body: `
      <section class="hero">
        <p class="kicker">Bass fretboard</p>
        <h1>Bass fretboard note trainer</h1>
        <p class="lede">Highlight a note or a scale across frets 0–12. Click a fret to hear a plucked bass tone, or switch on Find the Note.</p>
      </section>
      <section class="panel stack">
        <div class="row">
          <label>Bass
            <select id="bass-strings">
              <option value="4">4-string E A D G</option>
              <option value="5">5-string B E A D G</option>
            </select>
          </label>
          <label>Root <select id="scale-root"></select></label>
          <label>Scale
            <select id="scale-type">
              <option value="pentatonic">Pentatonic</option>
              <option value="major">Major</option>
              <option value="minor">Minor</option>
              <option value="blues">Blues</option>
              <option value="dorian">Dorian</option>
            </select>
          </label>
          <label>Note
            <select id="note-find">
              <option value="">Scale view</option>
            </select>
          </label>
          <button id="quiz-toggle" type="button" aria-pressed="false">Find the Note</button>
        </div>
        <div id="quiz-panel" hidden>
          <p id="quiz-prompt"></p>
          <p class="muted" id="quiz-status"></p>
        </div>
        <p class="muted" id="fret-now">Click a fret to hear the note.</p>
        <p class="muted">On a narrow screen, scroll the fretboard sideways to reach fret 12.</p>
        <div class="fretboard" id="fretboard"></div>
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
await writePage("tools/bpm-finder/index.html", bpmFinderPage());
await writePage("tools/drum-tuning/index.html", drumTuningPage());
await writePage("tools/bass-fretboard/index.html", fretboardPage());
await writePage("about/index.html", aboutPage());
await writePage("privacy/index.html", privacyPage());
await writePage("disclosure/index.html", disclosurePage());
await writePage("contact/index.html", contactPage());
await writePage("404.html", notFoundPage());

const urls = [
  "/",
  "/rudiments/",
  "/rudiments/latin-2-3-son-clave-tumbao/",
  ...allLessons.map((lesson) => `/rudiments/${lesson.slug}/`),
  "/grooves/",
  "/bass-tuner/",
  "/tools/",
  "/tools/bpm-finder/",
  "/tools/drum-tuning/",
  "/tools/bass-fretboard/",
  "/about/",
  "/privacy/",
  "/disclosure/",
  "/contact/",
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
