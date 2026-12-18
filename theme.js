// Habillage « pro » : logo dans le bandeau, icônes à la place des emojis, titre sous le bandeau
(function () {
  const S = (d) => '<svg viewBox="0 0 24 24">' + d + '</svg>';
  const ICONES = {
    '🏠': S('<path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/>'),
    '📖': S('<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>'),
    '📁': S('<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>'),
    '🌡': S('<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/>'),
    '🏷': S('<path d="M4 12l8-8h8v8l-8 8z"/><circle cx="15" cy="9" r="1.2"/>'),
    '🛍': S('<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
    '📒': S('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    '🏭': S('<path d="M3 20V9l6 4V9l6 4V5h6v15z"/>'),
    '🛒': S('<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M3 4h3l2.4 11h10l2-8H7"/>'),
    '❄': S('<path d="M12 3v18M5 7l14 10M19 7L5 17"/>'),
    '🛎': S('<path d="M4 18h16"/><path d="M6 18a6 6 0 0 1 12 0"/><path d="M12 8V6M10 6h4"/>'),
    '🍞': S('<path d="M5 11a4 4 0 0 1 3-6h8a4 4 0 0 1 3 6v8H5z"/><path d="M9 10v3M13 10v3"/>'),
    '🧁': S('<path d="M5 12h14l-2 8H7z"/><path d="M6 12a6 6 0 0 1 12 0"/>'),
    '💬': S('<path d="M4 5h16v11H9l-5 4z"/>'),
    '🔁': S('<path d="M4 10a6 6 0 0 1 10-4l3 3M20 14a6 6 0 0 1-10 4l-3-3"/><path d="M17 4v5h-5M7 20v-5h5"/>'),
    '📄': S('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>'),
    '📃': S('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/>'),
    '🧾': S('<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>'),
    '📋': S('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>'),
    '✏': S('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
    '📝': S('<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>'),
    '🗑': S('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
    '➕': S('<path d="M12 5v14M5 12h14"/>'),
    '📷': S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    '📸': S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
    '🖼': S('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/><circle cx="15.5" cy="9" r="1.3"/>'),
    '📅': S('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    '📆': S('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    '🗓': S('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    '📊': S('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    '📈': S('<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>'),
    '⬇': S('<path d="M12 4v12M6 11l6 6 6-6M5 20h14"/>'),
    '📥': S('<path d="M12 4v10M7 10l5 5 5-5M4 15v5h16v-5"/>'),
    '✅': S('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    '✔': S('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    '☑': S('<path d="M5 12.5l4.5 4.5L19 7"/>'),
    '⚠': S('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>'),
    '❌': S('<path d="M6 6l12 12M18 6L6 18"/>'),
    '✖': S('<path d="M6 6l12 12M18 6L6 18"/>'),
    '🔔': S('<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>'),
    '🔍': S('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>'),
    '🔎': S('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4-4"/>'),
    '⏰': S('<circle cx="12" cy="13" r="7"/><path d="M12 9v4l3 2M5 4L3 6M19 4l2 2"/>'),
    '⏱': S('<circle cx="12" cy="13" r="7"/><path d="M12 9v4M10 3h4"/>'),
    '🕐': S('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'),
    '📦': S('<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>'),
    '🚚': S('<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>'),
    '📞': S('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>'),
    '📱': S('<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>'),
    '✉': S('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
    '📧': S('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
    '💾': S('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),
    '🔒': S('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    '⭐': S('<path d="M12 4l2.5 5.2 5.5.8-4 3.9 1 5.6-5-2.7-5 2.7 1-5.6-4-3.9 5.5-.8z"/>'),
    '🧊': S('<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 9l2 2"/>'),
    '🥐': S('<path d="M3 15c3-7 15-7 18 0-3 2-15 2-18 0z"/><path d="M9 11l1 4M15 11l-1 4M12 10v5"/>'),
    '🥖': S('<path d="M4 18L18 4a2 2 0 0 1 3 3L7 21a2 2 0 0 1-3-3z"/><path d="M10 12l2 2M13 9l2 2M7 15l2 2"/>'),
    '🎄': S('<path d="M12 3l5 7h-3l4 6H6l4-6H7z"/><path d="M12 16v4"/>'),
    '🎉': S('<path d="M4 20l5-14 9 9z"/><path d="M14 4v2M19 9h2M17 6l1.5-1.5"/>'),
    '👍': S('<path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h6a2 2 0 0 1 2 2.3l-1.4 6.2A2 2 0 0 1 16.6 20H7"/>'),
    '💡': S('<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.8.7-1 1.4-1 2H9c0-.6-.2-1.3-1-2z"/>'),
    'ℹ': S('<circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8v.5"/>'),
    '⏸': S('<path d="M9 6v12M15 6v12"/>'),
    '▶': S('<path d="M8 5l11 7-11 7z"/>'),
    '◀': S('<path d="M16 5L5 12l11 7z"/>'),
    '👨‍🍳': S('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    '💰': S('<circle cx="12" cy="12" r="8"/><path d="M14.5 9.5c-.5-1-1.5-1.5-2.5-1.5-1.4 0-2.5.8-2.5 2s1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2c-1 0-2-.5-2.5-1.5M12 6v2M12 16v2"/>')
  };
  const cle = (t) => (t || '').replace(/️/g, '').trim();
  const iconeDe = (t) => ICONES[cle(t)] || ICONES[[...cle(t)][0]] || null;
  const EMOJI_DEBUT = /^[\s\p{Extended_Pictographic}️‍]+/u;

  function retirerEmojiDebut(el) {
    const n = el.firstChild;
    if (n && n.nodeType === 3 && EMOJI_DEBUT.test(n.nodeValue)) {
      const v = n.nodeValue.replace(EMOJI_DEBUT, '');
      if (v.trim()) n.nodeValue = v;
    }
  }
  function iconiser(el) {
    if (el.querySelector('svg')) return;
    const s = iconeDe(el.textContent);
    if (s) el.innerHTML = s;
  }

  // ---- Emojis dans le texte : remplacés par une icône sobre (ou retirés) ----
  const RE_EMO = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*\uFE0F?)/gu;
  const RE_TEST = /\p{Extended_Pictographic}/u;
  const RE_FLECHES = /^[◀▶]$/; // les flèches des semaines restent du texte
  function traiterTexte(n) {
    const v = n.nodeValue;
    if (!v || !RE_TEST.test(v)) return;
    const p = n.parentNode;
    if (!p || p.closest('script,style,textarea,[data-emoji-ok]')) return;
    if (p.closest('header') && p.closest('button,div[title]')) return; // pastille profil
    const morceaux = v.split(RE_EMO);
    if (p.tagName === 'OPTION' || p.tagName === 'TITLE' || p.closest('svg')) {
      n.nodeValue = morceaux.map((m, i) => i % 2 ? '' : m).join('').replace(/\s{2,}/g, ' ').trim();
      return;
    }
    if (morceaux.length === 3 && !morceaux[0].trim() && !morceaux[2].trim() && RE_FLECHES.test(cle(morceaux[1]))) return;
    const frag = document.createDocumentFragment();
    morceaux.forEach((m, i) => {
      if (i % 2 === 0) { if (m) frag.appendChild(document.createTextNode(i === 0 ? m : m)); return; }
      const svg = iconeDe(m);
      if (!svg) return;
      const s = document.createElement('span'); s.className = 'ico-txt'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = svg;
      frag.appendChild(s);
    });
    // espaces en double laissés par un emoji retiré
    p.replaceChild(frag, n);
  }
  function balayer(racine) {
    if (!racine) return;
    if (racine.nodeType === 3) { traiterTexte(racine); return; }
    if (racine.nodeType !== 1) return;
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, { acceptNode: (t) => RE_TEST.test(t.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const liste = []; while (w.nextNode()) liste.push(w.currentNode);
    liste.forEach(traiterTexte);
    racine.querySelectorAll && racine.querySelectorAll('[placeholder],[title],[aria-label]').forEach(e => {
      ['placeholder', 'title', 'aria-label'].forEach(a => { const x = e.getAttribute(a); if (x && RE_TEST.test(x)) e.setAttribute(a, x.replace(RE_EMO, '').replace(/\s{2,}/g, ' ').trim()); });
    });
  }
  // ---- Cases chiffres : clavier avec virgule (0,5) ; la page lit toujours « 0.5 » ----
  const valeurNative = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function claviersVirgule(racine) {
    if (!racine || racine.nodeType !== 1) return;
    const liste = racine.matches && racine.matches('input[type=number]') ? [racine] : [...racine.querySelectorAll('input[type=number]')];
    liste.forEach(el => {
      if (el.dataset.virgule) return;
      el.dataset.virgule = '1';
      el.type = 'text';
      el.setAttribute('inputmode', 'decimal');
      el.setAttribute('autocomplete', 'off');
      Object.defineProperty(el, 'value', {
        configurable: true,
        get() { return valeurNative.get.call(this).replace(/\s/g, '').replace(',', '.'); },
        set(v) { valeurNative.set.call(this, v == null ? '' : String(v)); }
      });
    });
  }
  let enAttente = [], prevu = false;
  function surveiller() {
    new MutationObserver(ms => {
      ms.forEach(m => { m.addedNodes.forEach(x => enAttente.push(x)); if (m.type === 'characterData') enAttente.push(m.target); });
      if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; const l = enAttente; enAttente = []; l.forEach(x => { if (x.isConnected) { balayer(x); claviersVirgule(x); } }); }); }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function demarrer() {
    // Icônes des raccourcis / tuiles
    document.querySelectorAll('.raccourci > span:first-child, a.choice .emoji, .tuile .ico').forEach(iconiser);
    // Retirer les emojis au début des titres
    document.querySelectorAll('main h2, .card h2, header h1').forEach(retirerEmojiDebut);
    // Puis les emojis restants dans le texte, maintenant et à chaque mise à jour de la page
    balayer(document.body);
    claviersVirgule(document.body);
    surveiller();

    const header = document.querySelector('header');
    const accueil = header && header.querySelector('a[href="index.html"]');
    if (!header || !accueil || header.dataset.themed) return;
    header.dataset.themed = '1';

    // Titre de la page : sous le bandeau, sans emoji
    const h1 = header.querySelector('h1');
    if (h1) {
      const barre = document.createElement('div');
      barre.className = 'barre-titre';
      header.parentNode.insertBefore(barre, header.nextSibling);
      barre.appendChild(h1);
      retirerEmojiDebut(h1);
      new MutationObserver(() => retirerEmojiDebut(h1)).observe(h1, { childList: true, characterData: true, subtree: true });
    }
    // Logo au centre du bandeau
    const logo = document.createElement('a');
    logo.className = 'logo-lien'; logo.href = './index.html'; logo.setAttribute('aria-label', 'Accueil');
    logo.innerHTML = '<img class="logo-entete" src="logo-blanc.png" alt="Pâtisserie Desauw">';
    accueil.parentNode.insertBefore(logo, accueil.nextSibling);
    // Icône maison
    accueil.innerHTML = ICONES['🏠']; accueil.title = 'Accueil';
    // Profil : initiales à la place du petit cuisinier
    const bp = header.querySelector('button[onclick="effacerProfil()"], div[title="Profil verrouillé sur cette page"]');
    if (bp) {
      let nom = ''; try { nom = (JSON.parse(localStorage.getItem('bm_profil')) || {}).nom || ''; } catch (e) {}
      const m = nom.trim().split(/\s+/).filter(Boolean);
      bp.textContent = ((m[0] || '?')[0] + (m.length > 1 ? m[1][0] : (m[0] || '')[1] || '')).toUpperCase();
      bp.title = nom ? nom + ' — changer de profil' : 'Changer de profil';
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(demarrer, 0));
  else setTimeout(demarrer, 0);
})();
