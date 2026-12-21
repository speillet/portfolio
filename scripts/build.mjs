// Builds the site into dist/. The pages and assets are copied as they are, then the copies
// get build-time transforms (the source files are never modified):
//   1. French typography: no-break spaces in French text (scripts/typo-fr.mjs)
//   2. 404.html: the painted sunrise of index.html, and <base href> for any URL depth
//   3. head tags for sharing and search, and JSON-LD (scripts/seo.mjs)
//   4. feed.xml (Atom) and sitemap.xml
// Absolute URLs use SITE_URL (default: https://speillet.github.io/portfolio/).
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { between, replaceBetween } from './lib/html.mjs';
import {
  buildFeed, buildSitemap, feedSubtitle, findCard, injectBase, injectHead, isHome, isPost, isProject, profileLinks, readPost, siteUrl,
} from './seo.mjs';
import { describeCounts, frenchTypography } from './typo-fr.mjs';

const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const site = siteUrl();

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(new URL('index.html', root), new URL('index.html', output));
await cp(new URL('404.html', root), new URL('404.html', output));
await cp(new URL('blog/', root), new URL('blog/', output), { recursive: true });
await cp(new URL('projects/', root), new URL('projects/', output), { recursive: true });
await cp(new URL('assets/', root), new URL('assets/', output), { recursive: true });
await writeFile(new URL('.nojekyll', output), '');

const read = (rel) => readFile(new URL(rel, output), 'utf8');
const write = (rel, text) => writeFile(new URL(rel, output), text);
const order = (rel) => (isHome(rel) ? 0 : rel === '404.html' ? 2 : 1);
const pages = (await readdir(output, { recursive: true }))
  .map((p) => p.replaceAll('\\', '/'))
  .filter((p) => p.endsWith('.html'))
  .sort((a, b) => order(a) - order(b) || a.localeCompare(b));
const width = Math.max(...pages.map((p) => p.length));
const lines = [];
const report = (label, items) => items.forEach((item, i) => lines.push(`  ${(i ? '' : label).padEnd(13)}${item}`));
const warnings = [];

// 1. French typography, on every page (its scope follows lang="fr")
const typo = [];
for (const rel of pages) {
  const result = frenchTypography(await read(rel));
  if (result.total) await write(rel, result.html);
  typo.push(`${rel.padEnd(width)}  ${describeCounts(result)}`);
}
report('typography', typo);

// 2. 404 page: painted vignette copied from the homepage, then <base href>
const home = await read('index.html');
if (pages.includes('404.html')) {
  let html = await read('404.html');
  const vignette = between(home, 'vignette:journal');
  const filled = vignette === null ? null : replaceBetween(html, 'vignette:journal', vignette);
  if (filled === null) warnings.push('404.html: vignette:journal markers missing in index.html or 404.html, painting not copied');
  else html = filled;
  html = injectBase(html, site);
  await write('404.html', html);
  report('404 page', [`${filled === null ? 'no vignette' : 'vignette from index.html'}, <base href="${new URL(site).pathname}">`]);
}

// 3. head tags (every page but the 404)
const profiles = profileLinks(home);
const head = [];
for (const rel of pages.filter((p) => p !== '404.html')) {
  const html = await read(rel);
  const card = await findCard(output, rel, html, site);
  const result = injectHead(html, { rel, site, card, profiles });
  if (result.added.length) await write(rel, result.html);
  head.push(`${rel.padEnd(width)}  +${result.added.length}${card ? '' : ' (no social card)'}`);
}
report('head tags', head);

// 4. Atom feed of the articles; sitemap also includes project pages.
const posts = [];
for (const rel of pages.filter(isPost)) posts.push(readPost(await read(rel), rel, site));
const feed = buildFeed(posts, { site, subtitle: feedSubtitle(home) });
await write('feed.xml', feed.xml);
for (const rel of feed.skipped) warnings.push(`feed.xml: ${rel} has no article:published_time, left out`);
const projects = [];
for (const rel of pages.filter(isProject)) projects.push(readPost(await read(rel), rel, site));
const sitemap = buildSitemap([...posts, ...projects], site);
await write('sitemap.xml', sitemap.xml);
report('feed.xml', [`${feed.count} ${feed.count === 1 ? 'entry' : 'entries'}`]);
report('sitemap.xml', [`${sitemap.count} URLs`]);

console.log(`Built portfolio in dist/ for ${site}`);
console.log(lines.join('\n'));
for (const w of warnings) console.warn(`  warning: ${w}`);
