// Check the content model and the built site in dist/. Run after `npm run build`. Exits 1 on any problem.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DIRECTIONS } from '../src/directions.ts';
import { EXPLAIN_STAGE, type Explainer } from '../src/explain.ts';
import { FINGERPRINT_FILE, readFingerprints } from '../src/fingerprint.ts';
import { escape } from '../src/html.ts';
import { ENABLED_LOCALES } from '../src/locales.ts';
import { loadUpstream, MYTH_VERDICTS } from '../src/model.ts';
import { outFile, UNINDEXED_PAGES } from '../src/pages.ts';
import { SEARCH_ALIASES, SEARCH_PROBES } from '../src/search-terms.ts';
import { SITE_ORIGIN } from '../src/site.ts';
import { loadUi } from '../src/ui.ts';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const problems: string[] = [];
const up = loadUpstream();
const REQUIRED = ['title', 'summary', 'takeaway', 'finding'] as const;
const explainText = (e: Explainer) => [e.question, e.answer, ...e.why, e.caution, ...(e.myth === null ? [] : [e.myth])];

const isPlaceholder = (text: string) => text.startsWith('TODO');
for (const locale of ENABLED_LOCALES) {
  try {
    loadUi(locale);
  } catch (e) {
    problems.push((e as Error).message);
  }
  // Untranslated interface text is written as "TODO " + the English text, so it cannot ship.
  const strings = JSON.parse(readFileSync(`src/ui/${locale.code}.json`, 'utf8')) as Record<string, string>;
  for (const [key, value] of Object.entries(strings)) {
    if (isPlaceholder(value)) problems.push(`${locale.code}: src/ui has a placeholder for ${key}`);
  }
  for (const s of up.studies) {
    for (const field of REQUIRED) {
      if (!s.text[locale.code][field].trim()) problems.push(`${locale.code}: study ${s.id} has an empty ${field}`);
    }
    const e = s.explain[locale.code];
    if (explainText(e).some(isPlaceholder)) {
      problems.push(`${locale.code}: content/explain has a placeholder for ${s.id}`);
    }
  }
}
// The myths page says these claims all come from the original guide.
for (const s of up.studies) {
  if (MYTH_VERDICTS.includes(s.verdict) && s.origin !== 'original') problems.push(`study ${s.id} is on the myths page but was added in review`);
}

// The site-written layers must have been checked against each record as upstream has it now.
const checked = readFingerprints();
for (const id of Object.keys(checked)) {
  if (!up.studies.some((s) => s.id === id)) problems.push(`${FINGERPRINT_FILE} names "${id}", which upstream no longer has`);
}
const stale = up.studies.filter((s) => checked[s.id] !== s.fingerprint).map((s) => s.id);
if (stale.length) {
  problems.push(
    `upstream changed ${stale.length} records since this site's direction, kind, topic and explanations were checked against them: ${stale.join(', ')}. ` +
      'See what changed with `git diff -- data/upstream` (or `git log -p -- data/upstream`), update src/directions.ts, src/explain.ts, ' +
      `TOPIC_OVERRIDES in src/model.ts and content/explain/*.json to fit, then run \`npm run mark-checked -- ${stale.join(' ')}\``,
  );
}

if (!existsSync('dist')) {
  console.error('dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}
const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const files = new Set(walk('dist').map((f) => relative('dist', f)));
const pages = [...files].filter((f) => f.endsWith('.html')).sort();
const fileFor = (urlPath: string) => (urlPath === '' || urlPath.endsWith('/') ? `${urlPath}index.html` : urlPath);
// Cloudflare serves the nearest 404.html at any missing URL, so these are never indexed and link only root-absolute.
const NOT_FOUND = ['404.html', ...ENABLED_LOCALES.map((l) => `${l.code}/404.html`)];
const isNotFound = (file: string) => file === '404.html' || file.endsWith('/404.html');
// Pages with their own URL that search engines must not index, such as the reader's saved list.
const UNINDEXED = new Set(ENABLED_LOCALES.flatMap((l) => UNINDEXED_PAGES.map((page) => outFile(l.code, page))));
for (const file of UNINDEXED) if (!files.has(file)) problems.push(`dist/${file} is missing`);
for (const file of [...NOT_FOUND, 'sitemap.xml', 'robots.txt']) if (!files.has(file)) problems.push(`dist/${file} is missing`);
const distText = (file: string) => (files.has(file) ? readFileSync(join('dist', file), 'utf8') : '');

// The sitemap lists every indexable page and the root once, each with the alternates its own <head> names.
const sitemap = new Map<string, string>();
for (const m of distText('sitemap.xml').matchAll(/<url>([\s\S]*?)<\/url>/g)) {
  const body = m[1] as string;
  const loc = /<loc>([^<]*)<\/loc>/.exec(body)?.[1] ?? '';
  if (sitemap.has(loc)) problems.push(`dist/sitemap.xml lists ${loc} twice`);
  sitemap.set(loc, [...body.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((a) => `${a[1]} ${a[2]}`).sort().join('\n'));
}
const notInSitemap = new Set(sitemap.keys());
const sitemapLine = `Sitemap: ${SITE_ORIGIN}/sitemap.xml`;
if (!distText('robots.txt').split('\n').includes(sitemapLine)) problems.push(`dist/robots.txt has no "${sitemapLine}" line`);

let links = 0;
let notFoundLinks = 0;
let ogPages = 0;
let ldBlocks = 0;
let crumbItems = 0;
type Node = Record<string, unknown>;
const graphs = new Map<string, Node[]>();
const titles = new Map<string, string>();
for (const file of pages) {
  const text = readFileSync(join('dist', file), 'utf8');
  const urlPath = file.replace(/index\.html$/, '');
  const at = `dist/${file}`;
  const notFound = isNotFound(file);

  for (const m of text.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const ref = (m[1] as string).replaceAll('&amp;', '&');
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref)) continue;
    links++;
    if (notFound) {
      notFoundLinks++;
      if (!ref.startsWith('/')) problems.push(`${at}: link "${ref}" is not root-absolute`);
    }
    const target = decodeURIComponent(new URL(ref, `https://site.invalid/${urlPath}`).pathname.slice(1));
    if (!files.has(fileFor(target))) problems.push(`${at}: link "${ref}" points to missing ${fileFor(target)}`);
  }

  for (const m of text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    ldBlocks++;
    let graph: unknown;
    try {
      graph = (JSON.parse(m[1] as string) as Node)['@graph'];
    } catch (e) {
      problems.push(`${at}: JSON-LD does not parse: ${(e as Error).message}`);
      continue;
    }
    if (!Array.isArray(graph)) {
      problems.push(`${at}: JSON-LD has no @graph array`);
      continue;
    }
    graphs.set(file, [...(graphs.get(file) ?? []), ...(graph as Node[])]);
  }
  for (const node of (graphs.get(file) ?? []).filter((n) => n['@type'] === 'BreadcrumbList')) {
    for (const item of node.itemListElement as { item: string }[]) {
      crumbItems++;
      if (!item.item.startsWith(`${SITE_ORIGIN}/`) || !files.has(fileFor(item.item.slice(SITE_ORIGIN.length + 1)))) {
        problems.push(`${at}: BreadcrumbList item ${item.item} points to no page in dist/`);
      }
    }
  }

  const h1s = text.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1s !== 1) problems.push(`${at}: ${h1s} <h1> elements, expected 1`);

  const locale = ENABLED_LOCALES.find((l) => urlPath.startsWith(`${l.code}/`));
  const tag = /<html lang="([^"]+)" dir="([^"]+)">/.exec(text);
  if (!tag) problems.push(`${at}: no <html lang dir>`);
  else if (locale && (tag[1] !== locale.htmlLang || tag[2] !== locale.dir)) {
    problems.push(`${at}: <html lang="${tag[1]}" dir="${tag[2]}">, expected lang="${locale.htmlLang}" dir="${locale.dir}"`);
  }

  const title = /<title>([^<]*)<\/title>/.exec(text)?.[1]?.trim();
  if (!title) problems.push(`${at}: empty or missing <title>`);
  const description = /<meta name="description" content="([^"]+)">/.exec(text)?.[1];
  if (!description) problems.push(`${at}: empty or missing meta description`);

  if (notFound || UNINDEXED.has(file)) {
    if (!text.includes('<meta name="robots" content="noindex">')) problems.push(`${at}: no robots noindex meta`);
    for (const [what, pattern] of [
      ['a canonical', /<link rel="canonical"/],
      ['an hreflang alternate', /<link rel="alternate" hreflang=/],
      ['an Open Graph tag', /<meta property="og:/],
      ['JSON-LD', /<script type="application\/ld\+json">/],
    ] as const) {
      if (pattern.test(text)) problems.push(`${at}: has ${what}`);
    }
    continue;
  }
  if (title && titles.has(title)) problems.push(`${at}: same <title> as dist/${titles.get(title)}`);
  else if (title) titles.set(title, file);

  const canonicals = [...text.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map((c) => c[1]);
  if (canonicals.length !== 1 || canonicals[0] !== `${SITE_ORIGIN}/${urlPath}`) {
    problems.push(`${at}: canonical ${JSON.stringify(canonicals)}, expected ["${SITE_ORIGIN}/${urlPath}"]`);
  }

  // Link previews show the same title and description as search results.
  const og = (name: string) => new RegExp(`<meta property="og:${name}" content="([^"]*)">`).exec(text)?.[1];
  if (og('url') !== canonicals[0]) problems.push(`${at}: og:url ${og('url')} is not its canonical ${canonicals[0]}`);
  if (!og('title') || og('title') !== title) problems.push(`${at}: og:title "${og('title')}" is not its <title>`);
  if (!og('description') || og('description') !== description) problems.push(`${at}: og:description is not its meta description`);
  ogPages++;

  const alternateLinks = [...text.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)];
  const alternates = new Map(alternateLinks.map((a) => [a[1] as string, a[2] as string]));
  const url = `${SITE_ORIGIN}/${urlPath}`;
  const listed = sitemap.get(url);
  if (listed === undefined) problems.push(`${at}: not in dist/sitemap.xml`);
  else if (listed !== alternateLinks.map((a) => `${a[1]} ${a[2]}`).sort().join('\n')) problems.push(`${at}: its alternates in dist/sitemap.xml differ from its hreflang links`);
  notInSitemap.delete(url);
  for (const l of ENABLED_LOCALES) {
    const href = alternates.get(l.htmlLang);
    if (!href) {
      problems.push(`${at}: no hreflang="${l.htmlLang}" alternate`);
      continue;
    }
    if (!href.startsWith(`${SITE_ORIGIN}/`) || !files.has(fileFor(href.slice(SITE_ORIGIN.length + 1)))) {
      problems.push(`${at}: hreflang="${l.htmlLang}" points to missing ${href}`);
    }
    if (l === locale && href !== `${SITE_ORIGIN}/${urlPath}`) problems.push(`${at}: its own hreflang alternate is not its canonical URL`);
  }
}

for (const loc of notInSitemap) problems.push(`dist/sitemap.xml lists ${loc}, which is not an indexable page in dist/`);

let citations = 0;
// Every study page exists in every enabled language and shows the upstream text, this site's explanation and its direction.
// A direction chip is an optional kit icon followed by the label.
const directionTag = (text: string) =>
  [...text.matchAll(/<span class="xxd-badge" data-direction="([^"]+)"[^>]*>(?:<i [^>]*><\/i>)?([^<]*)<\/span>/g)].map((m) => ({ direction: m[1], label: m[2] }));
for (const locale of ENABLED_LOCALES) {
  const t = loadUi(locale);
  for (const s of up.studies) {
    const file = `${locale.code}/studies/${s.id}/index.html`;
    if (!files.has(file)) {
      problems.push(`dist/${file} is missing`);
      continue;
    }
    const page = readFileSync(join('dist', file), 'utf8');
    for (const field of REQUIRED) {
      if (!page.includes(escape(s.text[locale.code][field]))) problems.push(`dist/${file} does not show its ${field}`);
    }
    if (!explainText(s.explain[locale.code]).every((line) => page.includes(escape(line)))) problems.push(`dist/${file} does not show all of content/explain`);
    // Cards for other studies in the same topic follow the article; only the article itself must carry this study's direction.
    const text = page.split('aria-labelledby="related"')[0] as string;
    const tags = directionTag(text);
    const label = escape(t(`direction.${s.direction}`));
    if (!tags.length || tags.some((tag) => tag.direction !== s.direction || tag.label !== label)) {
      problems.push(`dist/${file} tags ${JSON.stringify(tags)}, expected only "${s.direction}" labelled "${label}"`);
    }
    const medical = (graphs.get(file) ?? []).filter((n) => n['@type'] === 'MedicalWebPage');
    const cited = medical.map((n) => (Array.isArray(n.citation) ? n.citation.length : 0));
    if (cited.length !== 1 || cited[0] !== s.sources.length) {
      problems.push(`dist/${file}: MedicalWebPage citations ${JSON.stringify(cited)}, expected one MedicalWebPage citing ${s.sources.length}`);
    }
    citations += s.sources.length;
  }
}

// Every card on a wall carries its study's topic, grade and direction, links to that study's page, and shows only that
// direction's tag. The wall's filters read these attributes, so a wrong one would put a harmful study under "helps".
const byId = new Map(up.studies.map((s) => [s.id, s]));
let wallCards = 0;
const homeCounts: string[] = [];
for (const file of pages) {
  const text = readFileSync(join('dist', file), 'utf8');
  if (!text.includes(' data-wall')) continue;
  const urlPath = file.replace(/index\.html$/, '');
  for (const m of text.matchAll(/<li data-id="([^"]+)"([^>]*)>([\s\S]*?)<\/li>/g)) {
    const [, id, attrs, body] = m as unknown as [string, string, string, string];
    const s = byId.get(id);
    const at = `dist/${file}: card ${id}`;
    if (!s) {
      problems.push(`${at} names no study`);
      continue;
    }
    wallCards++;
    const attr = (name: string) => new RegExp(`\\sdata-${name}="([^"]*)"`).exec(attrs)?.[1];
    for (const [name, want] of [['topic', s.topic], ['grade', s.grade], ['direction', s.direction]] as const) {
      const got = attr(name);
      if (got !== undefined && got !== want) problems.push(`${at} has data-${name}="${got}", expected "${want}"`);
    }
    if (attr('direction') !== s.direction) problems.push(`${at} has no data-direction="${s.direction}"`);
    const href = attr('href');
    const target = href && decodeURIComponent(new URL(href, `https://site.invalid/${urlPath}`).pathname.slice(1));
    if (!target || !target.endsWith(`/studies/${id}/`)) problems.push(`${at} links to ${href}, not its own study page`);
    const tags = directionTag(body).map((tag) => tag.direction);
    if (tags.some((d) => d !== s.direction)) problems.push(`${at} is tagged ${JSON.stringify(tags)}, expected only "${s.direction}"`);
  }
}
// The home wall shows every study once.
for (const locale of ENABLED_LOCALES) {
  const text = readFileSync(`dist/${locale.code}/index.html`, 'utf8');
  const ids = [...text.matchAll(/<li data-id="([^"]+)"/g)].map((m) => m[1]);
  const missing = up.studies.filter((s) => !ids.includes(s.id)).map((s) => s.id);
  if (missing.length || ids.length !== up.studies.length) problems.push(`dist/${locale.code}/index.html: home wall has ${ids.length} cards, missing ${missing.join(', ') || 'none'}`);
  const kinds = ['study', 'myth', 'guess'].map((k) => `${k} ${text.split(`data-kind="${k}"`).length - 1}`);
  homeCounts.push(`${locale.code} ${kinds.join(' ')}`);
}

// The quick look shows a study page's [data-peek] part, so every study page has exactly one, holding its <h1> and answer.
for (const locale of ENABLED_LOCALES) {
  for (const s of up.studies) {
    const file = `dist/${locale.code}/studies/${s.id}/index.html`;
    const text = distText(`${locale.code}/studies/${s.id}/index.html`);
    const parts = text.split(' data-peek>').length - 1;
    const part = text.split(' data-peek>')[1]?.split('<nav class="deep"')[0] ?? '';
    if (parts !== 1) problems.push(`${file}: ${parts} [data-peek] parts, expected 1`);
    else if (!/<h1[\s>]/.test(part) || !part.includes(escape(s.explain[locale.code].answer))) problems.push(`${file}: its [data-peek] part lacks the <h1> or the answer`);
  }
}

// Every page in a language folder has the side rail (every section and topic) and the phone tab bar.
let navPages = 0;
for (const file of pages) {
  if (!ENABLED_LOCALES.some((l) => file.startsWith(`${l.code}/`))) continue;
  const text = readFileSync(join('dist', file), 'utf8');
  const rail = /<nav class="site-rail"[\s\S]*?<\/nav>/.exec(text)?.[0] ?? '';
  const tabs = /<nav class="site-tabs"[\s\S]*?<\/nav>/.exec(text)?.[0] ?? '';
  const railLinks = rail.match(/<a class="site-rail__item"/g)?.length ?? 0;
  const tabLinks = tabs.match(/class="site-tabs__item"/g)?.length ?? 0;
  if (railLinks !== 15 || tabLinks !== 4) problems.push(`dist/${file}: side rail has ${railLinks} links and tab bar ${tabLinks}, expected 15 and 4`);
  const toggle = /<button class="site-rail__item site-rail-toggle"[^>]*>/.exec(text)?.[0] ?? '';
  if ((text.match(/ data-rail-toggle[ >]/g)?.length ?? 0) !== 1 || !/data-collapse="[^"]+"/.test(toggle) || !/data-expand="[^"]+"/.test(toggle))
    problems.push(`dist/${file}: expected one side-rail toggle with both labels`);
  if ((rail.match(/aria-current="page"/g)?.length ?? 0) > 1) problems.push(`dist/${file}: more than one current page in the side rail`);
  navPages++;
}

// Size budgets from docs/redesign/PERF.md, gzipped as Cloudflare serves them.
const gz = (file: string) => gzipSync(readFileSync(join('dist', file)), { level: 9 }).length;
const BUDGET: [string, (f: string) => boolean, number][] = [
  ['home', (f) => /^[a-z]{2}\/index\.html$/.test(f), 25_000],
  ['wall', (f) => /^[a-z]{2}\/(studies|myths|saved|topics\/[^/]+)\/index\.html$/.test(f), 25_000],
  ['study', (f) => /^[a-z]{2}\/studies\/[^/]+\/index\.html$/.test(f), 11_500],
];
const sizes: string[] = [];
for (const [name, match, max] of BUDGET) {
  const own = pages.filter(match);
  const worst = Math.max(...own.map(gz));
  if (worst > max) problems.push(`${name} pages: largest is ${worst} bytes gzipped, budget ${max}`);
  sizes.push(`${name} ≤ ${(worst / 1000).toFixed(1)} kB (budget ${max / 1000})`);
}
const ownAssets = gz('assets/site.js') + gz('assets/site.css');
if (ownAssets > 18_000) problems.push(`assets/site.js + site.css: ${ownAssets} bytes gzipped, budget 18000`);
sizes.push(`site.js + site.css ${(ownAssets / 1000).toFixed(1)} kB (budget 18)`);
// What a first-time reader downloads before the home page works: the page, the kit and the site's own files. The kit is
// most of it, so a kit update that grows it shows up here (docs/redesign/ROUND3.md).
const firstVisit = Math.max(...pages.filter((f) => /^[a-z]{2}\/index\.html$/.test(f)).map(gz)) + ['boot.js', 'xxd.css', 'icons.js', 'xxd.js'].reduce((n, f) => n + gz(`vendor/xxd/${f}`), 0) + ownAssets;
if (firstVisit > 140_000) problems.push(`first visit to home: ${firstVisit} bytes gzipped, budget 140000`);
sizes.push(`first visit ${(firstVisit / 1000).toFixed(1)} kB (budget 140)`);

// Every request is a file served from Cloudflare's edge. No Worker runs, so however many readers arrive at once, no
// request waits on code or counts against a Worker quota (docs/redesign/ROUND3.md). A `main` in wrangler.jsonc ends that.
if (/"main"\s*:/.test(readFileSync('wrangler.jsonc', 'utf8'))) problems.push('wrangler.jsonc names a Worker script (main), so every request would run it; see docs/redesign/ROUND3.md');
// Pages name their speculation rules in a header. The file it names must be in dist/, parse, and be served with its type.
const headers = readFileSync('dist/_headers', 'utf8');
const rulesPath = headers.match(/Speculation-Rules: "([^"?]+)\?v=[0-9a-f]{10}"/)?.[1];
if (!rulesPath || !existsSync(join('dist', rulesPath))) problems.push(`_headers: Speculation-Rules names ${rulesPath ?? 'nothing'}, which is not in dist/`);
else if (!JSON.parse(readFileSync(join('dist', rulesPath), 'utf8')).prefetch?.length) problems.push(`${rulesPath}: no prefetch rule`);
if (!headers.includes(`${rulesPath}\n  Content-Type: application/speculationrules+json`)) problems.push(`_headers: ${rulesPath} is not served as application/speculationrules+json, so browsers ignore it`);

// Share images: every indexable page names one, and the file is in dist/.
let shareImages = 0;
for (const file of pages) {
  const text = readFileSync(join('dist', file), 'utf8');
  if (!text.includes('<link rel="canonical"')) continue;
  const src = /<meta property="og:image" content="([^"]+)">/.exec(text)?.[1];
  if (!src) problems.push(`dist/${file}: no og:image (run npm run og)`);
  else if (!existsSync(join('dist', new URL(src.replaceAll('&amp;', '&')).pathname))) problems.push(`dist/${file}: og:image ${src} is not in dist/`);
  else shareImages++;
}

// Search: every alias names a study that exists, and every probe finds its study on the built home wall the way site.js
// matches (each word a substring of the card's text plus its data-search, after NFKC and lower case).
const studyIds = new Set(up.studies.map((s) => s.id));
for (const [name, concept] of Object.entries(SEARCH_ALIASES))
  for (const id of concept.studies) if (!studyIds.has(id)) problems.push(`src/search-terms.ts: concept "${name}" names unknown study ${id}`);
const unescapeHtml = (text: string) => text.replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e as string] ?? m);
const haystacks = new Map<string, Map<string, string>>();
for (const { code } of ENABLED_LOCALES) {
  const text = readFileSync(join('dist', code, 'index.html'), 'utf8');
  const cards = new Map<string, string>();
  for (const m of text.matchAll(/<li data-id="([^"]+)"[^>]*data-search="([^"]*)"[^>]*>([\s\S]*?)<\/li>(?=<li data-id|<\/ul>)/g))
    cards.set(m[1] as string, unescapeHtml(`${(m[3] as string).replace(/<[^>]+>/g, ' ')} ${m[2]}`).normalize('NFKC').toLowerCase());
  haystacks.set(code, cards);
}
for (const probe of SEARCH_PROBES) {
  if (!studyIds.has(probe.expect)) problems.push(`src/search-terms.ts: probe "${probe.query}" expects unknown study ${probe.expect}`);
  const words = probe.query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
  const card = haystacks.get(probe.locale)?.get(probe.expect);
  if (!card || !words.every((w) => card.includes(w))) problems.push(`search: "${probe.query}" on the ${probe.locale} home wall does not find ${probe.expect}`);
}

if (problems.length) {
  console.error(`check failed with ${problems.length} problems:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
const codes = ENABLED_LOCALES.map((l) => l.code).join(' + ');
console.log(`content: ${up.studies.length} studies in ${codes}, each showing its title, summary, takeaway, finding and every content/explain line, none a placeholder`);
console.log(`upstream: all ${up.studies.length} records match the fingerprint they had when the site's layers were last checked (${FINGERPRINT_FILE})`);
console.log(`explain review: ${ENABLED_LOCALES.map((l) => `${l.code} ${EXPLAIN_STAGE[l.code]}`).join(', ')}`);
console.log(`direction: every study page shows its tag (${DIRECTIONS.map((d) => `${d} ${up.studies.filter((s) => s.direction === d).length}`).join(', ')})`);
console.log(`walls: ${wallCards} cards each carry their study's topic, grade and direction, link to its page and show only its tag; every home wall shows all ${up.studies.length} (${homeCounts.join(', ')})`);
console.log(`quick look: every study page has one [data-peek] part with its <h1> and answer`);
console.log(`nav: ${navPages} pages have the side rail (5 sections, 10 topics, one collapse button with both labels) and the 4-tab phone bar`);
console.log(`size: ${sizes.join(', ')}`);
console.log(`share: ${shareImages} indexable pages name a 1200×630 share image that is in dist/`);
console.log(`search: ${SEARCH_PROBES.length} probe queries find their study on the built home walls; ${Object.keys(SEARCH_ALIASES).length} alias concepts name real studies`);
console.log(`ui: src/ui/{${ENABLED_LOCALES.map((l) => l.code).join(',')}}.json have every key and placeholder of zh.json, and no value starts with TODO`);
console.log(`pages: ${pages.length} HTML files, ${links} internal links and assets resolve`);
console.log(`h1: every page has exactly one <h1>`);
console.log(`head: every page has <html lang dir>, a <title> and a meta description; every page but 404.html has a unique <title>; every indexed page has its canonical URL and hreflang for ${codes}`);
console.log(`json-ld: all ${ldBlocks} JSON-LD blocks parse`);
console.log(`breadcrumbs: all ${crumbItems} BreadcrumbList items point to pages in dist/`);
console.log(`medical: every study page has one MedicalWebPage that cites each of its sources (${citations} citations in ${up.studies.length * ENABLED_LOCALES.length} pages)`);
console.log(`og: all ${ogPages} indexable pages have og:url equal to their canonical, and og:title and og:description equal to their <title> and meta description`);
console.log(`sitemap: ${sitemap.size} URLs, exactly the indexable pages plus the root, each with the alternates its page's hreflang links name`);
console.log(`robots: dist/robots.txt has "${sitemapLine}"`);
console.log(`unindexed: ${[...UNINDEXED].map((f) => `dist/${f}`).join(', ')} are noindex with no canonical, hreflang, Open Graph tags or JSON-LD`);
console.log(`404: ${NOT_FOUND.map((f) => `dist/${f}`).join(', ')} are noindex with no canonical, hreflang, Open Graph tags or JSON-LD, and all ${notFoundLinks} of their links and assets are root-absolute`);
console.log('check passed');
