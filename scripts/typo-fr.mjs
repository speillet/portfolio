// French typography: no-break spaces in the text of French content.
//   " :"            -> "&nbsp;:"    (espace insécable avant le deux-points)
//   " ;" " !" " ?"  -> "&#8239;;"   (espace fine insécable)
//   "« x" / "x »"   -> "«&nbsp;x" / "x&nbsp;»"
//   "90 %"          -> "90&#8239;%"
// Only text nodes change: never tags or attributes, nor the content of <head>, <script>,
// <style>, <code>, <pre>, <kbd>, <samp> or <textarea>. Scope follows the language: the whole
// <body> of an <html lang="fr"> page, otherwise only elements with lang="fr" (or fr-*), and an
// element with another lang inside French content is left alone.
// Used by scripts/build.mjs on dist/. Dry run on one file: node scripts/typo-fr.mjs <file.html>
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { attributes, tokenize, VOID_ELEMENTS } from './lib/html.mjs';

const SKIP = new Set(['head', 'script', 'style', 'code', 'pre', 'kbd', 'samp', 'textarea', 'title']);
const isFrench = (lang) => /^fr(-|$)/i.test(lang);

function fixText(text, counts) {
  // The breakable space replaced is any run of HTML whitespace (spaces, tabs, line breaks), so a
  // source line wrapped before the punctuation is fixed too. Not \s: it would also match the
  // no-break spaces (U+00A0, U+202F) already in place.
  return text
    // spaces, tabs or a line break before ":" that ends a word group: followed by a space, the end of the text node, an entity, » or )
    .replace(/[ \t\n\r\f]+:(?=\s|$|&|»|\))/g, () => { counts.colon++; return '&nbsp;:'; })
    .replace(/[ \t\n\r\f]+([;!?])(?=\s|$|&|»|\)|[.;!?])/g, (_, p) => { counts.thin++; return `&#8239;${p}`; })
    .replace(/«[ \t\n\r\f]+/g, () => { counts.guillemets++; return '«&nbsp;'; })
    .replace(/[ \t\n\r\f]+»/g, () => { counts.guillemets++; return '&nbsp;»'; })
    .replace(/(\d)[ \t\n\r\f]+%/g, (_, d) => { counts.percent++; return `${d}&#8239;%`; });
}

/**
 * Applies French typography to an HTML document.
 * @returns {{ html: string, counts: { colon: number, thin: number, guillemets: number, percent: number }, total: number }}
 */
export function frenchTypography(html) {
  const counts = { colon: 0, thin: 0, guillemets: 0, percent: 0 };
  const stack = []; // open elements: { name, lang, skip }
  let inBody = false;
  let out = '';
  for (const t of tokenize(html)) {
    if (t.type === 'tag') {
      if (t.closing) {
        // close the nearest open element with this name (and anything left open inside it)
        for (let k = stack.length - 1; k >= 0; k--) if (stack[k].name === t.name) { stack.length = k; break; }
        if (t.name === 'body') inBody = false;
      } else {
        if (t.name === 'body') inBody = true;
        if (!t.selfClosing && !VOID_ELEMENTS.has(t.name)) {
          const a = attributes(t.attrs);
          const parent = stack[stack.length - 1];
          stack.push({
            name: t.name,
            lang: a.lang ?? a['xml:lang'] ?? parent?.lang ?? '',
            skip: Boolean(parent?.skip) || SKIP.has(t.name),
          });
        }
      }
    } else if (t.type === 'text' && inBody) {
      const current = stack[stack.length - 1];
      if (current && !current.skip && isFrench(current.lang)) { out += fixText(t.raw, counts); continue; }
    }
    out += t.raw;
  }
  const total = counts.colon + counts.thin + counts.guillemets + counts.percent;
  return { html: out, counts, total };
}

export const describeCounts = ({ counts, total }) => (total
  ? `${total} (colon ${counts.colon}, ;!? ${counts.thin}, « » ${counts.guillemets}, % ${counts.percent})`
  : '0');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!file) { console.error('usage: node scripts/typo-fr.mjs <file.html>   (dry run: prints what would change)'); process.exit(2); }
  const source = await readFile(file, 'utf8');
  const result = frenchTypography(source);
  console.log(`${file}: ${describeCounts(result)}`);
  const before = source.split('\n');
  const after = result.html.split('\n');
  let shown = 0;
  for (let i = 0; i < after.length && shown < 12; i++) {
    if (before[i] !== after[i]) { console.log(`  ${i + 1}: ${after[i].trim().slice(0, 140)}`); shown++; }
  }
}
