// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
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
    '🛎': S('<path d="M3 18h18"/><path d="M5 18a7 7 0 0 1 14 0"/><path d="M12 11V8M10 8h4"/>'),
    '🍞': S('<path d="M4 10a4 4 0 0 1 4-5h8a4 4 0 0 1 4 5v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M9 9l-1 3M13 9l-1 3M17 9l-1 3"/>'),
    '🧁': S('<path d="M6 13h12l-1.5 8h-9z"/><path d="M5 13a3 3 0 0 1 1.5-5.5A5.5 5.5 0 0 1 17.5 7.5 3 3 0 0 1 19 13"/><path d="M10 13l.5 8M14 13l-.5 8"/>'),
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
    '🧊': S('<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 10h12M9 6.5v1.5M9 13v2.5"/>'),
    '🥐': S('<path d="M12 6c2.5 0 4 1.5 4.5 4l3 1c1 .5 1.5 2 .5 3.5L17 18l-1.5-2.5L12 17l-3.5-1.5L7 18l-3-3.5c-1-1.5-.5-3 .5-3.5l3-1C8 7.5 9.5 6 12 6z"/>'),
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
    '⏳': S('<path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9"/>'),
    '⌛': S('<path d="M7 3h10M7 21h10M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9"/>'),
    '👁': S('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    '👀': S('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>'),
    '🙈': S('<path d="M3 3l18 18"/><path d="M10.5 6.2A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3 3.6M6.6 6.6C3.8 8.4 2 12 2 12s3.5 6 10 6a9.6 9.6 0 0 0 4.4-1"/>'),
    '➜': S('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    '👋': S('<path d="M7 12V6a1.5 1.5 0 0 1 3 0v5M10 11V4.5a1.5 1.5 0 0 1 3 0V11M13 11V5.5a1.5 1.5 0 0 1 3 0V12M16 12V8.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-2.7L3.5 15a1.5 1.5 0 0 1 2.5-1.7L7 15"/>'),
    '👤': S('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    '👥': S('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>'),
    '📚': S('<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="M16 5l3.5-1 3 15.5-3.5 1z"/>'),
    '🔧': S('<path d="M14.5 6.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 1-2-2z"/><path d="M14.5 6.5L18 3l3 3-3.5 3.5"/>'),
    '🛠': S('<path d="M14.5 6.5a4 4 0 0 0 5 5l-9 9a2.1 2.1 0 0 1-3-3l9-9a4 4 0 0 1-2-2z"/><path d="M14.5 6.5L18 3l3 3-3.5 3.5"/>'),
    '🧹': S('<path d="M14 3l-4 9M6 12h8l2 9H4z"/><path d="M8 16v5M12 16v5"/>'),
    '🖨': S('<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>'),
    '📜': S('<path d="M7 3h11a2 2 0 0 1 2 2v2h-4M7 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7"/><path d="M9 9h6M9 13h6M9 17h4"/>'),
    '☀': S('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    '🌙': S('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
    '🐭': S('<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><path d="M5 14a7 7 0 0 0 14 0c0-3-3-5-7-5s-7 2-7 5z"/><path d="M10 14h.01M14 14h.01"/>'),
    '🐀': S('<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><path d="M5 14a7 7 0 0 0 14 0c0-3-3-5-7-5s-7 2-7 5z"/>'),
    '🧂': S('<path d="M8 8h8l1 13H7z"/><path d="M9 8V5a3 3 0 0 1 6 0v3M11 4h.01M13 4h.01"/>'),
    '🌾': S('<path d="M12 21V9M12 9c-2-1-3-3-3-5 2 1 3 3 3 5zM12 9c2-1 3-3 3-5-2 1-3 3-3 5zM12 14c-2-1-4-2-4-4 2 0 4 2 4 4zM12 14c2-1 4-2 4-4-2 0-4 2-4 4z"/>'),
    '🍰': S('<path d="M4 20h16V11L4 15z"/><path d="M4 15v5M12 12v8M4 15l8-4 8 0"/>'),
    '🎂': S('<rect x="4" y="11" width="16" height="9" rx="2"/><path d="M4 15c2 1.5 4 1.5 5.3 0s2.7-1.5 4 0 3.3 1.5 6.7 0M12 7v4M12 4v.5"/>'),
    '🥚': S('<path d="M12 3c-3.5 0-6 6-6 10a6 6 0 0 0 12 0c0-4-2.5-10-6-10z"/>'),
    '🧈': S('<path d="M3 15l4-6h14l-4 6z"/><path d="M3 15v4h14v-4M17 19l4-6v-4"/>'),
    '🥛': S('<path d="M8 3h8v3l1 3v12H7V9l1-3z"/><path d="M7 12h10"/>'),
    '🍫': S('<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M6 9h12M6 15h12M12 3v18"/>'),
    '🍓': S('<path d="M12 8c4 0 7 2 7 5 0 4-4 8-7 8s-7-4-7-8c0-3 3-5 7-5z"/><path d="M9 4l3 4 3-4M12 3v5"/>'),
    '🍋': S('<path d="M5 12a7 5 0 0 1 14 0 7 5 0 0 1-14 0z"/><path d="M5 12H3M21 12h-2"/>'),
    '🧑': S('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    '👩': S('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    '👨': S('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
    '🏪': S('<path d="M3 9l2-5h14l2 5"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 11v9h14v-9M10 20v-5h4v5"/>'),
    '🔥': S('<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 3 3 5 1-2 1-5 1-9z"/>'),
    '💶': S('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M15 9.5a3.5 3.5 0 1 0 0 5M8 11h5M8 13h5"/>'),
    '💳': S('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>'),
    '🔗': S('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    '📌': S('<path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/>'),
    '📍': S('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
    '🏁': S('<path d="M5 21V4M5 4h13l-2 4 2 4H5"/>'),
    '❓': S('<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17v.5"/>'),
    '❗': S('<path d="M12 4v11M12 19v.5"/>'),
    '🆕': S('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>'),
    '💰': S('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5A4 4 0 1 0 15.5 15.5M7.5 11h6M7.5 13.5h6"/>')
  };
  const cle = (t) => (t || '').replace(/️/g, '').trim();
  const iconeDe = (t) => ICONES[cle(t)] || ICONES[[...cle(t)][0]] || null;
  // Pages en Vue : elles affichent elles-mêmes leurs icônes (window.iconeSvg) ; theme.js n'y touche pas
  const dansVue = (n) => { const e = n && (n.nodeType === 1 ? n : n.parentElement); return !!(e && e.closest && e.closest('[data-v-app]')); };
  const EMOJI_DEBUT = /^[\s\p{Extended_Pictographic}️‍]+/u;

  window.iconeSvg = (e) => iconeDe(e) || ICONE_GENERIQUE;

  function retirerEmojiDebut(el) {
    if (dansVue(el)) return;
    const n = el.firstChild;
    if (n && n.nodeType === 3 && EMOJI_DEBUT.test(n.nodeValue)) {
      const v = n.nodeValue.replace(EMOJI_DEBUT, '');
      if (v.trim()) n.nodeValue = v;
    }
  }
  const ICONE_GENERIQUE = S('<rect x="5" y="5" width="14" height="14" rx="4"/><path d="M9 12h6"/>');
  function iconiser(el) {
    if (el.querySelector('svg') || dansVue(el)) return;
    const s = iconeDe(el.textContent);
    if (s) el.innerHTML = s;
    else if (/\p{Extended_Pictographic}/u.test(el.textContent) || !el.textContent.trim()) el.innerHTML = ICONE_GENERIQUE; // jamais une pastille vide
  }

  // ---- Emojis dans le texte : remplacés par une icône sobre (ou retirés) ----
  const RE_EMO = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*\uFE0F?)/gu;
  const RE_TEST = /\p{Extended_Pictographic}/u;
  const RE_FLECHES = /^[◀▶]$/; // les flèches des semaines restent du texte
  function traiterTexte(n) {
    const v = n.nodeValue;
    if (!v || !RE_TEST.test(v)) return;
    const p = n.parentNode;
    if (!p || p.closest('script,style,textarea,[data-emoji-ok],[data-v-app]')) return;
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
    if (racine.nodeType !== 1 || dansVue(racine)) return;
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
    if (!racine || racine.nodeType !== 1 || dansVue(racine)) return;
    const liste = racine.matches && racine.matches('input[type=number]') ? [racine] : [...racine.querySelectorAll('input[type=number]')];
    liste.forEach(el => {
      if (el.dataset.virgule || dansVue(el)) return;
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
