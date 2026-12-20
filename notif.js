// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// ============================================================
// Messages du site sans fenêtre qui bloque l'écran
//  - erreur        → bandeau rouge en haut, avec « Réessayer »
//  - case oubliée  → la case devient rouge, phrase dessous, la page défile jusqu'à elle
//  - c'est fait    → bulle verte en bas qui part seule
//  - rien à faire  → petite phrase grise sous le bouton touché
//  - supprimer     → panneau du bas « Supprimer / Annuler » (demanderConfirmation)
// Les anciens alert() du site passent automatiquement par ici.
// ============================================================
(function () {
  const css = `
  .nt{position:fixed; left:16px; right:16px; z-index:9999; max-width:560px; margin:0 auto; border-radius:16px; padding:12px 14px; font:600 15px/1.35 'Inter',-apple-system,sans-serif; display:flex; align-items:center; gap:10px; box-shadow:0 10px 30px rgba(0,0,0,.18); opacity:0; transition:opacity .2s, transform .28s cubic-bezier(.2,.8,.2,1);}
  .nt.ok{bottom:calc(20px + env(safe-area-inset-bottom)); background:var(--surface, #fff); color:var(--vert-texte, #1B5E20); transform:translateY(16px);}
  .nt.ko{top:calc(14px + env(safe-area-inset-top)); background:#C62828; color:#fff; transform:translateY(-16px);}
  .nt.on{opacity:1; transform:none;}
  .nt .tx{flex:1;}
  .nt button{flex:none; min-height:36px; border:none; border-radius:99px; padding:0 14px; font:700 14px 'Inter',sans-serif; cursor:pointer;}
  .nt.ko button{background:var(--surface, #fff); color:var(--rouge-texte, #C62828);}
  .nt.ok button{background:none; color:var(--vert-texte, #1B5E20); text-decoration:underline;}
  .nt .x{background:none !important; color:inherit !important; font-size:18px; padding:0 4px; opacity:.8;}
  .champ-erreur,.champ-erreur:focus{border:2px solid #C62828 !important; background:var(--rouge-clair, #FFF5F5) !important; outline:none !important; box-shadow:0 0 0 3px rgba(198,40,40,.15) !important;}
  .txt-erreur{color:var(--rouge-texte, #C62828); font-size:13px; font-weight:600; margin:4px 0 8px;}
  .txt-info{color:var(--texte-2, #6B5B52); font-size:13px; margin:6px 0 0; text-align:center;}
  #nt-feuille{position:fixed; inset:0; z-index:10000; background:rgba(36,26,20,.4); display:none; align-items:flex-end; justify-content:center; opacity:0; transition:opacity .2s;}
  #nt-feuille.on{opacity:1;}
  #nt-feuille .f{background:var(--surface, #fff); width:100%; max-width:640px; border-radius:24px 24px 0 0; padding:22px 20px calc(22px + env(safe-area-inset-bottom)); transform:translateY(30px); transition:transform .28s cubic-bezier(.2,.8,.2,1); font-family:'Inter',-apple-system,sans-serif; color:var(--texte, #241A14);}
  #nt-feuille.on .f{transform:none;}
  #nt-feuille h3{margin:0 0 6px; font:600 20px 'Fraunces',Georgia,serif;}
  #nt-feuille p{margin:0 0 6px; color:var(--texte-2, #6B5B52); font-size:15px;}
  #nt-feuille button{display:block; width:100%; min-height:54px; border-radius:14px; font:600 17px 'Inter',sans-serif; margin-top:10px; border:1px solid var(--bordure, #E2D8CD); background:var(--surface, #fff); color:var(--texte, #241A14); cursor:pointer;}
  #nt-feuille button.rouge{background:#C62828; border-color:#C62828; color:#fff;}
  #nt-feuille button.rose{background:#D81B7B; border-color:#D81B7B; color:#fff;}
  @media (prefers-reduced-motion:reduce){.nt,#nt-feuille .f{transform:none !important; transition:opacity .15s;}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  // Dernier bouton touché : pour « Réessayer » et pour savoir où afficher les messages
  let dernierBouton = null;
  document.addEventListener('pointerdown', e => { const b = e.target.closest('button, a.raccourci, [onclick]'); if (b && !b.closest('.nt, #nt-feuille')) dernierBouton = b; }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && document.activeElement) dernierBouton = document.activeElement.closest('button') || dernierBouton; }, true);

  const zones = {};
  function bulle(type, texte, action, fnAction, duree) {
    const anc = zones[type]; if (anc) { clearTimeout(anc.t); anc.el.remove(); }
    const el = document.createElement('div');
    el.className = 'nt ' + type; el.setAttribute('role', type === 'ko' ? 'alert' : 'status');
    el.innerHTML = `<span class="tx"></span>${action ? '<button class="ac"></button>' : ''}<button class="x" aria-label="Fermer">✕</button>`;
    el.querySelector('.tx').textContent = texte;
    if (action) { const b = el.querySelector('.ac'); b.textContent = action; b.onclick = () => { fermer(); fnAction(); }; }
    el.querySelector('.x').onclick = () => fermer();
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    const z = { el, t: setTimeout(() => fermer(), duree) };
    zones[type] = z;
    function fermer() { clearTimeout(z.t); el.classList.remove('on'); setTimeout(() => el.remove(), 250); if (zones[type] === z) delete zones[type]; }
  }

  function enClair(msg) {
    const m = String(msg || '');
    if (/failed to fetch|networkerror|load failed|network request failed|internet/i.test(m)) return 'pas de connexion internet';
    if (/timeout|délai|trop de temps/i.test(m)) return 'le serveur n\'a pas répondu à temps';
    if (/duplicate key|already exists/i.test(m)) return 'cet élément existe déjà';
    if (/violates|not-null|null value/i.test(m)) return 'une information obligatoire manque';
    if (/permission|denied|jwt|row-level/i.test(m)) return 'accès refusé';
    return m.replace(/^erreur\s*:\s*/i, '').replace(/^TypeError:\s*/i, '');
  }

  window.toastErreur = function (msg, reessayer) {
    const b = dernierBouton;
    const fn = reessayer || (b && b.isConnected ? () => b.click() : null);
    bulle('ko', 'Pas enregistré : ' + enClair(msg), fn ? 'Réessayer' : null, fn, 9000);
  };
  window.toastOk = function (msg, annuler, fnAnnuler) {
    bulle('ok', '✓ ' + String(msg).replace(/^✅\s*/, ''), annuler || null, fnAnnuler, annuler ? 5000 : 3200);
  };

  // Case oubliée : on cherche la première case vide dans la carte du bouton touché
  window.champManquant = function (msg, champ) {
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
    setTimeout(() => { try { c.focus({ preventScroll: true }); } catch (e) {} }, 350);
    const retirer = () => { c.classList.remove('champ-erreur'); t.remove(); c.removeEventListener('input', retirer); c.removeEventListener('change', retirer); };
    c.addEventListener('input', retirer); c.addEventListener('change', retirer);
  };

  // Rien à faire : phrase grise sous le bouton touché
  window.infoSousBouton = function (msg) {
    const b = dernierBouton;
    if (!b || !b.isConnected) { bulle('ok', msg, null, null, 3500); return; }
    let i = b.nextElementSibling && b.nextElementSibling.classList.contains('txt-info') ? b.nextElementSibling : null;
    if (!i) { i = document.createElement('p'); i.className = 'txt-info'; b.insertAdjacentElement('afterend', i); }
    i.textContent = msg;
    clearTimeout(i._t); i._t = setTimeout(() => i.remove(), 6000);
  };

  // Panneau du bas pour confirmer (Supprimer / Annuler)
  window.demanderConfirmation = function (texte, options) {
    const o = options || {};
    return new Promise(resoudre => {
      let f = document.getElementById('nt-feuille');
      if (!f) { f = document.createElement('div'); f.id = 'nt-feuille'; document.body.appendChild(f); }
      const morceaux = String(texte).split(/\?\s*/);
      const titre = o.titre || (morceaux[0].trim() + ' ?');
      const detail = o.detail != null ? o.detail : morceaux.slice(1).join('? ').replace(/^\(|\)$/g, '').trim();
      const danger = o.danger != null ? o.danger : /supprim|annul|refus|retir|effac/i.test(texte);
      const libelle = o.bouton || (/^\s*supprim/i.test(texte) ? 'Supprimer' : /^\s*annuler/i.test(texte) ? 'Oui, annuler' : /^\s*refuser/i.test(texte) ? 'Refuser' : 'Confirmer');
      f.innerHTML = `<div class="f" role="dialog" aria-modal="true"><h3></h3>${detail ? '<p></p>' : ''}<button class="${danger ? 'rouge' : 'rose'} ok"></button><button class="non">${/^\s*annuler/i.test(texte) ? 'Non, garder' : 'Annuler'}</button></div>`;
      f.querySelector('h3').textContent = titre;
      if (detail) f.querySelector('p').textContent = detail;
      f.querySelector('.ok').textContent = libelle;
      const fin = (v) => { f.classList.remove('on'); setTimeout(() => { f.style.display = 'none'; }, 220); document.removeEventListener('keydown', clavier); resoudre(v); };
      const clavier = (e) => { if (e.key === 'Escape') fin(false); };
      f.querySelector('.ok').onclick = () => fin(true);
      f.querySelector('.non').onclick = () => fin(false);
      f.onclick = (e) => { if (e.target === f) fin(false); };
      document.addEventListener('keydown', clavier);
      f.style.display = 'flex';
      requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('on')));
    });
  };

  // Les anciens alert() du site : rangés automatiquement dans le bon type de message
  window.alert = function (msg) {
    const m = String(msg == null ? '' : msg).trim();
    if (/^erreur|impossible|échec|n'a pas pu/i.test(m)) return toastErreur(m);
    if (/^(merci d|il faut|ajoute|donne|dis |indique|choisis|le panier est vide|la limite|tape|écris|renseigne)/i.test(m)) return champManquant(m.replace(/^merci de /i, '').replace(/^\w/, c => c.toUpperCase()));
    if (/^(aucun|aucune|rien|pas de )/i.test(m)) return infoSousBouton(m);
    if (/^seul|réservé/i.test(m)) return bulle('ko', m, null, null, 6000);
    return toastOk(m);
  };
})();
