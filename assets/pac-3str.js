// Progressive enhancement: the comparison and all report figures remain readable without JS.
const series = document.querySelector('.comparison-series');
const reveal = document.querySelector('#cloud-reveal');
if (series && reveal) {
  const updateComparison = () => {
    series.style.setProperty('--reveal', `${reveal.value}%`);
    reveal.setAttribute('aria-valuetext', `${reveal.value} % de chaque image d’entrée visible, sur les sept dates`);
  };
  reveal.addEventListener('input', updateComparison);
  // All dates share the same reveal. Touch gestures on the images scroll the timeline;
  // the native range supports touch and keyboard comparison without competing gestures.
  for (const comparison of series.querySelectorAll('.comparison-images')) {
    const revealAtPointer = (event) => {
      const bounds = comparison.getBoundingClientRect();
      reveal.value = String(Math.round(Math.min(100, Math.max(0, (event.clientX - bounds.left) / bounds.width * 100))));
      updateComparison();
    };
    comparison.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0 || event.pointerType === 'touch') return;
      comparison.setPointerCapture(event.pointerId);
      reveal.focus({ preventScroll: true });
      revealAtPointer(event);
    });
    comparison.addEventListener('pointermove', (event) => {
      if (comparison.hasPointerCapture(event.pointerId)) revealAtPointer(event);
    });
    comparison.addEventListener('pointerup', (event) => {
      if (comparison.hasPointerCapture(event.pointerId)) comparison.releasePointerCapture(event.pointerId);
    });
    comparison.addEventListener('dragstart', (event) => event.preventDefault());
    comparison.classList.add('is-interactive');
  }
  updateComparison();
  document.querySelector('.comparison-control').hidden = false;
}

const scenarioControls = document.querySelector('.result-controls');
const resultPanels = document.querySelector('.result-panels');
if (scenarioControls && resultPanels) {
  const buttons = Array.from(scenarioControls.querySelectorAll('button[data-scenario]'));
  const panels = Array.from(resultPanels.querySelectorAll('.result-panel'));
  const selectScenario = (button, announce = true) => {
    for (const control of buttons) control.setAttribute('aria-pressed', String(control === button));
    for (const panel of panels) panel.hidden = panel.id !== button.getAttribute('aria-controls');
    if (announce) document.querySelector('#result-announcement').textContent = `Scénario affiché : ${button.textContent}.`;
  };
  scenarioControls.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-scenario]');
    if (button && scenarioControls.contains(button)) selectScenario(button);
  });
  selectScenario(buttons[0], false);
  resultPanels.classList.add('is-interactive');
  scenarioControls.hidden = false;
}
