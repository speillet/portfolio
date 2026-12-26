// Progressive enhancement: without JS, both layers stay visible above the images.
// Classic scripts share one global scope with main.js: the block keeps these names local.
{
  const compare = document.querySelector('.roof-compare');
  const controls = compare?.querySelector('.roof-controls');
  if (compare && controls) {
    const status = document.querySelector('#roof-announcement');
    controls.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-layer]');
      if (!button || !controls.contains(button)) return;
      const shown = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(shown));
      compare.classList.toggle(`hide-${button.dataset.layer}`, !shown);
      if (status) status.textContent = `${button.dataset.label} ${shown ? 'affichée' : 'masquée'}.`;
    });
    compare.classList.add('is-interactive');
    controls.hidden = false;
  }
}
