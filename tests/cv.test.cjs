const { test } = require('node:test');
const assert = require('node:assert/strict');
const Cv = require('../dist/cv-core.js');

test('les quatre actions produisent des consignes distinctes et préservent les faits', () => {
  const prompts = Object.keys(Cv.actions).map(mode => {
    const prepared = Cv.prepare(mode, 'Un poste en DevOps', 'Prioriser Kubernetes.');
    assert.match(prepared.prompt, /Respecte strictement les faits/);
    assert.match(prepared.input, /Un poste en DevOps/);
    return prepared.instructions;
  });
  assert.equal(new Set(prompts).size, 4);
  assert.match(prompts[1], /Préserve sa structure/);
});

test('une modification exige une consigne ou une offre', () => {
  assert.throws(() => Cv.prepare('edit', 'Un poste en DevOps'), /consigne/);
  assert.throws(() => Cv.prepare('generate', '  '), /Renseigne/);
});

test('le transfert du profil reprend le parcours sans importer les coordonnées', () => {
  const profile = Cv.profileText({
    name: 'Camille Laurent',
    headline: 'Ingénieure plateforme',
    experience: 'Mise en place de pipelines CI/CD',
    email: 'camille@example.org',
    website: 'https://example.org'
  });
  assert.match(profile, /Ingénieure plateforme/);
  assert.match(profile, /Expérience\nMise en place/);
  assert.doesNotMatch(profile, /example\.org|undefined/);
});

test('l’aperçu conserve le texte et distingue le titre, les rubriques et les puces', () => {
  const content = '# Camille Laurent\r\nParis, France\r\n\r\n**EXPÉRIENCE**\r\n- Mise en place de pipelines CI/CD';
  assert.deepEqual(Cv.documentLines(content), [
    { type: 'title', text: 'Camille Laurent' },
    { type: 'line', text: 'Paris, France' },
    { type: 'gap', text: '' },
    { type: 'heading', text: 'EXPÉRIENCE' },
    { type: 'bullet', text: 'Mise en place de pipelines CI/CD' }
  ]);
});
