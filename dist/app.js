'use strict';

const Ancrage = globalThis.Ancrage;
const draftKey = 'ancrage.draft.1';
const form = document.querySelector('#form');
const preview = document.querySelector('#preview');
const storage = document.querySelector('#storage');
const fileInput = document.querySelector('#file');
const clearButton = document.querySelector('#clear');
const dialog = document.querySelector('#confirm-dialog');

const example = {
  name: 'Camille Laurent',
  location: 'Paris, France',
  headline: 'Ingénieure plateforme · Cloud et DevOps',
  about: 'J’aide les équipes à déployer leurs applications plus facilement. Je conçois des plateformes Kubernetes, des pipelines et des outils qui rendent les équipes autonomes.',
  experience: 'Ingénieure plateforme · Atelier Nord (fictif)\nCréation d’un parcours de déploiement partagé et accompagnement des équipes lors des mises en production.',
  skills: 'Kubernetes, CI/CD, Terraform, Observabilité',
  website: '',
  email: ''
};

function readProfile() {
  return Ancrage.clean(Object.fromEntries(new FormData(form)));
}

function applyProfile(profile) {
  for (const name of Object.keys(Ancrage.fields)) {
    form.elements.namedItem(name).value = profile[name] ?? '';
  }
}

function announce(id, message = '', isError = false) {
  const box = document.getElementById(id);
  box.dataset.error = String(isError);
  box.textContent = message;
}

function refresh(profile) {
  preview.innerHTML = Ancrage.render(profile, true);
  clearButton.disabled = !Object.values(profile).some(Boolean);
}

function showStorage(message, state) {
  storage.textContent = message;
  storage.parentElement.classList.toggle('is-saved', state === 'saved');
  storage.parentElement.classList.toggle('is-error', state === 'error');
}

function saveDraft(profile) {
  try {
    if (Object.values(profile).some(Boolean)) {
      localStorage.setItem(draftKey, Ancrage.pack(profile));
      showStorage('Enregistré sur cet appareil', 'saved');
    } else {
      localStorage.removeItem(draftKey);
      showStorage('Brouillon local');
    }
  } catch {
    showStorage('Sauvegarde indisponible', 'error');
  }
}

function restoreDraft() {
  try {
    const saved = localStorage.getItem(draftKey);
    if (saved) {
      applyProfile(Ancrage.unpack(saved));
      showStorage('Enregistré sur cet appareil', 'saved');
    }
  } catch {
    showStorage('Impossible de relire le brouillon', 'error');
  }
  refresh(readProfile());
}

const validation = {
  name: value => value ? '' : 'Indique ton nom pour télécharger la page HTML.',
  website: value => !value || Ancrage.link(value) ? '' : 'Saisis une adresse web valide, par exemple mon-domaine.fr.',
  email: value => !value || Ancrage.email(value) ? '' : 'Vérifie l’adresse e-mail.'
};

function showFieldError(name, message = '') {
  const field = form.elements.namedItem(name);
  const error = document.getElementById(name + '-error');
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
  error.textContent = message;
  error.hidden = !message;
}

function validateHtml(profile) {
  let firstInvalidField;
  for (const [name, validate] of Object.entries(validation)) {
    const message = validate(profile[name]);
    showFieldError(name, message);
    if (message && !firstInvalidField) firstInvalidField = form.elements.namedItem(name);
  }
  if (!firstInvalidField) return true;
  firstInvalidField.focus();
  announce('export-feedback', 'Vérifie les champs signalés dans l’éditeur.', true);
  return false;
}

function download(format) {
  const profile = readProfile();
  const isHtml = format === 'html';
  if (isHtml && !validateHtml(profile)) return;
  if (!isHtml && !Object.values(profile).some(Boolean)) {
    announce('export-feedback', 'Renseigne au moins un champ pour exporter le brouillon.', true);
    return;
  }

  let objectUrl;
  const anchor = document.createElement('a');
  try {
    const content = isHtml ? Ancrage.html(profile) : Ancrage.pack(profile);
    const type = isHtml ? 'text/html;charset=utf-8' : 'application/json;charset=utf-8';
    objectUrl = URL.createObjectURL(new Blob([content], { type }));
    anchor.href = objectUrl;
    anchor.download = Ancrage.fileName(profile.name) + '.' + format;
    document.body.append(anchor);
    anchor.click();
    announce('export-feedback', 'Fichier généré · ' + anchor.download);
  } catch {
    announce('export-feedback', 'Impossible de générer le fichier. Réessaie depuis le navigateur.', true);
  } finally {
    anchor.remove();
    if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
  }
}

function confirmChange(title, description, label) {
  if (typeof dialog.showModal !== 'function') return Promise.resolve(window.confirm(description));
  dialog.querySelector('#confirm-title').textContent = title;
  dialog.querySelector('#confirm-text').textContent = description;
  dialog.querySelector('#confirm-action').textContent = label;
  dialog.returnValue = 'cancel';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
    dialog.showModal();
  });
}

function updateDraft(profile, message) {
  applyProfile(profile);
  for (const name of Object.keys(validation)) showFieldError(name);
  saveDraft(profile);
  refresh(profile);
  announce('export-feedback');
  announce('editor-feedback', message);
}

async function replaceDraft(profile, message) {
  if (!clearButton.disabled) {
    const confirmed = await confirmChange(
      'Remplacer le brouillon ?',
      'Les informations actuellement dans l’éditeur seront remplacées.',
      'Remplacer'
    );
    if (!confirmed) return;
  }
  updateDraft(profile, message);
}

form.addEventListener('submit', event => event.preventDefault());
form.addEventListener('input', event => {
  const profile = readProfile();
  const name = event.target.name;
  if (event.target.getAttribute('aria-invalid') === 'true') showFieldError(name, validation[name](profile[name]));
  refresh(profile);
  saveDraft(profile);
  announce('editor-feedback');
  announce('export-feedback');
});

document.querySelector('#example').addEventListener('click', () => {
  replaceDraft(example, 'Exemple fictif chargé. Tu peux modifier chaque champ.');
});

clearButton.addEventListener('click', async () => {
  const confirmed = await confirmChange(
    'Effacer le brouillon ?',
    'Les champs de l’éditeur seront vidés sur cet appareil.',
    'Effacer'
  );
  if (confirmed) {
    updateDraft({}, 'Brouillon effacé.');
    form.elements.namedItem('name').focus();
  }
});

document.querySelector('#html').addEventListener('click', () => download('html'));
document.querySelector('#json').addEventListener('click', () => download('json'));
document.querySelector('#import').addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', async () => {
  const [file] = fileInput.files;
  fileInput.value = '';
  if (!file) return;
  try {
    if (file.size > 100000) throw Error('Ce fichier dépasse la limite de taille.');
    const profile = Ancrage.unpack(await file.text());
    await replaceDraft(profile, 'Profil JSON réimporté.');
  } catch (error) {
    announce('editor-feedback', error.message || 'Impossible de lire ce fichier JSON.', true);
  }
});

restoreDraft();
