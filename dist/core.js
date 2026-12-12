(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Ancrage = api;
})(globalThis, function () {
  'use strict';

  const fields = { name: 80, location: 80, headline: 130, about: 1200, experience: 1600, skills: 240, website: 240, email: 130 };
  const schema = 'ancrage-profile/1';

  function clean(input) {
    const profile = {};
    for (const [key, limit] of Object.entries(fields)) {
      profile[key] = typeof input?.[key] === 'string' ? input[key].trim().slice(0, limit) : '';
    }
    return profile;
  }

  function pack(input) {
    return JSON.stringify({ schema, profile: clean(input) }, null, 2) + '\n';
  }

  function unpack(source) {
    if (typeof source !== 'string' || source.length > 35000) throw Error('Fichier trop volumineux.');
    let data;
    try {
      data = JSON.parse(source);
    } catch {
      throw Error('Ce fichier ne contient pas de JSON valide.');
    }
    if (!data || data.schema !== schema || !data.profile || typeof data.profile !== 'object' || Array.isArray(data.profile)) {
      throw Error('Ce fichier ne correspond pas au format Ancrage.');
    }
    if (Object.keys(fields).some(key => key in data.profile && typeof data.profile[key] !== 'string')) {
      throw Error('Un champ du profil a un format invalide.');
    }
    return clean(data.profile);
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function link(value) {
    if (!value || /[\s\\]/u.test(value)) return '';
    const hasProtocol = /^https?:\/\//i.test(value);
    const isDomain = /^(?:[\p{L}\d-]+\.)+[\p{L}\d-]+(?::\d+)?(?:[/?#]|$)/u.test(value);
    if (!hasProtocol && !isDomain) return '';

    try {
      const url = new URL(hasProtocol ? value : 'https://' + value);
      return url.hostname && !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  function email(value) {
    return /^[a-z0-9._+\-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value) ? value : '';
  }

  function initials(value) {
    return value.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0] || '').join('').toUpperCase() || 'A';
  }

  function profileSection(title, value, heading) {
    if (!value) return '';
    return '<section class="prof-section"><' + heading + '>' + title + '</' + heading + '><p>' + escapeHtml(value) + '</p></section>';
  }

  function render(input, preview = false) {
    const profile = clean(input);
    const name = profile.name || (preview ? 'Ton nom' : 'Profil professionnel');
    const headline = profile.headline || (preview ? 'Ton titre professionnel' : '');
    const heading = preview ? 'h3' : 'h1';
    const subheading = preview ? 'h4' : 'h2';
    const url = link(profile.website);
    const mail = email(profile.email);
    const tags = profile.skills.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 16);

    const skills = tags.length
      ? '<section class="prof-section"><' + subheading + '>Compétences</' + subheading + '><ul class="tags">'
        + tags.map(tag => '<li>' + escapeHtml(tag) + '</li>').join('') + '</ul></section>'
      : '';
    const contact = url || mail
      ? '<div class="contact">'
        + (url ? '<a href="' + escapeHtml(url) + '" rel="noopener noreferrer">Site ou portfolio</a>' : '')
        + (mail ? '<a href="mailto:' + escapeHtml(mail) + '">Contacter</a>' : '') + '</div>'
      : '';
    const empty = preview && !Object.values(profile).some(Boolean);

    return '<article class="profile"><div class="profile-cover" aria-hidden="true"></div><div class="profile-body">'
      + '<div class="avatar" aria-hidden="true">' + escapeHtml(initials(profile.name)) + '</div>'
      + '<' + heading + ' class="profile-name">' + escapeHtml(name) + '</' + heading + '>'
      + (headline ? '<p class="profile-role">' + escapeHtml(headline) + '</p>' : '')
      + (profile.location ? '<p class="profile-location">' + escapeHtml(profile.location) + '</p>' : '')
      + (empty ? '<p class="profile-empty">Renseigne les champs de l’éditeur pour voir ton profil ici.</p>' : '')
      + profileSection('Présentation', profile.about, subheading)
      + profileSection('Expérience', profile.experience, subheading)
      + skills + contact + '</div></article>';
  }

  const pageStyles = [
    '*{box-sizing:border-box}',
    'body{margin:0;background:#e5ebf6;color:#172541;font:16px/1.5 "Segoe UI",Arial,sans-serif;overflow-wrap:anywhere}',
    'main{width:min(100% - 32px,760px);margin:clamp(16px,7vh,65px) auto}',
    '.profile{overflow:hidden;border-radius:15px;background:#fff;box-shadow:0 12px 29px #21375421}',
    '.profile-cover{height:clamp(54px,11vw,100px);background:repeating-linear-gradient(128deg,transparent 0 19px,#c0d2ff36 20px 21px,transparent 22px 39px),linear-gradient(110deg,#182a4e,#3461b3)}',
    '.profile-body{padding:0 clamp(16px,5vw,47px) 32px}',
    '.avatar{position:relative;display:grid;place-items:center;width:61px;height:61px;margin-top:-30px;border:3px solid #fff;border-radius:9px;background:#eaf0ff;color:#1b3d93;font:700 1.35rem/1 Georgia,serif}',
    '.profile-name{margin:10px 0 0;color:#172541;font:400 clamp(2rem,7vw,3.8rem)/1.04 Georgia,serif;letter-spacing:-.048em}',
    '.profile-role{margin:6px 0 0;color:#274d91;font-weight:650}',
    '.profile-location{margin:4px 0 0;color:#52617a;font-size:.875rem}',
    '.prof-section{margin-top:19px;padding-top:13px;border-top:1px solid #dce3ee}',
    '.prof-section h2{margin:0 0 4px;color:#1c3e78;font-size:1rem}',
    '.prof-section p{margin:0;white-space:pre-wrap}',
    '.tags{display:flex;flex-wrap:wrap;gap:6px;list-style:none;margin:7px 0 0;padding:0}',
    '.tags li,.contact a{padding:3px 9px;border-radius:20px;background:#edf2ff;color:#254585;font-size:.875rem;font-weight:600}',
    '.contact{display:flex;gap:7px;flex-wrap:wrap;margin-top:19px}',
    '.contact a:focus-visible{outline:2px solid #254585;outline-offset:3px}',
    '@media print{body{background:white}main{width:100%;margin:0}.profile{box-shadow:none}}'
  ].join('\n');

  function html(input) {
    const profile = clean(input);
    return '<!doctype html>\n<html lang="fr"><head><meta charset="utf-8">'
      + '<meta name="viewport" content="width=device-width,initial-scale=1">'
      + '<meta name="referrer" content="no-referrer">'
      + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'
      + '<title>' + escapeHtml(profile.name || 'Profil professionnel') + '</title>'
      + '<style>' + pageStyles + '</style></head><body><main>'
      + render(profile) + '</main></body></html>\n';
  }

  function fileName(value) {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'profil';
  }

  return { fields, clean, pack, unpack, render, html, fileName, link, email };
});
