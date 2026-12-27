// Construction du site : chaque fichier de app/pages/*.html devient une page à la racine du dépôt
// (même adresse qu'avant : temperatures.html, labo.html…). GitHub Pages sert ensuite la racine.
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dossierPages = resolve(__dirname, 'pages');
const pages = Object.fromEntries(
  readdirSync(dossierPages).filter(f => f.endsWith('.html')).map(f => [f.replace('.html', ''), resolve(dossierPages, f)])
);

// <!-- tete --> dans une page est remplacé par l'en-tête commun (polices, scripts partagés, styles)
const teteCommune = readFileSync(resolve(__dirname, 'src/tete.html'), 'utf8');
const scriptsFin = readFileSync(resolve(__dirname, 'src/scripts-fin.html'), 'utf8');
const partiesCommunes = {
  name: 'parties-communes',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace('<!-- tete -->', teteCommune).replace('<!-- scripts-fin -->', scriptsFin)
  }
};

// On ne supprime JAMAIS les anciens fichiers de app-assets : un téléphone qui a encore l'ancienne page
// en mémoire (cache de quelques minutes) doit pouvoir charger les fichiers qu'elle demande.

// responsive.css et theme.css doivent passer APRÈS le CSS des pages (comme avant) : ajoutés à la fin de <head>
const stylesSite = {
  name: 'styles-site',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => html.replace('</head>', (html.includes('<!-- sans-responsive -->') ? '' : '<link rel="stylesheet" href="responsive.css?v=1">\n') + '<link rel="stylesheet" href="theme.css?v=5">\n</head>')
  }
};

export default defineConfig({
  root: dossierPages,
  base: './',
  plugins: [vue(), partiesCommunes, stylesSite],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  build: {
    outDir: resolve(__dirname, '..'),
    emptyOutDir: false,          // ne jamais effacer le reste du site
    assetsDir: 'app-assets',
    rollupOptions: {
      input: pages,
      // Fichiers partagés nommés clairement : vue (le framework) et commun (outils du site)
      output: { manualChunks: (id) => (id.includes('node_modules') || id.includes('export-helper')) ? 'vue' : (id.includes('/src/lib/') || id.includes('/src/components/') || id.includes('/src/styles/')) ? 'commun' : undefined }
    }
  }
});
