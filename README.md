# Ancrage

Atelier de profils professionnels portables. Ouvrir dist/index.html dans un navigateur moderne ou présenter dist via un serveur statique. Aucun build, compte ni service tiers requis. Les données saisies restent dans le stockage du navigateur ; les téléchargements HTML et JSON sont générés sur l’appareil.

- HTML : page de profil autonome, sans dépendance, publiable sur un hébergeur statique après contrôle des données visibles.
- JSON : sauvegarde format ancrage-profile/1 et rechargement dans l’éditeur.
- Tests : node --test tests/*.test.cjs.

L’atelier ne propose pas encore de réseau, d’annuaire, de messagerie, de vérification d’identité ou de synchronisation.
