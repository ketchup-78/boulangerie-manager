// Habillage « pro » : logo dans le bandeau, icônes à la place des emojis, titre sous le bandeau
(function () {
  const S = (d) => '<svg viewBox="0 0 24 24">' + d + '</svg>';
  const ICONES = {
    '🏠': S('<path d="M3 11l9-8 9 8"/><path d="M5 10v11h14V10"/><path d="M10 21v-6h4v6"/>'),
    '📖': S('<path d="M4 5h11a4 4 0 0 1 4 4v10H8a4 4 0 0 1-4-4z"/><path d="M8 9h7"/>'),
    '📁': S('<path d="M4 7h16v12H4z"/><path d="M4 7l2-3h12l2 3"/>'),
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

  function demarrer() {
    // Icônes des raccourcis / tuiles
    document.querySelectorAll('.raccourci > span:first-child, a.choice .emoji, .tuile .ico').forEach(iconiser);
    // Retirer les emojis au début des titres de cartes
    document.querySelectorAll('main h2, .card h2').forEach(retirerEmojiDebut);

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
