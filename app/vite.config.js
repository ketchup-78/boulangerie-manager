// Construction du site : chaque fichier de app/pages/*.html devient une page à la racine du dépôt
// (même adresse qu'avant : temperatures.html, labo.html…). GitHub Pages sert ensuite la racine.
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { readdirSync, readFileSync, rmSync } from 'node:fs';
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

// Vide l'ancien dossier app-assets avant chaque construction (sinon les vieux fichiers s'accumulent)
const nettoyerAssets = { name: 'nettoyer-assets', buildStart: () => rmSync(resolve(__dirname, '../app-assets'), { recursive: true, force: true }) };

// responsive.css et theme.css doivent passer APRÈS le CSS des pages (comme avant) : ajoutés à la fin de <head>
const stylesSite = {
  name: 'styles-site',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => html.replace('</head>', (html.includes('<!-- sans-responsive -->') ? '' : '<link rel="stylesheet" href="responsive.css?v=1">\n') + '<link rel="stylesheet" href="theme.css?v=4">\n</head>')
  }
};

export default defineConfig({
  root: dossierPages,
  base: './',
  plugins: [vue(), partiesCommunes, stylesSite, nettoyerAssets],
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  build: {
    outDir: resolve(__dirname, '..'),
    emptyOutDir: false,          // ne jamais effacer le reste du site
    assetsDir: 'app-assets',
    rollupOptions: { input: pages }
  }
});
