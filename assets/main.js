const map = document.querySelector('.map-panel');
const controls = document.querySelector('.layer-controls');
const layers = {
  land: {
    title: 'Reading the landscape',
    description: 'From pixels to land cover.',
    number: '01 / 03',
    hour: 'Dawn light',
  },
  satellite: {
    title: 'Following change over time',
    description: 'Satellite imagery, season after season.',
    number: '02 / 03',
    hour: 'Morning haze',
  },
  agents: {
    title: 'Connecting questions to maps',
    description: 'Find data. Choose tools. Analyse. Map.',
    number: '03 / 03',
    hour: 'Dusk light',
  },
};

const setText = (selector, text) => {
  const element = document.querySelector(selector);
  if (element) element.textContent = text;
};

const showCaption = (layer) => {
  setText('#layer-title', layer.title);
  setText('#layer-description', layer.description);
  setText('#layer-number', layer.number);
  setText('#layer-hour', layer.hour);
};

// Show one light of the painting. Clicks and ?mode= links share this path;
// only clicks are announced in the live region.
const selectLayer = (name, { announce = true } = {}) => {
  if (!Object.prototype.hasOwnProperty.call(layers, name)) return;
  const layer = layers[name];
  map.dataset.mode = name;
  for (const control of controls.querySelectorAll('button[data-layer]')) {
    control.setAttribute('aria-pressed', String(control.dataset.layer === name));
  }
  showCaption(layer);
  if (announce) setText('#layer-announcement', `${layer.title}. ${layer.description}`);
};

// The caption keeps the height of its tallest light, so the buttons below it never move
// when another light's texts wrap onto more lines. Measured with each light's texts in
// place (synchronously, nothing is painted in between), again once the fonts have
// arrived and whenever the caption's width changes.
const captionText = document.querySelector('.map-caption > div');
let captionWidth = 0;
const reserveCaption = () => {
  captionWidth = captionText.parentElement.clientWidth;
  captionText.style.minHeight = '';
  let tallest = 0;
  for (const layer of Object.values(layers)) {
    showCaption(layer);
    tallest = Math.max(tallest, captionText.getBoundingClientRect().height);
  }
  showCaption(layers[map.dataset.mode] || layers.land);
  captionText.style.minHeight = `${Math.ceil(tallest * 64) / 64}px`; // layout works in 1/64 px
};

if (map && controls) {
  controls.hidden = false;
  if (captionText) {
    reserveCaption();
    if (document.fonts) document.fonts.ready.then(reserveCaption);
    let queued = false;
    window.addEventListener('resize', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        if (captionText.parentElement.clientWidth !== captionWidth) reserveCaption();
      });
    });
  }
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-layer]');
    if (button && controls.contains(button)) selectLayer(button.dataset.layer);
  });
  // Link straight to a light: ?mode=land, ?mode=satellite or ?mode=agents.
  const requested = new URLSearchParams(window.location.search).get('mode');
  if (requested) selectLayer(requested, { announce: false });
}

// Article: mark the section being read in the table of contents. A section is
// current while it crosses a band near the top of the viewport; between two
// sections the last one stays marked, and at the end of the page the last
// section is marked even if it is too short to reach the band.
const toc = document.querySelector('.article-sidebar nav');
if (toc && 'IntersectionObserver' in window) {
  const sidebar = toc.closest('.article-sidebar');
  const links = new Map(Array.from(toc.querySelectorAll('a[href^="#"]'), (link) => [decodeURIComponent(link.hash.slice(1)), link]));
  const sections = Array.from(links.keys(), (id) => document.getElementById(id)).filter(Boolean);
  const inBand = new Set();
  let atEnd = false;
  let currentId = null;

  const update = () => {
    const current = atEnd ? sections[sections.length - 1] : sections.find((section) => inBand.has(section));
    if (!current || current.id === currentId) return;
    currentId = current.id;
    links.forEach((link, id) => {
      if (id === currentId) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    // keep the marked link in view when the contents list is taller than the screen
    const link = links.get(currentId);
    if (sidebar && link && sidebar.scrollHeight > sidebar.clientHeight) {
      const top = link.offsetTop - sidebar.clientHeight / 3;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      sidebar.scrollTo({ top: Math.max(0, top), behavior: calm ? 'auto' : 'smooth' });
    }
  };

  const band = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) inBand.add(entry.target);
      else inBand.delete(entry.target);
    }
    update();
  }, { rootMargin: '-15% 0px -70% 0px' });
  sections.forEach((section) => band.observe(section));

  const footer = document.querySelector('.site-footer');
  if (footer && sections.length) {
    new IntersectionObserver(([entry]) => {
      atEnd = entry.intersectionRatio > 0.9;
      update();
    }, { threshold: [0, 0.9, 1] }).observe(footer);
  }
}

const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();
