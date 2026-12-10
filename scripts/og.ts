// Render the share preview images: one per study per language, plus one per language for the site itself.
// Each card is laid out at 600×315 CSS pixels and captured at 2×, so the PNG is 1200×630 and the kit's own type and
// control sizes land at the size a feed shows them. One headless Chrome for the whole run, driven over the DevTools
// protocol; the browser, its throwaway profile and every helper process go away even when a render throws.
// An image whose ingredients (its markup, the template and the kit's CSS) hash to what src/assets/og/manifest.json
// already records is left alone, so a run with nothing to do starts no browser at all.
// Usage: npm run og [-- --force] [-- <lang>[/<study-id>]]   (CHROME_EXE overrides the Chrome path)
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Direction } from '../src/directions.ts';
import { html, raw, type Html } from '../src/html.ts';
import { ENABLED_LOCALES, type Locale } from '../src/locales.ts';
import { loadUpstream, type Grade, type Study } from '../src/model.ts';
import { SITE_ORIGIN } from '../src/site.ts';
import { loadUi, type T } from '../src/ui.ts';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const CHROME = process.env.CHROME_EXE ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const OUT = 'src/assets/og';
const MANIFEST = join(OUT, 'manifest.json');
// The card's own size, and the factor the capture multiplies it by: 600 × 315 at 2× is the 1200 × 630 Open Graph size.
const CARD = { width: 600, height: 315 };
const SCALE = 2;
// docs/redesign/ROUND2.md gives every preview image this budget.
const MAX_BYTES = 120 * 1024;
// The kit's stylesheets. xxd.css carries the tokens too; tokens.css comes first so a token is never missing.
const KIT = ['vendor/xxd/tokens.css', 'vendor/xxd/xxd.css'];
const HOST = new URL(SITE_ORIGIN).host;

// Both mirror src/pages.ts, so a preview card reads like the card on the site.
const DIRECTION_TONE: Record<Direction, string | null> = { helps: null, harms: 'danger', 'no-effect': null, mixed: 'warning' };
const STRENGTH: Record<Grade, number> = { A: 4, B: 3, C: 2, D: 1 };

// How the fit pass may size the hero (px) and how many lines the answer may take.
const HERO = { max: 40, min: 22, lines: 3 };
// The site's own name carries its card alone, so it starts larger.
const BRAND_HERO = 72;
const ANSWER = { max: 4, start: 3, min: 2 };

// Colours, fonts and spacing come from the kit's tokens, as on the site. Sizes the fit pass decides are written as
// ratios instead, so there is no second token to keep in step with them.
const CSS = `
html, body { margin: 0; padding: 0; }
/* The capture is one still frame, so nothing may be mid-transition. */
*, *::before, *::after { transition: none !important; animation: none !important; }

.og {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  width: ${CARD.width}px;
  height: ${CARD.height}px;
  padding: var(--space-5) var(--space-8);
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);
}

/* No item may shrink below its text: a card that cannot fit has to overflow, which is what the fit pass measures. */
.og > * { flex: none; margin: 0; }

/* Space left over falls between what the card says and who said it, so the foot and the brand sit on the floor. */
.og [data-fit] { margin-bottom: auto; }

.og__eyebrow {
  color: var(--muted);
  font: var(--weight-medium) var(--text-sm) / var(--leading-sm) var(--font-body);
}

/* The question is the hero, in the face and weight of a study page's title. The fit pass sets the size it ends up
   with, somewhere between ${HERO.min} and ${HERO.max} px; the token below is what it falls back to. */
.og__q {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${HERO.lines};
  line-clamp: ${HERO.lines};
  overflow: hidden;
  font: var(--weight-title) var(--text-display) / 1.22 var(--font-title);
  letter-spacing: var(--tracking-title);
  text-wrap: pretty;
}

/* The site's own name is one line, never two, and its block sits in the middle of the card. */
.og__q--brand {
  -webkit-line-clamp: 1;
  line-clamp: 1;
  margin-top: auto;
}

.og__a {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: ${ANSWER.start};
  line-clamp: ${ANSWER.start};
  overflow: hidden;
  font-size: var(--text-lg);
  line-height: 1.45;
}

.og__a--lead {
  color: var(--muted);
  font-size: var(--text-xxl);
}

.og__a--title {
  font-size: var(--text-xl);
}

.og__foot {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding-top: var(--space-1);
}

/* Four short bars and a plain label, as .strength does in src/assets/site.css. The kit's segmented meter rounds the
   fill down to whole bars, so a grade's share of four is all it needs. */
.og__strength {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--muted);
  font: var(--weight-medium) var(--text-xs) / var(--leading-xs) var(--font-body);
  white-space: nowrap;
}

.og__bars {
  --segments: 4;
  flex: none;
  width: calc(var(--space-3) * 4 - var(--space-0-5));
}

.og__bars > .xxd-meter__track,
.og__bars .xxd-meter__fill {
  display: block;
}

[dir='rtl'] .og__bars .xxd-meter__fill {
  transform-origin: right center;
}

.og__brand {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--space-3);
  padding-top: var(--space-2);
  border-top: 1px solid var(--line);
  font-size: var(--text-sm);
  line-height: var(--leading-sm);
}

.og__name {
  font-weight: var(--weight-strong);
}

.og__url {
  color: var(--muted);
}
`;

// Fills the card, then fits it. The question is the hero, so it takes the largest size that still keeps it to
// HERO.lines and leaves the card room; the answer then takes the lines left over. Heights are measured from the
// children's own boxes, because a clamped -webkit-box reports scrollHeight past its text. Returns what it settled on.
const FIT = `
window.og = function (spec) {
  var root = document.documentElement;
  root.lang = spec.lang;
  root.dir = spec.dir;
  var card = document.getElementById('card');
  card.innerHTML = spec.markup;
  var style = getComputedStyle(card);
  var room = card.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  var gap = parseFloat(style.rowGap) || 0;
  // How much height is left over once every row has the space it asks for.
  var free = function () {
    var kids = [].slice.call(card.children);
    var used = kids.reduce(function (n, el) { return n + el.offsetHeight; }, 0) + gap * (kids.length - 1);
    return room - used;
  };
  // How many lines the text really wants, clipped ones included: clipping is painted, not laid out. A line holds one
  // rect per run, and Arabic with Latin numerals in it is several runs, so rects that start at the same height are
  // one line.
  var lines = function (el) {
    var step = parseFloat(getComputedStyle(el).lineHeight) * 0.6;
    var range = document.createRange();
    range.selectNodeContents(el);
    var tops = [];
    var rects = range.getClientRects();
    for (var i = 0; i < rects.length; i++) {
      var top = rects[i].top;
      if (!rects[i].height) continue;
      var known = tops.some(function (seen) { return Math.abs(seen - top) < step; });
      if (!known) tops.push(top);
    }
    return tops.length || 1;
  };
  var q = card.querySelector('.og__q');
  var a = card.querySelector('[data-fit]');
  if (a) a.style.webkitLineClamp = ${ANSWER.start};
  var hero = Number(q.dataset.max) || ${HERO.max};
  var limit = Number(getComputedStyle(q).webkitLineClamp) || ${HERO.lines};
  for (; hero >= ${HERO.min}; hero--) {
    q.style.fontSize = hero + 'px';
    if (lines(q) <= limit && free() >= 0) break;
  }
  hero = Math.max(hero, ${HERO.min});
  var kept = ${ANSWER.start};
  if (a) {
    var one = a.offsetHeight / kept;
    if (free() >= one && lines(a) > kept) { kept = ${ANSWER.max}; a.style.webkitLineClamp = kept; }
    while (kept > ${ANSWER.min} && free() < 0) { kept -= 1; a.style.webkitLineClamp = kept; }
  }
  return {
    hero: hero,
    lines: a ? kept : 0,
    clipped: [lines(q) > limit ? 'question' : '', a && lines(a) > kept ? 'answer' : ''].filter(Boolean).join(' and '),
    overflow: Math.max(0, -free()),
  };
};
`;

const page = (css: string) => `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
${KIT.map((file) => `<link rel="stylesheet" href="${file.split('/').pop()}">`).join('\n')}
<style>${css}</style>
</head>
<body class="xxd-page">
<div class="og" id="card"></div>
<script>${FIT}</script>
</body>
</html>
`;

const badge = (label: string, tone: string | null) => html`<span class="xxd-badge"${tone ? raw(` data-tone="${tone}"`) : null}>${label}</span>`;

const strength = (t: T, grade: Grade) =>
  html`<span class="og__strength"><span class="xxd-meter og__bars" data-segments style="--value: ${STRENGTH[grade] / 4}"><span class="xxd-meter__track"><span class="xxd-meter__fill"></span></span></span>${t(`strength.${grade}` as const)}</span>`;

// The study card: the topic, the question as the hero, the one-sentence answer, which way the evidence points and how
// strong it is, and who says so.
function studyCard(t: T, locale: Locale, s: Study): Html {
  const e = s.explain[locale.code];
  return html`<p class="og__eyebrow">${t(`topic.${s.topic}` as const)}</p>
<h1 class="og__q">${e.question}</h1>
<p class="og__a" data-fit>${e.answer}</p>
<p class="og__foot">${badge(t(`direction.${s.direction}` as const), DIRECTION_TONE[s.direction])}${strength(t, s.grade)}</p>
<p class="og__brand"><span class="og__name">${t('site.name')}</span><span class="og__url">${HOST}</span></p>`;
}

// The site card: the name, what the site is, and the question the home page opens with.
function siteCard(t: T, count: number): Html {
  return html`<h1 class="og__q og__q--brand" data-max="${BRAND_HERO}">${t('site.name')}</h1>
<p class="og__a og__a--lead">${t('site.tagline', { count })}</p>
<p class="og__a og__a--title" data-fit>${t('home.title')}</p>
<p class="og__brand"><span class="og__url">${HOST}</span></p>`;
}

type Shot = { file: string; lang: string; dir: 'ltr' | 'rtl'; markup: string };

function shots(): Shot[] {
  const up = loadUpstream();
  const out: Shot[] = [];
  for (const locale of ENABLED_LOCALES) {
    const t = loadUi(locale);
    const of = (file: string, card: Html): Shot => ({ file, lang: locale.htmlLang, dir: locale.dir, markup: card.value });
    out.push(of(`${locale.code}.png`, siteCard(t, up.studies.length)));
    for (const s of up.studies) out.push(of(`${locale.code}/${s.id}.png`, studyCard(t, locale, s)));
  }
  return out;
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 32);

// Everything that decides the pixels but the browser itself: the template, the kit's CSS and the capture size.
const recipe = sha(JSON.stringify([page(CSS), KIT.map((f) => readFileSync(f, 'utf8')), CARD, SCALE]));
const want = (shot: Shot) => sha(JSON.stringify([recipe, shot.lang, shot.dir, shot.markup]));

function readManifest(): Record<string, string> {
  if (!existsSync(MANIFEST)) return {};
  const parsed = JSON.parse(readFileSync(MANIFEST, 'utf8')) as { files?: Record<string, string> };
  return parsed.files ?? {};
}

function writeManifest(files: Record<string, string>): void {
  const manifest = {
    note: "Written by scripts/og.ts. Each value hashes the markup, template and kit CSS the image was rendered from, so a run re-renders only what changed.",
    size: `${CARD.width * SCALE}x${CARD.height * SCALE}`,
    files: Object.fromEntries(Object.keys(files).sort().map((k) => [k, files[k] as string])),
  };
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
}

const pngFiles = (dir: string): string[] =>
  !existsSync(dir)
    ? []
    : readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? pngFiles(join(dir, e.name)) : e.name.endsWith('.png') ? [relative(OUT, join(dir, e.name))] : [],
      );

// A PNG says its own size in the first chunk, so every file can be held to 1200×630 without a decoder.
const pngSize = (png: Buffer) => `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;

const children: ChildProcess[] = [];
// The run's own scratch folder: the template, the kit's CSS and Chrome's profile. It goes however the run ends.
let scratch = '';
const stopAll = () => {
  for (const child of children) {
    // Each child is spawned detached, so its pid is its process group: killing the group takes Chrome's helpers too.
    if (child.exitCode === null && child.pid) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {}
    }
  }
};
// Chrome holds its profile open until it is gone, so the folder waits for it; a run that dies mid-render takes it
// with it here.
const cleanUp = () => {
  stopAll();
  try {
    if (scratch) rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  } catch {}
};
process.on('exit', cleanUp);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => process.exit(1));

const waitFor = async <V>(what: string, probe: () => V | undefined, ms = 15000): Promise<V> => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    const value = probe();
    if (value !== undefined) return value;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`timed out waiting for ${what}`);
};

type Fit = { hero: number; lines: number; clipped: string; overflow: number };

async function main() {
  const force = process.argv.includes('--force');
  const only = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const every = shots();
  const wanted = new Map(every.map((s) => [s.file, want(s)]));
  const manifest = readManifest();
  // Images for a study, or a language, the site no longer has.
  const stale = pngFiles(OUT).filter((file) => !wanted.has(file));
  for (const file of stale) unlinkSync(join(OUT, file));
  for (const file of Object.keys(manifest)) if (!wanted.has(file)) delete manifest[file];

  const all = only ? every.filter((s) => s.file.startsWith(only)) : every;
  if (!all.length) throw new Error(`"${only}" matches no image`);
  const todo = all.filter((s) => force || manifest[s.file] !== wanted.get(s.file) || !existsSync(join(OUT, s.file)));

  const started = Date.now();
  const problems: string[] = [];
  if (todo.length) await render(todo, manifest, wanted, problems);
  for (const dir of readdirSync(OUT, { withFileTypes: true })) {
    const at = join(OUT, dir.name);
    if (dir.isDirectory() && !readdirSync(at).length) rmSync(at, { recursive: true });
  }
  const sizes = every.filter((s) => existsSync(join(OUT, s.file))).map((s) => ({ file: s.file, bytes: readFileSync(join(OUT, s.file)).length }));
  const biggest = sizes.toSorted((a, b) => b.bytes - a.bytes)[0];
  const total = sizes.reduce((n, s) => n + s.bytes, 0);
  const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;

  writeManifest(manifest);
  console.log(
    `${sizes.length} images in ${OUT}/: rendered ${todo.length - problems.length}, skipped ${all.length - todo.length}` +
      `${stale.length ? `, removed ${stale.length}` : ''} in ${((Date.now() - started) / 1000).toFixed(1)}s`,
  );
  if (biggest) console.log(`largest ${biggest.file} ${kb(biggest.bytes)}, total ${kb(total)}, budget ${kb(MAX_BYTES)} each`);
  if (problems.length) {
    console.error(`\n${problems.length} image(s) are not right, so they stay out of the manifest and the next run retries them:`);
    for (const p of problems) console.error(`  ${p}`);
    process.exit(1);
  }
}

async function render(todo: Shot[], manifest: Record<string, string>, wanted: Map<string, string>, problems: string[]) {
  // The page and the kit's CSS beside it, so a file:// page can load the stylesheets as a browser would.
  const dir = (scratch = mkdtempSync(join(tmpdir(), 'healthy-og-')));
  const profile = join(dir, 'profile');
  writeFileSync(join(dir, 'og.html'), page(CSS));
  for (const file of KIT) writeFileSync(join(dir, file.split('/').pop() as string), readFileSync(file));

  const chrome = spawn(
    CHROME,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      'about:blank',
    ],
    { detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  children.push(chrome);
  const port = await waitFor('Chrome DevTools port', () => {
    const file = join(profile, 'DevToolsActivePort');
    return existsSync(file) ? readFileSync(file, 'utf8').split('\n')[0] || undefined : undefined;
  });
  console.log(`headless Chrome pid ${chrome.pid} on port ${port}, profile ${profile}`);

  const target = (await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json()) as { webSocketDebuggerUrl: string };
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('could not open the DevTools socket'));
  });
  let nextId = 0;
  const pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  const waiters: { method: string; resolve: () => void }[] = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(String(event.data)) as { id?: number; method?: string; error?: { message: string }; result?: unknown };
    if (msg.id !== undefined) {
      const p = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) p?.reject(new Error(msg.error.message));
      else p?.resolve(msg.result);
    } else {
      for (const w of waiters.filter((w) => w.method === msg.method)) {
        waiters.splice(waiters.indexOf(w), 1);
        w.resolve();
      }
    }
  };
  const send = (method: string, params: object = {}): Promise<any> =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => reject(new Error(`${method} timed out`)), 30000);
      pending.set(id, { resolve: (v) => (clearTimeout(timer), resolve(v)), reject: (e) => (clearTimeout(timer), reject(e)) });
      ws.send(JSON.stringify({ id, method, params }));
    });
  const next = (method: string) =>
    Promise.race([
      new Promise<void>((resolve) => waiters.push({ method, resolve })),
      new Promise<void>((_, reject) => setTimeout(() => reject(new Error(`no ${method} within 30s`)), 30000)),
    ]);
  const evaluate = async (expression: string) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { ...CARD, deviceScaleFactor: SCALE, mobile: false });
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-color-scheme', value: 'light' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  });
  const loaded = next('Page.loadEventFired');
  await send('Page.navigate', { url: `file://${join(dir, 'og.html')}` });
  await loaded;
  await evaluate('document.fonts.ready.then(() => true)');

  for (const shot of todo) {
    const fit = (await evaluate(`og(${JSON.stringify({ lang: shot.lang, dir: shot.dir, markup: shot.markup })})`)) as Fit;
    // The clip is in CSS pixels and the device scale factor already doubles them, so the clip keeps scale 1.
    const clip = { ...CARD, x: 0, y: 0, scale: 1 };
    const png = Buffer.from((await send('Page.captureScreenshot', { format: 'png', clip, captureBeyondViewport: false })).data, 'base64');
    const size = pngSize(png);
    const at = join(OUT, shot.file);
    mkdirSync(dirname(at), { recursive: true });
    writeFileSync(at, png);
    const wrong =
      size !== `${CARD.width * SCALE}x${CARD.height * SCALE}`
        ? `is ${size}, not ${CARD.width * SCALE}×${CARD.height * SCALE}`
        : png.length > MAX_BYTES
          ? `is ${(png.length / 1024).toFixed(1)} KB, over the ${MAX_BYTES / 1024} KB budget`
          : fit.overflow > 1
            ? `overflows its card by ${fit.overflow}px, so text is cut off`
            : '';
    if (wrong) problems.push(`${shot.file} ${wrong}`);
    else manifest[shot.file] = wanted.get(shot.file) as string;
    const notes = [`hero ${fit.hero}px`, fit.lines ? `answer ${fit.lines} lines` : '', fit.clipped.trim() ? `ellipsis: ${fit.clipped.trim()}` : ''];
    console.log(`${shot.file}  ${size}  ${(png.length / 1024).toFixed(1)} KB  ${notes.filter(Boolean).join(', ')}`);
  }

  ws.close();
  stopAll();
  await waitFor('Chrome to exit', () => (children.every((c) => c.exitCode !== null || c.signalCode !== null) ? true : undefined));
  cleanUp();
  scratch = '';
  console.log('stopped Chrome');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
