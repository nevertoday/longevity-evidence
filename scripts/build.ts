// Render every enabled locale into dist/. The old dist/ is replaced only after the new one is complete.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENABLED_LOCALES, FALLBACK_LOCALE } from '../src/locales.ts';
import { loadUpstream } from '../src/model.ts';
import { alternates, outFile, pageUrl, renderPage, renderRoot, ROOT_URL, sitePages, UNINDEXED_PAGES, type Page, type Site } from '../src/pages.ts';
import { robotsTxt, sitemapXml } from '../src/seo.ts';
import { loadUi } from '../src/ui.ts';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));

const OUT = 'dist';
const TMP = 'dist.tmp';
const VENDOR_FILES = ['boot.js', 'xxd.css', 'icons.js', 'xxd.js', 'LICENSE'];

rmSync(TMP, { recursive: true, force: true });
const write = (path: string, text: string) => {
  const file = join(TMP, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
};

const up = loadUpstream();
const locales = ENABLED_LOCALES.map((locale) => ({ locale, t: loadUi(locale) }));
const explainedAt = execFileSync('git', ['log', '-1', '--format=%cs', '--', 'content/explain'], { encoding: 'utf8' }).trim();
if (!explainedAt) throw new Error('git log has no commit for content/explain, so study pages cannot say when their explanations were revised');
const site: Site = { up, langs: locales, explainedAt };
const pages = sitePages(up);
const notFound: Page = { kind: 'notfound' };
for (const lang of locales) {
  for (const page of [...pages, ...UNINDEXED_PAGES, notFound]) write(outFile(lang.locale.code, page), renderPage(site, lang, page));
}
write('index.html', renderRoot(site));
// For a missing URL outside every language folder.
const fallback = locales.find((l) => l.locale.code === FALLBACK_LOCALE);
if (!fallback) throw new Error(`FALLBACK_LOCALE ${FALLBACK_LOCALE} is not enabled`);
write('404.html', renderPage(site, fallback, notFound));
write(
  'sitemap.xml',
  sitemapXml([
    { loc: ROOT_URL, alternates: alternates({ kind: 'home' }) },
    ...pages.flatMap((page) => locales.map(({ locale }) => ({ loc: pageUrl(locale.code, page), alternates: alternates(page) }))),
  ]),
);
write('robots.txt', robotsTxt());
// Every page links its scripts and styles with ?v=<hash of the file>, so a version never changes under its URL.
// Every page also names its speculation rules in a header rather than in its markup, so they cost the page no bytes: a
// link the reader rests on for a moment is fetched before the click (docs/redesign/ROUND3.md).
const rules = `/assets/speculation.json?v=${createHash('sha256').update(readFileSync('src/assets/speculation.json')).digest('hex').slice(0, 10)}`;
write(
  '_headers',
  [
    ...['/assets/*', '/vendor/*'].map((path) => `${path}\n  Cache-Control: public, max-age=31536000, immutable\n`),
    `/*\n  Speculation-Rules: "${rules}"\n`,
    '/assets/speculation.json\n  Content-Type: application/speculationrules+json\n',
  ].join(''),
);
for (const file of VENDOR_FILES) cpSync(join('vendor/xxd', file), join(TMP, 'vendor/xxd', file));
cpSync('src/assets', join(TMP, 'assets'), { recursive: true });
// The source keeps its comments for whoever edits it; readers download the rules without them. Only whole-line comments
// and indentation go from site.js: none of its strings or template literals span lines, so nothing else can change.
const lines = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
write('assets/site.css', lines(readFileSync('src/assets/site.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')));
write('assets/site.js', lines(readFileSync('src/assets/site.js', 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')));

rmSync(OUT, { recursive: true, force: true });
renameSync(TMP, OUT);
console.log(`dist/: ${pages.length * locales.length + 1} indexed pages, ${UNINDEXED_PAGES.length * locales.length} unindexed and ${locales.length + 1} not-found pages, ${locales.map((l) => l.locale.code).join(' + ')}, upstream ${up.source.commit.slice(0, 7)}`);
