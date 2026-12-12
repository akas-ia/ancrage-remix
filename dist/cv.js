'use strict';

const Cv = globalThis.AncrageCv;
const draftKey = 'ancrage.cv.draft.1';
const profileKey = 'ancrage.draft.1';
const element = id => document.getElementById(id);
const form = element('cv-form');
const source = element('cv-source');
const context = element('cv-context');
const result = element('cv-result');
const prompt = element('cv-prompt');
const promptPanel = element('cv-prompt-panel');
const prepareButton = element('cv-prepare');
const manualButton = element('cv-manual');
const exportButton = element('cv-export');
const printButton = element('cv-print');
const reuseButton = element('cv-reuse');

const localOptions = {
  expectedInputs: [{ type: 'text', languages: ['fr', 'en', 'es'] }],
  expectedOutputs: [{ type: 'text', languages: ['fr'] }]
};

let localReady = false;
let running = false;

function announce(id, message = '', isError = false) {
  const box = element(id);
  box.dataset.error = String(isError);
  box.textContent = message;
}

function read() {
  return { mode: form.elements.mode.value, source: source.value, context: context.value, result: result.value };
}

function save() {
  try {
    localStorage.setItem(draftKey, JSON.stringify(read()));
  } catch {
    // The CV remains editable and exportable when storage is disabled.
  }
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey));
    if (!saved) return;
    if (Object.hasOwn(Cv.actions, saved.mode)) form.elements.mode.value = saved.mode;
    for (const [field, key] of [[source, 'source'], [context, 'context'], [result, 'result']]) {
      if (typeof saved[key] === 'string') field.value = saved[key].slice(0, field.maxLength);
    }
  } catch {
    // Start with an empty CV if a previous local draft cannot be read.
  }
}

function displayMode() {
  const mode = form.elements.mode.value;
  element('cv-mode-hint').textContent = Cv.actions[mode].hint;
  const editing = mode === 'edit';
  const correcting = mode === 'correct';
  element('cv-context-label').textContent = editing ? 'Consigne de modification ou offre' : 'Poste visé ou offre (facultatif)';
  context.required = editing;
  context.parentElement.hidden = correcting;
  context.placeholder = editing
    ? 'Ex. Raccourcis la présentation et mets les missions Kubernetes en avant.'
    : 'Ex. DevOps Lead, environnement Kubernetes et GitOps.';
}

function setResultView(editing) {
  element('cv-paper').hidden = editing;
  element('cv-editor').hidden = !editing;
  element('cv-view').setAttribute('aria-pressed', String(!editing));
  element('cv-edit').setAttribute('aria-pressed', String(editing));
  if (editing) result.focus();
}

function renderDocument(text, paper) {
  const content = document.createDocumentFragment();
  let bullets;
  for (const line of Cv.documentLines(text)) {
    if (line.type === 'bullet') {
      if (!bullets) {
        bullets = document.createElement('ul');
        content.append(bullets);
      }
      const item = document.createElement('li');
      item.textContent = line.text;
      bullets.append(item);
      continue;
    }

    bullets = undefined;
    const tag = { title: 'h3', heading: 'h4', gap: 'div', line: 'p' }[line.type];
    const block = document.createElement(tag);
    if (line.type !== 'line') block.className = 'cv-document-' + line.type;
    if (line.type === 'gap') block.setAttribute('aria-hidden', 'true');
    block.textContent = line.text;
    content.append(block);
  }
  paper.replaceChildren(content);
}

function displayResult() {
  const text = result.value.trim();
  printButton.disabled = !text;
  exportButton.disabled = !text;
  reuseButton.disabled = !text;
  const paper = element('cv-document');
  paper.hidden = !text;
  element('cv-empty').hidden = !!text;
  if (text) renderDocument(text, paper);
  else paper.replaceChildren();
}

function displayActions() {
  prepareButton.textContent = running
    ? 'Préparation en cours…'
    : localReady ? 'Proposer avec l’IA locale' : 'Préparer la demande ChatGPT';
  prepareButton.disabled = running;
  manualButton.disabled = running;
  manualButton.hidden = !localReady;
}

function sourceChanged() {
  displayMode();
  promptPanel.hidden = true;
  announce('cv-status');
  save();
}

function preparedInput() {
  const values = read();
  if (!values.source.trim()) {
    announce('cv-status', 'Renseigne ton CV ou tes notes de parcours.', true);
    source.focus();
    return null;
  }
  if (values.mode === 'edit' && !values.context.trim()) {
    announce('cv-status', 'Ajoute une consigne ou une offre d’emploi pour modifier le CV.', true);
    context.focus();
    return null;
  }
  return Cv.prepare(values.mode, values.source, values.mode === 'correct' ? '' : values.context);
}

function showPrompt(prepared, message = '') {
  prompt.value = prepared.prompt;
  promptPanel.hidden = false;
  announce('cv-prompt-status', message);
  prompt.focus();
}

async function propose(prepared) {
  const initialDraft = JSON.stringify(read());
  running = true;
  displayActions();
  announce('cv-status', 'Le modèle du navigateur prépare une proposition…');
  let session;

  try {
    session = await globalThis.LanguageModel.create({
      ...localOptions,
      initialPrompts: [{ role: 'system', content: prepared.instructions }]
    });
    const text = (await session.prompt(prepared.input)).trim();
    if (JSON.stringify(read()) !== initialDraft) {
      announce('cv-status', 'Le document a changé pendant le traitement. Relance la génération.');
      return;
    }
    if (!text || text.length > result.maxLength) throw Error('Réponse incomplète');

    result.value = text;
    displayResult();
    save();
    announce('cv-status', 'Proposition prête à relire.');
    announce('cv-result-status', 'Proposition générée par le modèle du navigateur.');
    setResultView(false);
    element('cv-result-title').focus();
  } catch {
    if (JSON.stringify(read()) === initialDraft) {
      announce('cv-status', 'Le modèle du navigateur n’a pas pu traiter ce texte.', true);
      showPrompt(prepared);
    }
  } finally {
    running = false;
    displayActions();
    session?.destroy();
  }
}

async function checkLocalModel() {
  try {
    localReady = await globalThis.LanguageModel?.availability(localOptions) === 'available';
  } catch {
    localReady = false;
  }
  displayActions();
}

form.addEventListener('input', sourceChanged);
form.addEventListener('submit', event => {
  event.preventDefault();
  if (running) return;
  const prepared = preparedInput();
  if (!prepared) return;
  if (localReady) propose(prepared);
  else showPrompt(prepared);
});

manualButton.addEventListener('click', () => {
  const prepared = preparedInput();
  if (prepared) showPrompt(prepared);
});

element('cv-profile').addEventListener('click', () => {
  let profile;
  try {
    const saved = localStorage.getItem(profileKey);
    if (saved) profile = Cv.profileText(globalThis.Ancrage.unpack(saved));
  } catch {
    announce('cv-status', 'Impossible de relire le profil enregistré.', true);
    return;
  }
  if (!profile) {
    announce('cv-status', 'Aucun profil enregistré. Tu peux coller ton CV directement ici.', true);
    return;
  }
  if (source.value.trim() && !window.confirm('Remplacer le document de départ par ton profil ?')) return;
  source.value = profile;
  sourceChanged();
  announce('cv-status', 'Profil chargé. Tu peux compléter tes dates et ta formation ici.');
  source.focus();
});

element('cv-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(prompt.value);
    announce('cv-prompt-status', 'Demande copiée.');
  } catch {
    prompt.focus();
    prompt.select();
    announce('cv-prompt-status', 'Le texte est sélectionné. Copie-le avec ton clavier.');
  }
});

element('cv-view').addEventListener('click', () => setResultView(false));
for (const id of ['cv-edit', 'cv-start-edit', 'cv-paste-result']) {
  element(id).addEventListener('click', () => setResultView(true));
}

result.addEventListener('input', () => {
  displayResult();
  save();
  announce('cv-result-status');
});

reuseButton.addEventListener('click', () => {
  const text = result.value.trim();
  if (text.length > source.maxLength) {
    announce('cv-result-status', 'Ce texte dépasse la limite du document de départ. Raccourcis-le avant de le retravailler.', true);
    return;
  }
  if (source.value.trim() && !window.confirm('Remplacer le document de départ par la proposition ?')) return;
  source.value = text;
  sourceChanged();
  source.focus();
});

printButton.addEventListener('click', () => window.print());
exportButton.addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([result.value.trim() + '\n'], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'cv-ancrage.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
});

restore();
displayMode();
displayResult();
checkLocalModel();
