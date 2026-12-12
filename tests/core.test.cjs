const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=require('../dist/core.js');
const p={name:'Nina Delmas',headline:'DevOps',about:'Ligne 1\nLigne 2',skills:'CI, Kubernetes',email:'nina@example.org',website:'https://example.org'};
test('profil sauvegardé puis réimporté sans perte',()=>assert.deepEqual(A.unpack(A.pack(p)),A.clean(p)));
test('HTML autonome, contient les champs et aucun script externe',()=>{let h=A.html(p);assert.match(h,/Nina Delmas/);assert.match(h,/Ligne 1\nLigne 2/);assert.match(h,/mailto:nina@example.org/);assert.doesNotMatch(h,/<script|<link|<img|<iframe/);});
test('neutralisation du balisage dans tous les champs',()=>{let h=A.html({name:'<b>Nom</b>',skills:'<i>compétence</i>',about:'<u>texte</u>'});assert.match(h,/&lt;b&gt;Nom/);assert.match(h,/&lt;i&gt;compétence/);assert.match(h,/&lt;u&gt;texte/);});
test('liaisons limitées aux adresses attendues',()=>{assert.equal(A.link('file:///tmp/test'), '');assert.equal(A.link('https://user:pass@example.org'),'');assert.equal(A.email('a b@example.org'),'');assert.equal(A.link('https://example.org'),'https://example.org/');});
test('import refuse format, fichier corrompu et champ du mauvais type',()=>{for(const s of ['{','{}','{"schema":"ancrage-profile/1","profile":{"name":4}}'])assert.throws(()=>A.unpack(s));});
test('normalise nom de fichier et limite les champs',()=>{assert.equal(A.fileName('Élodie Noël'),'elodie-noel');assert.equal(A.clean({name:'n'.repeat(500)}).name.length,80);});

test('ajoute HTTPS aux domaines saisis sans protocole', () => {
  assert.equal(A.link('mon-domaine.fr/profil?lang=fr'), 'https://mon-domaine.fr/profil?lang=fr');
  assert.equal(A.link('münchen.de'), 'https://xn--mnchen-3ya.de/');
  assert.equal(A.link('camille@example.org'), '');
  assert.equal(A.link('javascript:alert(1)'), '');
  assert.equal(A.link('example.org\\autre'), '');
});
