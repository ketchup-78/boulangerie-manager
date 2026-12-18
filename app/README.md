# Code source des pages (Vue 3 + Vite)

- `pages/<nom>.html` : squelette de chaque page (en-tête + `<main id="app">`).
- `src/pages/<Nom>.vue` : le contenu et le fonctionnement de la page.
- `src/lib/base.js` : outils communs (Supabase, dates, démarrage d'une page).
- `src/styles/base.css` : styles communs.

Construire le site : `cd app && npm install && npm run build`
→ les pages sont écrites à la racine du dépôt (mêmes adresses qu'avant), le JS/CSS dans `app-assets/`.
Les scripts partagés (profil.js, notif.js, theme.js, supabase-config.js…) restent à la racine et sont chargés normalement.
