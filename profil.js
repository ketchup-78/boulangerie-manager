// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// ============================================================
// Gestion du profil employé sur cette tablette
// Une fois choisi, le profil reste en mémoire sur cet appareil
// jusqu'à ce qu'on clique "changer".
// ============================================================

// Donne la date du jour au format AAAA-MM-JJ selon l'heure LOCALE
// (contrairement à toISOString() qui utilise l'heure UTC et peut
// donc afficher encore "hier" juste après minuit en France)
function dateLocale(d) {
  d = d || new Date();
  const annee = d.getFullYear();
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const jour = String(d.getDate()).padStart(2, '0');
  return `${annee}-${mois}-${jour}`;
}

function estApprenti(p) { return !!(p && (p.apprenti || (p.nom || '').trim().toLowerCase() === 'lola apprentie')); }

function getProfil() {
  const brut = localStorage.getItem('bm_profil');
  return brut ? JSON.parse(brut) : null;
}

function effacerProfil() {
  localStorage.removeItem('bm_profil');
  location.reload();
}

// Redemande automatiquement "Qui es-tu ?" après 5 minutes sans interaction
// (utile sur une tablette partagée, pour ne pas laisser un profil ouvert)
let minuteurInactivite;
function reinitialiserMinuteurInactivite() {
  clearTimeout(minuteurInactivite);
  minuteurInactivite = setTimeout(() => {
    if (window.INACTIVITE_RETOUR_ACCUEIL) {
      window.location.href = 'index.html';
    } else {
      effacerProfil();
    }
  }, 5 * 60 * 1000);
}
// Sur un téléphone personnel (case cochée au choix du profil), on garde le profil
function resteConnecte() { try { return localStorage.getItem('bm_rester_connecte') === '1'; } catch (e) { return false; } }
function demarrerSurveillanceInactivite() {
  if (resteConnecte()) return;
  reinitialiserMinuteurInactivite();
  ['click', 'touchstart', 'keydown'].forEach(evt => {
    document.addEventListener(evt, reinitialiserMinuteurInactivite);
  });
}


// ---------- Notifications téléphone (tâches assignées) ----------
const CLE_PUBLIQUE_PUSH = "BAlwR77c6otDJCxauGxq_5xTO08qytQ_jG7T875M7pdTUvzxWHhlnYRDAKVfh-bXatKain4J4rJlrxjyiPTYKB8";

(function () {
  const lien = document.createElement('link');
  lien.rel = 'manifest'; lien.href = 'manifest.json';
  document.head.appendChild(lien);
})();

function cleEnOctets(base64url) {
  const b64 = (base64url + '='.repeat((4 - base64url.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const brut = atob(b64);
  return Uint8Array.from(brut, c => c.charCodeAt(0));
}

async function enregistrerAbonnementPush(employe) {
  const reg = await navigator.serviceWorker.register('sw.js');
  await navigator.serviceWorker.ready;
  let abo = await reg.pushManager.getSubscription();
  if (!abo) {
    abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleEnOctets(CLE_PUBLIQUE_PUSH) });
  }
  const j = abo.toJSON();
  await supabaseClient.from('abonnements_push').upsert([{
    employe_nom: employe.nom, service: employe.service || null,
    endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth
  }], { onConflict: 'endpoint' });
}

function proposerNotifications(employe) {
  if (!employe || employe.service === 'vente') return;
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return;
  if (Notification.permission === 'denied') return;

  if (Notification.permission === 'granted') {
    enregistrerAbonnementPush(employe).catch(() => {});
    return;
  }
  if (document.getElementById('bouton-notifs')) return;
  const b = document.createElement('button');
  b.id = 'bouton-notifs';
  b.textContent = '🔔 Activer les notifications';
  b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:9000;border:none;background:#D81B7B;color:#fff;padding:16px;border-radius:14px;font-size:17px;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.25);';
  b.onclick = async () => {
    const reponse = await Notification.requestPermission();
    b.remove();
    if (reponse === 'granted') {
      try { await enregistrerAbonnementPush(employe); alert('Notifications activées ✅'); }
      catch (e) { alert('Impossible d\'activer : ' + e.message); }
    }
  };
  document.body.appendChild(b);
}

function afficherBandeauProfil(employe) {
  const bandeau = document.getElementById('bandeau-profil');
  if (bandeau) {
    bandeau.textContent = '👤 ' + employe.nom + (employe.role === 'chef' ? ' (chef)' : '');
  }
}

// Appelle ta logique de page une fois le profil connu :
// initProfil(function(profil) { ... }, 'vente' | 'boulangerie' | 'patisserie')
// Le filtreService limite la liste affichée aux personnes de ce service,
// chef compris (un chef n'apparaît que sur la tablette de son propre service).
async function initProfil(callback, filtreService) {
  // Si la page ne précise pas de service, on reprend celui de la page précédente
  // (ex. reception, production... ouvertes depuis le labo boulangerie).
  try {
    if (!filtreService) {
      const a = new URLSearchParams(location.search).get('atelier');
      filtreService = (a === 'boulangerie' || a === 'patisserie') ? a : (sessionStorage.getItem('service_tablette') || undefined);
    } else {
      sessionStorage.setItem('service_tablette', filtreService);
    }
  } catch (e) {}
  // Profil simplifié : Adel arrive directement sur sa page (adel.html) ; il peut aussi ouvrir les recettes
  const callbackPage = callback;
  callback = (p) => {
    if (p && p.nom && p.nom.trim().toLowerCase() === 'adel' && !/(adel|recettes)\.html$/.test(location.pathname)) {
      location.href = 'adel.html';
      return;
    }
    // Apprentis : leur page (tâches, recettes, traçabilité) et rien d'autre
    if (estApprenti(p) && !/(apprenti|recettes|reception)\.html$/.test(location.pathname)) {
      location.href = 'apprenti.html';
      return;
    }
    callbackPage(p);
  };
  const existant = getProfil();
  if (existant) {
    afficherBandeauProfil(existant);
    proposerNotifications(existant);
    demarrerSurveillanceInactivite();
    callback(existant);
    return;
  }

  const { data: tousLesEmployes, error } = await supabaseClient.from('employes').select('*').order('nom');

  const data = (filtreService && tousLesEmployes)
    ? tousLesEmployes.filter(e => e.service === filtreService)
    : tousLesEmployes;

  const overlay = document.createElement('div');
  overlay.id = 'overlay-profil';
  overlay.style.cssText = 'position:fixed;inset:0;background:var(--fond, #FAF7F2);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;';

  if (error || !data || data.length === 0) {
    overlay.innerHTML = `
      <div style="text-align:center;max-width:320px;">
        <p>Impossible de charger la liste des employés.</p>
        <p style="opacity:.6;font-size:14px;">${error ? error.message : "Ajoute d'abord des employés dans Supabase (table employes)."}</p>
      </div>`;
    document.body.appendChild(overlay);
    return;
  }

  overlay.innerHTML = `
    <div style="background:var(--surface, #fff);border-radius:18px;padding:28px 20px;max-width:440px;width:100%;box-shadow:0 4px 20px rgba(0,0,0,.1);text-align:center;">
      <h2 style="font-family:'Fraunces',serif;margin-top:0;">Qui es-tu ?</h2>
      <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:14px;">
        ${data.map(e => `
          <button class="btn-profil" data-id="${e.id}" style="
            display:flex;flex-direction:column;align-items:center;gap:10px;
            width:118px;padding:20px 8px;border:none;border-radius:16px;
            background:var(--fond, #FAF7F2);cursor:pointer;font-family:inherit;
            transition:transform .1s ease;">
            <span style="width:56px;height:56px;border-radius:50%;background:#D81B7B;color:#fff;
              display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:700;
              font-family:'Fraunces',serif;">
              ${e.nom.charAt(0).toUpperCase()}
            </span>
            <span style="font-size:16px;font-weight:600;color:var(--texte, #241A14);">${e.nom}</span>
          </button>
        `).join('')}
      </div>
      <label style="display:flex;align-items:center;justify-content:center;gap:10px;margin-top:20px;font-size:15px;color:var(--texte, #241A14);cursor:pointer;">
        <input type="checkbox" id="rester-connecte" ${resteConnecte() ? 'checked' : ''} style="width:22px;height:22px;accent-color:#D81B7B;">
        C'est mon téléphone : me garder connecté
      </label>
      <p style="margin:6px 0 0;font-size:12px;color:var(--texte-2, #6B5B52);">Ne coche pas sur une tablette partagée.</p>
    </div>`;
  document.body.appendChild(overlay);

  overlay.querySelectorAll('.btn-profil').forEach(bouton => {
    bouton.onmousedown = () => bouton.style.transform = 'scale(0.94)';
    bouton.onmouseup = () => bouton.style.transform = 'scale(1)';
    bouton.onclick = () => {
      const id = bouton.dataset.id;
      const employe = data.find(e => e.id === id);

      if (employe.role === 'chef' && employe.code_pin) {
        demanderCodePin(employe, () => validerSelectionProfil(employe, overlay, callback));
      } else {
        validerSelectionProfil(employe, overlay, callback);
      }
    };
  });
}

function validerSelectionProfil(employe, overlay, callback) {
  localStorage.setItem('bm_profil', JSON.stringify(employe));
  const caseRester = document.getElementById('rester-connecte');
  if (caseRester) { if (caseRester.checked) localStorage.setItem('bm_rester_connecte', '1'); else localStorage.removeItem('bm_rester_connecte'); }
  overlay.remove();
  afficherBandeauProfil(employe);
  proposerNotifications(employe);
  demarrerSurveillanceInactivite();
  callback(employe);
}

function demanderCodePin(employe, siValide) {
  const overlayPin = document.createElement('div');
  overlayPin.id = 'overlay-pin';
  overlayPin.style.cssText = 'position:fixed;inset:0;background:rgba(36,26,20,.7);display:flex;align-items:center;justify-content:center;z-index:10001;padding:20px;';
  overlayPin.innerHTML = `
    <div style="background:var(--surface, #fff);border-radius:18px;padding:28px;max-width:320px;width:100%;text-align:center;">
      <h2 style="font-family:'Fraunces',serif;margin-top:0;">Code de ${employe.nom}</h2>
      <input id="saisie-pin" type="password" inputmode="numeric" maxlength="6" style="width:100%;padding:14px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:22px;text-align:center;letter-spacing:6px;" autofocus>
      <p id="erreur-pin" style="color:var(--rouge-texte, #B00020);font-size:13px;height:16px;margin:8px 0 0;"></p>
      <button id="btn-valider-pin" style="width:100%;border:none;background:#D81B7B;color:#fff;padding:14px;border-radius:12px;font-size:16px;font-weight:600;margin-top:10px;">Valider</button>
      <button id="btn-annuler-pin" style="width:100%;border:none;background:none;color:var(--texte-2, #999);padding:10px;margin-top:4px;">Annuler</button>
    </div>`;
  document.body.appendChild(overlayPin);

  const champ = document.getElementById('saisie-pin');
  champ.focus();

  function tenterValidation() {
    if (champ.value === employe.code_pin) {
      overlayPin.remove();
      siValide();
    } else {
      document.getElementById('erreur-pin').textContent = 'Code incorrect';
      champ.value = '';
      champ.focus();
    }
  }

  document.getElementById('btn-valider-pin').onclick = tenterValidation;
  document.getElementById('btn-annuler-pin').onclick = () => overlayPin.remove();
  champ.addEventListener('keydown', (e) => { if (e.key === 'Enter') tenterValidation(); });
}


// ---------- Bouton « page précédente » sur toutes les pages (sauf l'accueil) ----------
document.addEventListener('DOMContentLoaded', function () {
  const page = location.pathname.split('/').pop();
  if (page === '' || page === 'index.html') return;
  const header = document.querySelector('header');
  if (!header || document.getElementById('bouton-retour')) return;
  const b = document.createElement('button');
  b.id = 'bouton-retour';
  b.type = 'button';
  b.title = 'Page précédente';
  b.textContent = '←';
  b.setAttribute('aria-label', 'Page précédente');
  b.style.cssText = 'width:44px;height:44px;flex-shrink:0;border-radius:50%;border:none;background:var(--surface, #fff);color:var(--texte, #241A14);font-size:24px;font-weight:700;cursor:pointer;padding:0;line-height:1;';
  b.onclick = function () {
    if (history.length > 1 && document.referrer && document.referrer.indexOf(location.origin) === 0) history.back();
    else location.href = 'index.html';
  };
  header.insertBefore(b, header.firstChild);
});
