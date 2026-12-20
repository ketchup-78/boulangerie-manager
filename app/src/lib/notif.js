// Messages du site, sans fenêtre qui bloque l'écran (affichés par components/Notifications.vue) :
//  - erreur        → bandeau rouge en haut, avec « Réessayer »          toastErreur(msg, reessayer)
//  - c'est fait    → bulle verte en bas qui part seule                  toastOk(msg, annuler, fnAnnuler)
//  - case oubliée  → la case devient rouge, phrase dessous              champManquant(msg, champ)
//  - rien à faire  → petite phrase grise sous le bouton touché          infoSousBouton(msg)
//  - confirmer     → panneau du bas « Supprimer / Annuler »             await demanderConfirmation(texte, options)
//  - avertir(msg)  → range un message libre dans le bon type (remplace les anciens alert())
import { reactive, createApp } from 'vue';
import Notifications from '@/components/Notifications.vue';

export const etatNotif = reactive({ ok: null, ko: null, feuille: null });

// Dernier bouton touché : pour « Réessayer » et pour savoir où afficher les messages
let dernierBouton = null;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('button, a.raccourci');
  if (b && !b.closest('.nt, #nt-feuille')) dernierBouton = b;
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && document.activeElement) dernierBouton = document.activeElement.closest('button') || dernierBouton;
}, true);

const minuteurs = {};
function bulle(type, texte, action, fnAction, duree) {
  clearTimeout(minuteurs[type]);
  etatNotif[type] = { texte, action, fnAction, id: Date.now() + Math.random() };
  minuteurs[type] = setTimeout(() => fermerBulle(type), duree);
}
export function fermerBulle(type) { clearTimeout(minuteurs[type]); etatNotif[type] = null; }

// Message technique → phrase claire
function enClair(msg) {
  const m = String(msg || '');
  if (/failed to fetch|networkerror|load failed|network request failed|internet/i.test(m)) return 'pas de connexion internet';
  if (/timeout|délai|trop de temps/i.test(m)) return 'le serveur n\'a pas répondu à temps';
  if (/duplicate key|already exists/i.test(m)) return 'cet élément existe déjà';
  if (/violates|not-null|null value/i.test(m)) return 'une information obligatoire manque';
  if (/permission|denied|jwt|row-level/i.test(m)) return 'accès refusé';
  return m.replace(/^erreur\s*:\s*/i, '').replace(/^TypeError:\s*/i, '');
}

export function toastErreur(msg, reessayer) {
  const b = dernierBouton;
  const fn = reessayer || (b && b.isConnected ? () => b.click() : null);
  bulle('ko', 'Pas enregistré : ' + enClair(msg), fn ? 'Réessayer' : null, fn, 9000);
}
export function toastOk(msg, annuler, fnAnnuler) {
  bulle('ok', '✓ ' + String(msg).replace(/^✅\s*/, ''), annuler || null, fnAnnuler, annuler ? 5000 : 3200);
}

// Case oubliée : la case indiquée, sinon la première case vide de la carte du bouton touché
export function champManquant(msg, champ) {
  document.querySelectorAll('.txt-erreur').forEach(e => e.remove());
  document.querySelectorAll('.champ-erreur').forEach(e => e.classList.remove('champ-erreur'));
  let c = champ;
  if (!c && dernierBouton) {
    const zone = dernierBouton.closest('.card, .carte, form, .modal, .modal-contenu, [id^="modal"], main') || document.body;
    c = [...zone.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')]
      .find(e => e.offsetParent !== null && !e.disabled && !String(e.value || '').trim() && !/optionnel/i.test(e.placeholder || ''));
  }
  if (!c) { bulle('ko', msg, null, null, 7000); return; }
  c.classList.add('champ-erreur');
  const t = document.createElement('div'); t.className = 'txt-erreur'; t.textContent = msg;
  c.insertAdjacentElement('afterend', t);
  c.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => { try { c.focus({ preventScroll: true }); } catch (e) { /* rien */ } }, 350);
  const retirer = () => { c.classList.remove('champ-erreur'); t.remove(); c.removeEventListener('input', retirer); c.removeEventListener('change', retirer); };
  c.addEventListener('input', retirer); c.addEventListener('change', retirer);
}

// Rien à faire : phrase grise sous le bouton touché
export function infoSousBouton(msg) {
  const b = dernierBouton;
  if (!b || !b.isConnected) { bulle('ok', msg, null, null, 3500); return; }
  let i = b.nextElementSibling && b.nextElementSibling.classList.contains('txt-info') ? b.nextElementSibling : null;
  if (!i) { i = document.createElement('p'); i.className = 'txt-info'; b.insertAdjacentElement('afterend', i); }
  i.textContent = msg;
  clearTimeout(i._t); i._t = setTimeout(() => i.remove(), 6000);
}

// Panneau du bas pour confirmer (Supprimer / Annuler) → true / false
export function demanderConfirmation(texte, options) {
  const o = options || {};
  const morceaux = String(texte).split(/\?\s*/);
  const annulation = /^\s*annuler/i.test(texte);
  return new Promise(resoudre => {
    if (etatNotif.feuille) etatNotif.feuille.resoudre(false);
    etatNotif.feuille = {
      titre: o.titre || (morceaux[0].trim() + ' ?'),
      detail: o.detail != null ? o.detail : morceaux.slice(1).join('? ').replace(/^\(|\)$/g, '').trim(),
      danger: o.danger != null ? o.danger : /supprim|annul|refus|retir|effac/i.test(texte),
      bouton: o.bouton || (/^\s*supprim/i.test(texte) ? 'Supprimer' : annulation ? 'Oui, annuler' : /^\s*refuser/i.test(texte) ? 'Refuser' : 'Confirmer'),
      non: annulation ? 'Non, garder' : 'Annuler',
      resoudre: (v) => { etatNotif.feuille = null; resoudre(v); }
    };
  });
}

// Message libre (ancien alert()) : rangé automatiquement dans le bon type
export function avertir(msg) {
  const m = String(msg == null ? '' : msg).trim();
  if (/^erreur|impossible|échec|n'a pas pu/i.test(m)) return toastErreur(m);
  if (/^(merci d|il faut|ajoute|donne|dis |indique|choisis|le panier est vide|la limite|tape|écris|renseigne)/i.test(m)) return champManquant(m.replace(/^merci de /i, '').replace(/^\w/, c => c.toUpperCase()));
  if (/^(aucun|aucune|rien|pas de )/i.test(m)) return infoSousBouton(m);
  if (/^seul|réservé/i.test(m)) return bulle('ko', m, null, null, 6000);
  return toastOk(m);
}
window.alert = avertir; // par sécurité, si un alert() traîne encore quelque part

// Les messages s'affichent dans leur propre petite zone Vue, ajoutée une seule fois à la page
const zone = document.createElement('div');
zone.id = 'zone-notifications';
document.body.appendChild(zone);
createApp(Notifications).mount(zone);
