// Small, dependency-free HTML helpers for the build: a tokenizer that tells text
// from markup, attribute parsing, entity decoding and escaping, and a reader for
// the <head> metadata of our own pages. Not a general HTML parser: it relies on
// the pages being well-formed, which they are (hand-written, no templating).

const RAW_TEXT = new Set(['script', 'style', 'textarea', 'title']);
export const VOID_ELEMENTS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

// <name attr="v" attr='v' attr=v attr> — quoted values may contain '>'.
const TAG = /<(\/)?([a-zA-Z][a-zA-Z0-9:-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/)?>/y;
const ATTR = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/**
 * Splits HTML into tokens: { type: 'text' | 'tag' | 'raw' | 'comment' | 'decl', raw, ... }.
 * Tag tokens also carry name (lower case), closing, selfClosing and attrs (the raw attribute source).
 * The content of <script>, <style>, <textarea> and <title> comes back as a single 'raw' token.
 * Joining every token's raw string gives back the input exactly.
 */
export function tokenize(html) {
  const tokens = [];
  let i = 0;
  let textStart = 0;
  const flush = (end) => {
    if (end > textStart) tokens.push({ type: 'text', raw: html.slice(textStart, end) });
  };
  const opaque = (type, start, end) => {
    flush(start);
    tokens.push({ type, raw: html.slice(start, end) });
    i = textStart = end;
  };
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt === -1) break;
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      opaque('comment', lt, end === -1 ? html.length : end + 3);
      continue;
    }
    if (html.startsWith('<![CDATA[', lt)) {
      const end = html.indexOf(']]>', lt + 9);
      opaque('decl', lt, end === -1 ? html.length : end + 3);
      continue;
    }
    if (html[lt + 1] === '!' || html[lt + 1] === '?') {
      const end = html.indexOf('>', lt);
      opaque('decl', lt, end === -1 ? html.length : end + 1);
      continue;
    }
    TAG.lastIndex = lt;
    const m = TAG.exec(html);
    if (!m) { i = lt + 1; continue; } // a lone '<' is text
    flush(lt);
    const tag = { type: 'tag', raw: m[0], name: m[2].toLowerCase(), closing: Boolean(m[1]), selfClosing: Boolean(m[4]), attrs: m[3] };
    tokens.push(tag);
    i = textStart = TAG.lastIndex;
    if (!tag.closing && !tag.selfClosing && RAW_TEXT.has(tag.name)) {
      const close = new RegExp(`</${tag.name}\\s*>`, 'ig');
      close.lastIndex = i;
      const c = close.exec(html);
      const end = c ? c.index : html.length;
      if (end > i) tokens.push({ type: 'raw', raw: html.slice(i, end) });
      if (c) tokens.push({ type: 'tag', raw: c[0], name: tag.name, closing: true, selfClosing: false, attrs: '' });
      i = textStart = c ? close.lastIndex : html.length;
    }
  }
  flush(html.length);
  return tokens;
}

const NAMED = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', shy: '\u00ad',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', hellip: '…',
  mdash: '—', ndash: '–', middot: '·', bull: '•', copy: '©', reg: '®', trade: '™', deg: '°', times: '×',
  rarr: '→', larr: '←', uarr: '↑', darr: '↓', nearr: '↗', thinsp: '\u2009', ensp: '\u2002', emsp: '\u2003',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', ccedil: 'ç', icirc: 'î', iuml: 'ï',
  ocirc: 'ô', ugrave: 'ù', ucirc: 'û', uuml: 'ü', oelig: 'œ', aelig: 'æ', Eacute: 'É', Egrave: 'È', Agrave: 'À', Ccedil: 'Ç', OElig: 'Œ',
};

export function decodeEntities(s) {
  return String(s).replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g, (m, e) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : m;
    }
    return NAMED[e] ?? NAMED[e.toLowerCase()] ?? m;
  });
}

/** Parses the attribute source of a tag token into a plain object (names lower-cased, values decoded). */
export function attributes(source = '') {
  const out = {};
  for (const m of source.matchAll(ATTR)) {
    const name = m[1].toLowerCase();
    if (!(name in out)) out[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

export const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escapeAttr = (s) => escapeHtml(s).replace(/"/g, '&quot;');
// XML 1.0 forbids most control characters, even escaped: drop them.
export const escapeXml = (s) => String(s)
  .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Visible text of an HTML fragment: tags dropped (<br> becomes a space), entities decoded, whitespace collapsed. */
export const textContent = (fragment) => decodeEntities(String(fragment)
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]+>/g, ''))
  .replace(/\s+/g, ' ')
  .trim();

/**
 * Reads the <head> of a page: html lang, <title>, every <meta> (keyed by property or
 * name, lower case), every <link>, and whether a JSON-LD block or a <base> exists.
 */
export function readHead(html) {
  const head = { lang: '', title: '', meta: {}, links: [], jsonLd: false, base: false };
  let inTitle = false;
  for (const t of tokenize(html)) {
    if (t.type === 'raw' && inTitle) { head.title = textContent(t.raw); continue; }
    if (t.type !== 'tag') continue;
    if (t.closing) {
      if (t.name === 'title') inTitle = false;
      if (t.name === 'head') break;
      continue;
    }
    const a = attributes(t.attrs);
    switch (t.name) {
      case 'html': head.lang = a.lang ?? ''; break;
      case 'title': inTitle = true; break;
      case 'meta': {
        const key = (a.property ?? a.name ?? '').toLowerCase();
        if (key && !(key in head.meta)) head.meta[key] = a.content ?? '';
        break;
      }
      case 'link': head.links.push(a); break;
      case 'base': head.base = true; break;
      case 'script': if ((a.type ?? '').toLowerCase() === 'application/ld+json') head.jsonLd = true; break;
      case 'body': return head;
      default: break;
    }
  }
  return head;
}

/** True if one of the head's <link>s has this rel (and this type, when given). */
export const hasLink = (head, rel, type) => head.links.some((l) =>
  (l.rel ?? '').toLowerCase().split(/\s+/).includes(rel) && (!type || (l.type ?? '').toLowerCase() === type));

/** Inner HTML of the first <name …>…</name> element (no nesting of the same element inside). */
export function innerHtml(html, name) {
  const m = html.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}\\s*>`, 'i'));
  return m ? m[1] : null;
}

/** Inserts lines just before </head>, indented one level deeper than </head> when it sits on its own line. */
export function insertBeforeHeadEnd(html, lines) {
  if (!lines.length) return html;
  const m = /(\n([ \t]*))?<\/head\s*>/i.exec(html);
  if (!m) throw new Error('no </head> found');
  if (m[1] === undefined) return html.slice(0, m.index) + lines.join('') + html.slice(m.index);
  const at = m.index + 1; // just after the newline
  return html.slice(0, at) + lines.map((l) => `${m[2]}  ${l}\n`).join('') + html.slice(at);
}

// [start, end] offsets of the content between the comments <!-- name --> and <!-- /name -->
// (real comments only: marker text inside <style> or <script> does not count).
function markerRange(html, name) {
  const open = `<!-- ${name} -->`;
  const close = `<!-- /${name} -->`;
  let pos = 0;
  let start = -1;
  for (const t of tokenize(html)) {
    if (t.type === 'comment') {
      if (start === -1 && t.raw === open) start = pos + t.raw.length;
      else if (start !== -1 && t.raw === close) return [start, pos];
    }
    pos += t.raw.length;
  }
  return null;
}

/** Content between <!-- name --> and <!-- /name --> (e.g. name = 'vignette:journal'), or null. */
export function between(html, name) {
  const r = markerRange(html, name);
  return r ? html.slice(r[0], r[1]) : null;
}

/** Replaces the content between <!-- name --> and <!-- /name -->; returns null when the markers are missing. */
export function replaceBetween(html, name, content) {
  const r = markerRange(html, name);
  return r ? html.slice(0, r[0]) + content + html.slice(r[1]) : null;
}
