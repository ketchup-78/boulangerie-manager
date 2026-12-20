# Code source du site (Vue 3 + Vite)

- `pages/<nom>.html` : squelette de chaque page (en-tête + `<main id="app">`).
- `src/pages/<Nom>.vue` + `src/pages/<nom>.js` : le contenu et le démarrage de chaque page.
- `src/components/` : morceaux partagés (Icone, Notifications, ChoixProfil, ListeTaches, SuggestionRecette…).
- `src/lib/` : outils partagés
  - `base.js` (dates, nombres, démarrage d'une page), `supabase.js` (base de données)
  - `profil.js` (« Qui es-tu ? », inactivité, notifications téléphone), `entete.js` (haut de page)
  - `notif.js` (messages, confirmations), `pdf.js` (téléchargements PDF), `taches.js`, `icones.js`, `apparence.js`, `sans-zoom.js`
- `src/styles/base.css` : styles communs ; `theme.css` et `responsive.css` (racine) : thème du site.

Restent à la racine, volontairement : `supabase-config.js` (réglages de la base) et `apparence.js`
(minuscule, chargé tout en haut pour appliquer le mode sombre avant l'affichage).

Construire le site : `cd app && npm install && npm run build`
→ les pages sont écrites à la racine du dépôt (mêmes adresses), le JS/CSS dans `app-assets/` (jamais vidé : les téléphones qui ont encore une ancienne page en mémoire doivent pouvoir charger ses fichiers).
