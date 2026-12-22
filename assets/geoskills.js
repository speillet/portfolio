// Progressive enhancement: the catalog and default install commands also work without JS.
const familyControls = document.querySelector('.geo-family-controls');
const familyPanels = [...document.querySelectorAll('.geo-family')];
if (familyControls && familyPanels.length) {
  const buttons = [...familyControls.querySelectorAll('button[data-family]')];
  const showFamily = id => {
    familyPanels.forEach(panel => { panel.hidden = panel.id !== id; });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.family === id)));
  };
  buttons.forEach(button => button.addEventListener('click', () => showFamily(button.dataset.family)));
  document.querySelector('.geo-families').classList.add('is-interactive');
  showFamily(buttons[0].dataset.family);
  familyControls.hidden = false;
}

const installer = document.querySelector('.geo-config');
if (installer) {
  const agent = installer.querySelector('[name="agent"]');
  const scope = installer.querySelector('[name="scope"]');
  const globalInstall = installer.querySelector('[name="global"]');
  const commands = {
    single: 'ignfab/geoskills --skill geopf-wfs-download',
    access: 'https://github.com/ignfab/geoskills/tree/main/skills/2-access',
    all: 'ignfab/geoskills',
  };
  const updateCommand = () => {
    const target = agent.value ? ` -a ${agent.value}` : '';
    document.querySelector('#install-command').textContent = `npx skills add ${commands[scope.value]}${target}${globalInstall.checked ? ' -g' : ''}`;
    document.querySelector('#install-scope-note').textContent = globalInstall.checked
      ? 'Installation pour votre compte utilisateur, disponible dans vos différents projets. Ouvrez ensuite une nouvelle session de votre agent.'
      : 'Installation dans le projet courant : lancez cette commande depuis son dossier. Ouvrez ensuite une nouvelle session de votre agent.';
  };
  installer.addEventListener('change', updateCommand);
  installer.addEventListener('submit', event => event.preventDefault());
  updateCommand();
  installer.hidden = false;
}

const copyStatus = document.querySelector('#copy-status');
if (navigator.clipboard?.writeText) {
  document.querySelectorAll('[data-copy]').forEach(button => {
    const label = button.textContent;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const target = document.getElementById(button.dataset.copy);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        copyStatus.textContent = `${button.dataset.copy.startsWith('prompt-') ? 'Exemple de demande copié' : 'Commande copiée'} dans le presse-papiers.`;
        button.textContent = 'Copié ✓';
        clearTimeout(button.copyTimer);
        button.copyTimer = setTimeout(() => { button.textContent = label; }, 2000);
      } catch {
        copyStatus.textContent = 'La copie automatique est indisponible. Vous pouvez sélectionner et copier le texte directement.';
      }
    });
  });
}
