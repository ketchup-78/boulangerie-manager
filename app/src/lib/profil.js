// Profil de la personne sur cet appareil (gardé en mémoire jusqu'à « changer de profil »).
// demanderProfil(service) → la personne choisie (écran « Qui es-tu ? » si besoin, components/ChoixProfil.vue)
import { createApp, h } from 'vue';
import { db } from '@/lib/supabase.js';
import { avertir } from '@/lib/notif.js';
import ChoixProfil from '@/components/ChoixProfil.vue';

export const estApprenti = (p) => !!(p && (p.apprenti || (p.nom || '').trim().toLowerCase() === 'lola apprentie'));

export function getProfil() {
  try { return JSON.parse(localStorage.getItem('bm_profil')) || null; } catch (e) { return null; }
}
export function effacerProfil() {
  localStorage.removeItem('bm_profil');
  location.reload();
}
// Les boutons « profil » du haut de page (en dehors de Vue) appellent effacerProfil()
window.effacerProfil = effacerProfil;

// Sur un téléphone personnel (case cochée au choix du profil), on garde le profil
export const resteConnecte = () => { try { return localStorage.getItem('bm_rester_connecte') === '1'; } catch (e) { return false; } };

// Tablette partagée : après 5 minutes sans toucher l'écran, on redemande « Qui es-tu ? »
// (ou retour à l'accueil si la page l'a demandé avec retourAccueil)
let minuteur = null, retourAccueil = false;
function relancerMinuteur() {
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { if (retourAccueil) location.href = 'index.html'; else effacerProfil(); }, 5 * 60 * 1000);
}
function surveillerInactivite() {
  if (resteConnecte() || minuteur) return;
  relancerMinuteur();
  ['click', 'touchstart', 'keydown'].forEach(evt => document.addEventListener(evt, relancerMinuteur));
}

// ---------- Notifications téléphone (tâches assignées) ----------
const CLE_PUBLIQUE_PUSH = 'BAlwR77c6otDJCxauGxq_5xTO08qytQ_jG7T875M7pdTUvzxWHhlnYRDAKVfh-bXatKain4J4rJlrxjyiPTYKB8';
function cleEnOctets(base64url) {
  const b64 = (base64url + '='.repeat((4 - base64url.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}
async function enregistrerAbonnementPush(employe) {
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  let abo = await reg.pushManager.getSubscription();
  if (!abo) abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(CLE_PUBLIQUE_PUSH) });
  const j = abo.toJSON();
  await db().from('abonnements_push').upsert([{
    employe_nom: employe.nom, service: employe.service || null,
    endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth
  }], { onConflict: 'endpoint' });
}
function proposerNotifications(employe) {
  if (!employe || employe.service === 'vente') return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  if (Notification.permission === 'denied') return;
  if (Notification.permission === 'granted') { enregistrerAbonnementPush(employe).catch(() => {}); return; }
  if (document.getElementById('bouton-notifs')) return;
  // Bouton « Activer les notifications » en bas de l'écran
  const zone = document.createElement('div');
  document.body.appendChild(zone);
  const app = createApp({
    render: () => h('button', {
      id: 'bouton-notifs',
      style: 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9000;border:none;background:#D81B7B;color:#fff;padding:16px;border-radius:14px;font-size:17px;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.25);',
      onClick: async () => {
        const reponse = await Notification.requestPermission();
        app.unmount(); zone.remove();
        if (reponse === 'granted') {
          try { await enregistrerAbonnementPush(employe); avertir('Notifications activées'); }
          catch (e) { avertir('Impossible d\'activer : ' + e.message); }
        }
      }
    }, 'Activer les notifications')
  });
  app.mount(zone);
}

// Initiales dans la pastille du haut de page (« HU » pour Hugo, « LA » pour Lola apprentie)
export function initiales(nom) {
  const m = (nom || '').trim().split(/\s+/).filter(Boolean);
  return ((m[0] || '?')[0] + (m.length > 1 ? m[1][0] : (m[0] || '')[1] || '')).toUpperCase();
}
// Nom dans le petit bandeau et initiales dans la pastille profil (en haut de page)
function afficherBandeauProfil(employe) {
  const bandeau = document.getElementById('bandeau-profil');
  if (bandeau) bandeau.textContent = employe.nom + (employe.role === 'chef' ? ' (chef)' : '');
  const bp = document.querySelector('header button[onclick="effacerProfil()"], header div[title="Profil verrouillé sur cette page"]');
  if (bp && document.querySelector('header[data-themed]')) { bp.textContent = initiales(employe.nom); bp.title = employe.nom + ' — changer de profil'; }
}

// Après le choix : Adel et les apprentis sont renvoyés vers leur page
function redirectionSiBesoin(p) {
  if (p && (p.nom || '').trim().toLowerCase() === 'adel' && !/(adel|recettes)\.html$/.test(location.pathname)) { location.href = 'adel.html'; return true; }
  if (estApprenti(p) && !/(apprenti|recettes|reception)\.html$/.test(location.pathname)) { location.href = 'apprenti.html'; return true; }
  return false;
}

function activer(p) {
  window.profilActuel = p;
  afficherBandeauProfil(p);
  proposerNotifications(p);
  surveillerInactivite();
}

// service : 'vente' | 'boulangerie' | 'patisserie' (limite la liste « Qui es-tu ? » à ce service)
// options.retourAccueil : après 5 min sans activité, retour à l'accueil au lieu de « Qui es-tu ? »
export function demanderProfil(service, options = {}) {
  retourAccueil = !!options.retourAccueil;
  // Sans service précisé, on reprend celui de la page précédente (ex. réception ouverte depuis le labo)
  try {
    if (!service) {
      const a = new URLSearchParams(location.search).get('atelier');
      service = (a === 'boulangerie' || a === 'patisserie') ? a : (sessionStorage.getItem('service_tablette') || undefined);
    } else sessionStorage.setItem('service_tablette', service);
  } catch (e) { /* rien */ }

  return new Promise(resoudre => {
    const fini = (p) => { if (redirectionSiBesoin(p)) return; activer(p); resoudre(p); };
    const existant = getProfil();
    if (existant) { fini(existant); return; }
    // Écran « Qui es-tu ? »
    const zone = document.createElement('div');
    document.body.appendChild(zone);
    const app = createApp(ChoixProfil, {
      service,
      onChoisi: (employe, rester) => {
        localStorage.setItem('bm_profil', JSON.stringify(employe));
        if (rester) localStorage.setItem('bm_rester_connecte', '1'); else localStorage.removeItem('bm_rester_connecte');
        app.unmount(); zone.remove();
        fini(employe);
      }
    });
    app.mount(zone);
  });
}
