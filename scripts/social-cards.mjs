// Renders the social cards (Open Graph / Twitter images, 1200×630 PNG) in the site's look, with
// headless Chrome driven through the DevTools protocol (no dependencies).
// Run by hand when a page title, the author byline or a painted vignette changes.
//   node scripts/social-cards.mjs            every page: home + blog/*/index.html + projects/*/index.html
//   node scripts/social-cards.mjs home       only some cards (by name: home, p16-ia-confiance…)
// Writes assets/social/<name>.png; the build adds the og:image tags for each card it finds.
// Reads the pages, their painted vignette (inline <svg> or assets/vignettes/*.svg) and
// assets/styles.css; never writes them. Needs network access for Google Fonts.
// Chrome: the macOS default path, or set CHROME=/path/to/chrome.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { between, escapeAttr, escapeHtml, innerHtml, readHead, textContent } from './lib/html.mjs';
import { AUTHOR, CARD_DIR, JOB_TITLE, cardSlug, isHome, langKey, siteUrl } from './seo.mjs';
import { frenchTypography } from './typo-fr.mjs';

const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 1200;
const HEIGHT = 630;
const MAX_BYTES = 300 * 1024;
const FONTS = 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400..600&family=Newsreader:ital,opsz,wght@0,6..72,300..600;1,6..72,300..500&display=block';
const MARK = '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><circle class="mark-sun" cx="16" cy="12" r="6"/><path class="mark-water" d="M6 22h20M9 26.5h14M12.5 30h7"/></svg>';

const root = new URL('../', import.meta.url);
const site = siteUrl();
const siteLabel = (() => { const u = new URL(site); return `${u.host}${u.pathname}`.replace(/\/$/, ''); })();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- what goes on each card ---------- */

// Keep <em> and <br> (the homepage title uses them), drop every other tag and all attributes.
const titleMarkup = (fragment) => fragment
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<(\/?)(em|br)\b[^>]*>/gi, (_, slash, name) => `<${slash}${name.toLowerCase()}>`)
  .replace(/<(?!\/?(?:em|br)>)[^>]*>/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const textOfClass = (html, cls) => {
  const m = html.match(new RegExp(`<([a-z][a-z0-9]*)[^>]*\\bclass="[^"]*\\b${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</\\1>`, 'i'));
  return m ? textContent(m[2]) : '';
};

async function cardFor(rel, homeHtml) {
  const html = await readFile(new URL(rel, root), 'utf8');
  const head = readHead(html);
  const lang = langKey(head.lang);
  const home = isHome(rel);
  const title = titleMarkup(innerHtml(html, 'h1') ?? escapeHtml(head.meta['og:title'] || head.title));
  // The painting: inline <svg> or <img src="…/assets/vignettes/…">; an article without one borrows the homepage's.
  const own = home ? null : between(html, 'vignette:article');
  return {
    rel,
    name: cardSlug(rel),
    kind: home ? 'home' : 'post',
    lang,
    title,
    eyebrow: home ? textOfClass(html, 'eyebrow') : textOfClass(html, 'article-category'),
    vignette: (own ?? between(homeHtml, 'vignette:journal') ?? '').trim(),
    base: new URL(own === null ? 'index.html' : rel, root).href, // resolves the painting's relative URLs
    mark: homeHtml.match(/<a class="wordmark"[\s\S]*?(<svg[\s\S]*?<\/svg>)/)?.[1] ?? MARK,
  };
}

// The misty paper, mist at the top to paper at the bottom. Chrome dithers CSS gradients, and that
// noise doubles the PNG size; solid bands one colour level apart look the same and compress well.
function paperBackground(css) {
  const token = (name, fallback) => (css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})\\b`, 'i'))?.[1] ?? fallback);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const stops = [[0, rgb(token('mist', '#e4e9eb'))], [0.46, rgb('#eaebea')], [1, rgb(token('paper', '#f4f2ee'))]];
  const band = 6;
  const bands = [];
  for (let y = 0; y < HEIGHT; y += band) {
    const t = (y + band / 2) / HEIGHT;
    const i = t > stops[1][0] ? 1 : 0;
    const u = Math.min(1, Math.max(0, (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0])));
    const colour = `rgb(${stops[i][1].map((v, k) => Math.round(v + (stops[i + 1][1][k] - v) * u)).join(' ')})`;
    if (bands.at(-1)?.colour === colour) bands.at(-1).end = Math.min(HEIGHT, y + band);
    else bands.push({ colour, start: y, end: Math.min(HEIGHT, y + band) });
  }
  return `linear-gradient(180deg, ${bands.map((b) => `${b.colour} ${b.start}px ${b.end}px`).join(', ')})`;
}

function cardDocument(card, css) {
  const art = card.kind === 'home'
    // framed like the homepage's painting, cropped so the sun sits mid-frame (inline SVG: anchor right)
    ? card.vignette.replace(/preserveAspectRatio="[^"]*"/, 'preserveAspectRatio="xMaxYMid slice"')
    : card.vignette;
  // an ellipse that reaches transparency inside its box: no hard edge on any side
  const fade = 'radial-gradient(ellipse 50% 50% at 52% 50%, #000 38%, rgba(0, 0, 0, .55) 68%, transparent 100%)';
  const doc = `<!doctype html>
<html lang="${card.lang}">
<head>
<meta charset="utf-8">
<base href="${escapeAttr(card.base)}">
<link rel="stylesheet" href="${FONTS}">
<link rel="stylesheet" href="${escapeAttr(new URL('assets/styles.css', root).href)}">
<style>
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; margin: 0; overflow: hidden; }
  body { position: relative; color: var(--ink, #1d2833); background: ${paperBackground(css)}; }
  .art { position: absolute; }
  .art > svg, .art > img { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
  .art > img { object-fit: cover; }
  .card-home .art {
    right: 80px; top: 92px; width: 400px; height: 446px; overflow: hidden; border-radius: 6px; background: #cfc6d2;
    box-shadow: 0 0 0 1px rgba(29, 40, 51, .14), 0 40px 70px -40px rgba(35, 40, 67, .55), 0 14px 26px -18px rgba(35, 40, 67, .35);
  }
  .card-home .art > img { object-position: 80% 50%; }
  /* the article's heading painting, melting into the paper as on the page */
  .card-post .art { right: 0; top: 96px; width: 720px; height: 405px; -webkit-mask-image: ${fade}; mask-image: ${fade}; }
  .copy { position: absolute; left: 84px; top: 84px; bottom: 74px; display: flex; flex-direction: column; }
  .card-home .copy { width: 590px; }
  .card-post .copy { width: 640px; }
  .eyebrow { display: flex; align-items: center; gap: 14px; margin: 0; font-family: var(--sans); font-size: 19px; font-weight: 600; letter-spacing: .14em; line-height: 1.3; text-transform: uppercase; color: var(--vermilion, #ad3b19); }
  .eyebrow::before { content: ''; width: 30px; height: 12px; flex: none; background: var(--ripple-s) no-repeat center / contain; }
  h1 { margin: 30px 0 0 -.04em; max-height: 330px; overflow: hidden; font-size: 92px; line-height: 1; letter-spacing: -.026em; text-wrap: balance; }
  .card-post h1 { font-size: 80px; line-height: 1.04; letter-spacing: -.02em; }
  .byline { margin-top: auto; display: flex; align-items: center; gap: 18px; }
  .byline svg { width: 54px; height: 54px; flex: none; }
  .byline .mark-sun { fill: var(--sun, #e8572a); }
  .byline .mark-water { fill: none; stroke: var(--ink, #1d2833); stroke-width: 1.9; stroke-linecap: round; }
  .byline p { margin: 0; font-family: var(--sans); font-size: 25px; font-weight: 550; line-height: 1.25; }
  .byline strong { font-family: var(--serif); font-size: 29px; font-weight: 450; letter-spacing: -.01em; }
  .byline .dot { padding-inline: 6px; color: var(--sun, #e8572a); }
  .byline .url { display: block; margin-top: 4px; font-size: 18px; font-weight: 600; letter-spacing: .06em; color: var(--ink-3, #56606c); }
</style>
</head>
<body class="card-${card.kind}">
  <div class="art">${art}</div>
  <div class="copy">
    ${card.eyebrow ? `<p class="eyebrow">${escapeHtml(card.eyebrow)}</p>` : ''}
    <h1>${card.title}</h1>
    <div class="byline">${card.mark}<p><strong>${escapeHtml(AUTHOR)}</strong><span class="dot">·</span>${escapeHtml(JOB_TITLE)}<span class="url">${escapeHtml(siteLabel)}</span></p></div>
  </div>
</body>
</html>`;
  return card.lang === 'fr' ? frenchTypography(doc).html : doc;
}

// Runs in the page: wait for the fonts and the painting, then shrink the title until it fits its box.
const FIT = `(async () => {
  await Promise.all(['300 80px Newsreader', 'italic 300 80px Newsreader', '450 29px Newsreader', '600 19px "Instrument Sans"']
    .map((f) => document.fonts.load(f)));
  await document.fonts.ready;
  await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
  const h = document.querySelector('h1');
  let size = parseFloat(getComputedStyle(h).fontSize);
  while (size > 48 && (h.scrollHeight > h.clientHeight + 1 || h.scrollWidth > h.clientWidth + 1)) {
    size -= 2;
    h.style.fontSize = size + 'px';
  }
  return {
    size,
    newsreader: document.fonts.check('300 80px Newsreader'),
    sans: document.fonts.check('600 19px "Instrument Sans"'),
    painting: Boolean(document.querySelector('.art > svg')) || [...document.images].some((img) => img.complete && img.naturalWidth > 0),
  };
})()`;

/* ---------- a minimal DevTools protocol client ---------- */

async function launchChrome() {
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME} (set CHROME=/path/to/chrome)`);
  const profile = await mkdtemp(join(tmpdir(), 'social-cards-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--force-color-profile=srgb', '--allow-file-access-from-files', 'about:blank',
  ], { stdio: 'ignore' });
  const close = async () => { chrome.kill('SIGKILL'); await sleep(200); await rm(profile, { recursive: true, force: true }).catch(() => {}); };
  try {
    let port;
    for (let i = 0; i < 100 && !port; i++) {
      await sleep(100);
      port = (await readFile(join(profile, 'DevToolsActivePort'), 'utf8').catch(() => '')).split('\n')[0];
    }
    if (!port) throw new Error('Chrome did not open its DevTools port');
    let target;
    for (let i = 0; i < 50 && !target; i++) {
      target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
      if (!target) await sleep(100);
    }
    if (!target) throw new Error('no page target in Chrome');
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let nextId = 1;
    const pending = new Map();
    const waiters = [];
    const problems = [];
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
        return;
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') problems.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ''}`.trim());
      if (msg.method === 'Runtime.exceptionThrown') problems.push(msg.params.exceptionDetails?.exception?.description ?? 'exception');
      for (const w of [...waiters]) if (w.method === msg.method) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg.params); }
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
    const next = (method) => new Promise((resolve) => waiters.push({ method, resolve }));
    return { send, next, problems, dir: profile, close: async () => { ws.close(); await close(); } };
  } catch (error) {
    await close();
    throw error;
  }
}

/* ---------- main ---------- */

const wanted = process.argv.slice(2);
const homeHtml = await readFile(new URL('index.html', root), 'utf8');
const css = await readFile(new URL('assets/styles.css', root), 'utf8');
const posts = (await readdir(new URL('blog/', root), { withFileTypes: true }))
  .filter((d) => d.isDirectory() && existsSync(new URL(`blog/${d.name}/index.html`, root)))
  .map((d) => `blog/${d.name}/index.html`)
  .sort();
const projects = (await readdir(new URL('projects/', root), { withFileTypes: true }))
  .filter((d) => d.isDirectory() && existsSync(new URL(`projects/${d.name}/index.html`, root)))
  .map((d) => `projects/${d.name}/index.html`)
  .sort();
const cards = [];
for (const rel of ['index.html', ...posts, ...projects]) {
  if (!wanted.length || wanted.includes(cardSlug(rel))) cards.push(await cardFor(rel, homeHtml));
}
if (!cards.length) { console.error(`no page matches ${wanted.join(', ')}`); process.exit(2); }

await mkdir(new URL(CARD_DIR, root), { recursive: true });
const chrome = await launchChrome();
let failed = false;
try {
  await chrome.send('Page.enable');
  await chrome.send('Runtime.enable');
  await chrome.send('Log.enable');
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  for (const card of cards) {
    chrome.problems.length = 0;
    // a file:// page, so that <base> resolves the painting's relative URL to the repository's files
    const page = join(chrome.dir, `card-${card.name}.html`);
    await writeFile(page, cardDocument(card, css));
    const loaded = chrome.next('Page.loadEventFired');
    await chrome.send('Page.navigate', { url: pathToFileURL(page).href });
    await Promise.race([loaded, sleep(20000)]);
    const fit = (await chrome.send('Runtime.evaluate', { expression: FIT, awaitPromise: true, returnByValue: true })).result.value;
    await sleep(300);
    const shot = await chrome.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
    const file = new URL(`${CARD_DIR}${card.name}.png`, root);
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    const { size } = await stat(file);
    const notes = [];
    if (!fit?.newsreader || !fit?.sans) { notes.push('web fonts did not load, fallback fonts used'); failed = true; }
    if (!fit?.painting) { notes.push('the painted vignette did not load'); failed = true; }
    if (size > MAX_BYTES) notes.push(`larger than ${MAX_BYTES / 1024} KB`);
    for (const p of chrome.problems) notes.push(p);
    console.log(`${CARD_DIR}${card.name}.png  ${WIDTH}×${HEIGHT}  ${Math.round(size / 1024)} KB  title ${fit?.size}px${notes.length ? `\n  warning: ${notes.join('\n  warning: ')}` : ''}`);
  }
} finally {
  await chrome.close();
}
if (failed) process.exitCode = 1;
