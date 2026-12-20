// Outils communs à toutes les pages (avec profil employé)
import { createApp } from 'vue';
import '@/styles/base.css';
import '@/lib/notif.js';                       // bulles de messages et confirmations
import { demanderProfil } from '@/lib/profil.js';
import { preparerEntete } from '@/lib/entete.js';
import '@/lib/sans-zoom.js';

export { db } from '@/lib/supabase.js';

// Date au format AAAA-MM-JJ selon l'heure LOCALE (toISOString() donnerait encore « hier » juste après minuit)
export function dateLocale(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// « Été » → « ete » : pour chercher sans se soucier des accents ni des majuscules
export const sansAccent = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// 2026-12-18 → 18/12/2026
export const dateFr = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

// « vendredi 18 décembre » avec une majuscule
export const jourLong = (d = new Date()) => {
  const t = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// Paramètre d'adresse (?atelier=patisserie…)
export const parametre = (nom) => new URLSearchParams(location.search).get(nom);

// Texte tapé → nombre (« 4,5 » → 4.5) ; vide ou invalide → null
export const nombre = (t) => {
  const v = parseFloat(String(t ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(v) ? v : null;
};

// Monte un composant Vue dans <main id="app">
export function monter(Composant, props) {
  createApp(Composant, props).mount('#app');
}

// Démarre une page : haut de page, profil (« Qui es-tu ? » si besoin), puis le composant de la page
// options.retourAccueil : après 5 min sans activité, retour à l'accueil au lieu de « Qui es-tu ? »
export async function demarrerPage(Composant, atelier, options = {}) {
  preparerEntete();
  const profil = await demanderProfil(atelier, options);
  monter(Composant, { profil, atelier });
}

export { preparerEntete };
