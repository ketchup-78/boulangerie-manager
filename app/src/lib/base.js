// Outils communs à toutes les pages
import { createApp } from 'vue';
import '@/styles/base.css';

// Client Supabase (créé par supabase-config.js)
// (supabase-config.js le déclare avec « const » : on le lit directement, window en secours)
// eslint-disable-next-line no-undef
export const db = () => (typeof supabaseClient !== 'undefined' ? supabaseClient : window.supabaseClient);

// Date du jour au format AAAA-MM-JJ (heure locale)
export const dateLocale = (d) => window.dateLocale(d);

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

// Démarre une page : vérifie le profil puis affiche le composant Vue dans <main id="app">
export function demarrerPage(Composant, atelier) {
  window.initProfil((profil) => {
    window.profilActuel = profil;
    const app = createApp(Composant, { profil, atelier });
    app.config.globalProperties.window = window; // pour <Icone> et les fonctions globales (toastOk, demanderConfirmation…)
    app.mount('#app');
  }, atelier);
}

// Texte tapé → nombre (« 4,5 » → 4.5) ; vide ou invalide → null
export const nombre = (t) => {
  const v = parseFloat(String(t ?? '').replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(v) ? v : null;
};
