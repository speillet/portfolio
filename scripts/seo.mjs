// Build-time metadata for dist/: head tags for sharing and search (canonical URL, Open Graph,
// Twitter card, feed link, JSON-LD), the Atom feed and the sitemap. Everything is derived from
// the pages' own <head> and from SITE_URL, so the source HTML stays free of absolute URLs.
import { readFile } from 'node:fs/promises';
import {
  escapeAttr, escapeXml, hasLink, innerHtml, insertBeforeHeadEnd, readHead, textContent,
} from './lib/html.mjs';

export const DEFAULT_SITE_URL = 'https://speillet.github.io/steblog/';
export const AUTHOR = 'Stéphane Peillet';
export const SITE_NAME = 'Stéphane Peillet';
export const FEED_PATH = 'feed.xml';
export const FEED_TITLE = 'Stéphane Peillet — Field notes';
export const FEED_SUBTITLE = 'Ideas, tools, and questions from the world of AI.';
export const EMPLOYER = { '@type': 'Organization', name: 'IGN', url: 'https://www.ign.fr' };

// Social cards (rendered by hand with scripts/social-cards.mjs, picked up by the build when present).
export const CARD_DIR = 'assets/social/';
export const CARD_BYLINE = { en: 'AI engineer, IGN', fr: 'Ingénieur IA, IGN' };
const CARD_ALT = {
  en: (title) => `${title} — ${AUTHOR}, AI engineer at IGN, beside a painted sunrise over misty water`,
  fr: (title) => `${title} — ${AUTHOR}, ingénieur IA à l’IGN, à côté d’un lever de soleil peint sur une eau brumeuse`,
};
export const langKey = (lang) => (/^fr(-|$)/i.test(lang ?? '') ? 'fr' : 'en');

/** SITE_URL from the environment (or the GitHub Pages default), as an absolute URL ending with '/'. */
export function siteUrl(env = process.env) {
  const raw = env.SITE_URL?.trim() || DEFAULT_SITE_URL;
  let url;
  try { url = new URL(raw); } catch { throw new Error(`SITE_URL must be an absolute URL, got "${raw}"`); }
  if (!/^https?:$/.test(url.protocol)) throw new Error(`SITE_URL must be http(s), got "${raw}"`);
  url.search = '';
  url.hash = '';
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

export const isHome = (rel) => rel === 'index.html';
export const isPost = (rel) => /^blog\/[^/]+\/index\.html$/.test(rel);

/** Absolute URL of a page in dist/ ('blog/x/index.html' -> SITE_URL + 'blog/x/'). */
export const pageUrl = (rel, site) => new URL(rel.replace(/(^|\/)index\.html$/, '$1'), site).href;

/** Social card name for a page: 'home' for the homepage, the folder name for an article. */
export const cardSlug = (rel) => (isHome(rel) ? 'home' : rel.replace(/\/index\.html$/, '').replace(/\.html$/, '').split('/').pop());

/** Width and height from a PNG's IHDR chunk, or null. */
export function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47 || buf.toString('latin1', 12, 16) !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** The page's social card in dist/, if one was rendered: { url, width, height, alt }. */
export async function findCard(distUrl, rel, html, site) {
  const path = `${CARD_DIR}${cardSlug(rel)}.png`;
  let buf;
  try { buf = await readFile(new URL(path, distUrl)); } catch { return null; }
  const size = pngSize(buf);
  if (!size) return null;
  const head = readHead(html);
  const title = textContent(innerHtml(html, 'h1') ?? '') || head.meta['og:title'] || head.title;
  return { url: new URL(path, site).href, ...size, alt: CARD_ALT[langKey(head.lang)](title) };
}

/** The person's own profiles linked from the homepage (LinkedIn /in/…, GitHub user page). */
export function profileLinks(homeHtml) {
  const found = [];
  const re = /href="(https:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[^"/]+\/?|https:\/\/github\.com\/[^"/]+\/?)"/gi;
  for (const m of homeHtml.matchAll(re)) if (!found.includes(m[1])) found.push(m[1]);
  return found;
}

const canonicalOf = (head, rel, site) => {
  const own = head.links.find((l) => (l.rel ?? '').toLowerCase().split(/\s+/).includes('canonical') && l.href);
  return own ? new URL(own.href, pageUrl(rel, site)).href : pageUrl(rel, site);
};

// JSON in a <script> element: keep '<', '>' and '&' out so it can never close the element.
const jsonScript = (data) => `<script type="application/ld+json">${JSON.stringify(data)
  .replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')}</script>`;

function jsonLd(rel, head, { site, url, image, profiles }) {
  const person = { '@type': 'Person', '@id': `${site}#person`, name: AUTHOR, url: site };
  if (isHome(rel)) {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        { ...person, jobTitle: 'AI engineer', worksFor: EMPLOYER, sameAs: profiles.length ? profiles : undefined },
        { '@type': 'WebSite', '@id': `${site}#website`, name: SITE_NAME, url: site, inLanguage: head.lang || 'en', author: { '@id': person['@id'] } },
      ],
    };
  }
  if (isPost(rel)) {
    const m = head.meta;
    const published = m['article:published_time'] || undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: m['og:title'] || head.title,
      description: m.description || m['og:description'] || undefined,
      datePublished: published,
      dateModified: m['article:modified_time'] || published,
      inLanguage: head.lang || undefined,
      author: { ...person, name: m['article:author'] || AUTHOR },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      url,
      image: image || undefined,
    };
  }
  return null;
}

/**
 * Adds the sharing/search tags to a page's <head>, skipping any that the page already has
 * (so running it twice changes nothing). Returns the new HTML and the list of tags added.
 */
export function injectHead(html, { rel, site, card = null, profiles = [] }) {
  const head = readHead(html);
  const has = (key) => key in head.meta;
  const url = canonicalOf(head, rel, site);
  const image = head.meta['og:image'] || card?.url || null;
  const feedUrl = new URL(FEED_PATH, site).href;
  const meta = (attr, key, value) => `<meta ${attr}="${key}" content="${escapeAttr(value)}">`;
  const tags = [];
  const add = (name, present, tag) => { if (!present) tags.push({ name, tag }); };

  add('canonical', hasLink(head, 'canonical'), `<link rel="canonical" href="${escapeAttr(url)}">`);
  add('og:url', has('og:url'), meta('property', 'og:url', url));
  add('og:site_name', has('og:site_name'), meta('property', 'og:site_name', SITE_NAME));
  if (card && !has('og:image')) {
    tags.push({ name: 'og:image', tag: meta('property', 'og:image', card.url) });
    add('og:image:width', has('og:image:width'), meta('property', 'og:image:width', String(card.width)));
    add('og:image:height', has('og:image:height'), meta('property', 'og:image:height', String(card.height)));
    add('og:image:alt', has('og:image:alt'), meta('property', 'og:image:alt', card.alt));
  }
  add('twitter:card', has('twitter:card'), meta('name', 'twitter:card', image ? 'summary_large_image' : 'summary'));
  add('feed', hasLink(head, 'alternate', 'application/atom+xml'),
    `<link rel="alternate" type="application/atom+xml" title="${escapeAttr(FEED_TITLE)}" href="${escapeAttr(feedUrl)}">`);
  const data = head.jsonLd ? null : jsonLd(rel, head, { site, url, image, profiles });
  if (data) tags.push({ name: 'json-ld', tag: jsonScript(data) });

  return { html: insertBeforeHeadEnd(html, tags.map((t) => t.tag)), added: tags.map((t) => t.name) };
}

/** Adds <base href> (the path of SITE_URL) to a page served at arbitrary URLs, such as 404.html. */
export function injectBase(html, site) {
  if (readHead(html).base) return html;
  const tag = `<base href="${escapeAttr(new URL(site).pathname)}">`;
  const charset = /<meta\s+charset=[^>]*>/i.exec(html);
  if (charset) {
    const at = charset.index + charset[0].length;
    const indent = (html.slice(0, charset.index).match(/[ \t]*$/) ?? [''])[0];
    return `${html.slice(0, at)}\n${indent}${tag}${html.slice(at)}`;
  }
  return html.replace(/<head(\s[^>]*)?>/i, (m) => `${m}${tag}`);
}

/* ---------- dates ---------- */

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** RFC 3339 timestamp for Atom. A date without a time becomes 12:00 UTC: the same calendar day almost everywhere. */
export function toRfc3339(value) {
  const v = (value ?? '').trim();
  if (!v) return null;
  if (DATE_ONLY.test(v)) return `${v}T12:00:00Z`;
  const d = new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(v) ? v : `${v}Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().replace(/\.000Z$/, 'Z');
}

/** W3C datetime for <lastmod>: dates stay dates, times become RFC 3339. */
const toLastmod = (value) => (DATE_ONLY.test((value ?? '').trim()) ? value.trim() : toRfc3339(value));

/* ---------- feed and sitemap ---------- */

/** Feed/sitemap facts of an article page in dist/. */
export function readPost(html, rel, site) {
  const head = readHead(html);
  const m = head.meta;
  const published = m['article:published_time'] || null;
  return {
    rel,
    url: canonicalOf(head, rel, site),
    title: m['og:title'] || head.title.replace(new RegExp(`\\s+[—–-]\\s+${AUTHOR}$`), ''),
    summary: m.description || m['og:description'] || '',
    published,
    modified: m['article:modified_time'] || published,
    lang: head.lang || '',
    author: m['article:author'] || AUTHOR,
  };
}

const newestFirst = (a, b) => (Date.parse(toRfc3339(b.published)) - Date.parse(toRfc3339(a.published))) || a.url.localeCompare(b.url);

/** Atom 1.0 feed of the articles that have a publication date, newest first. */
export function buildFeed(posts, { site, subtitle = FEED_SUBTITLE }) {
  const entries = posts.filter((p) => toRfc3339(p.published)).sort(newestFirst);
  const updatedOf = (p) => toRfc3339(p.modified) || toRfc3339(p.published);
  const updated = entries.map(updatedOf).sort((a, b) => Date.parse(a) - Date.parse(b)).pop()
    ?? new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
  const feedUrl = new URL(FEED_PATH, site).href;
  const author = (indent, name = AUTHOR) => `${indent}<author>\n${indent}  <name>${escapeXml(name)}</name>\n${indent}  <uri>${escapeXml(site)}</uri>\n${indent}</author>`;
  const lines = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">',
    `  <title>${escapeXml(FEED_TITLE)}</title>`,
    `  <subtitle>${escapeXml(subtitle)}</subtitle>`,
    `  <link rel="self" type="application/atom+xml" href="${escapeXml(feedUrl)}"/>`,
    `  <link rel="alternate" type="text/html" href="${escapeXml(site)}"/>`,
    `  <id>${escapeXml(feedUrl)}</id>`,
    `  <updated>${updated}</updated>`,
    author('  '),
  ];
  for (const p of entries) {
    lines.push(
      p.lang ? `  <entry xml:lang="${escapeXml(p.lang)}">` : '  <entry>',
      `    <title>${escapeXml(p.title)}</title>`,
      `    <link rel="alternate" type="text/html" href="${escapeXml(p.url)}"/>`,
      `    <id>${escapeXml(p.url)}</id>`,
      `    <published>${toRfc3339(p.published)}</published>`,
      `    <updated>${updatedOf(p)}</updated>`,
      author('    ', p.author),
      `    <summary>${escapeXml(p.summary)}</summary>`,
      '  </entry>',
    );
  }
  lines.push('</feed>', '');
  return { xml: lines.join('\n'), count: entries.length, skipped: posts.filter((p) => !toRfc3339(p.published)).map((p) => p.rel) };
}

/** Sitemap of the homepage and the articles. The homepage lists the articles: its lastmod is the newest of theirs. */
export function buildSitemap(posts, site) {
  const lastmodOf = (p) => toLastmod(p.modified || p.published);
  const dated = posts.filter(lastmodOf);
  const newest = dated.length ? dated.reduce((a, b) => (Date.parse(toRfc3339(lastmodOf(b))) > Date.parse(toRfc3339(lastmodOf(a))) ? b : a)) : null;
  const urls = [{ loc: site, lastmod: newest ? lastmodOf(newest) : null }, ...[...posts].sort((a, b) => a.url.localeCompare(b.url)).map((p) => ({ loc: p.url, lastmod: lastmodOf(p) }))];
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (const u of urls) {
    lines.push('  <url>', `    <loc>${escapeXml(u.loc)}</loc>`);
    if (u.lastmod) lines.push(`    <lastmod>${u.lastmod}</lastmod>`);
    lines.push('  </url>');
  }
  lines.push('</urlset>', '');
  return { xml: lines.join('\n'), count: urls.length };
}

/** The homepage's blog intro, used as the feed subtitle (falls back to FEED_SUBTITLE). */
export const feedSubtitle = (homeHtml) => {
  const m = homeHtml.match(/<p class="journal-intro"[^>]*>([\s\S]*?)<\/p>/);
  return (m && textContent(m[1])) || FEED_SUBTITLE;
};
