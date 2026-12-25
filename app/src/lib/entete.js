// Haut de page commun (en dehors de Vue, écrit dans app/pages/*.html) :
// logo au centre, icône maison, initiales du profil, titre sous le bandeau, bouton « page précédente »
import { ICONES } from '@/lib/icones.js';
import { getProfil, initiales } from '@/lib/profil.js';

const EMOJI_DEBUT = /^[\s\p{Extended_Pictographic}\uFE0F\u200D]+/u;

export function preparerEntete() {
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
    h1.textContent = h1.textContent.replace(EMOJI_DEBUT, '');
  }
  // Logo au centre du bandeau
  const logo = document.createElement('a');
  logo.className = 'logo-lien'; logo.href = './index.html'; logo.setAttribute('aria-label', 'Accueil');
  logo.innerHTML = '<img class="logo-entete" src="logo-blanc.png?v=4" alt="Pâtisserie Daniel Desauw">';
  accueil.parentNode.insertBefore(logo, accueil.nextSibling);
  // Icône maison
  accueil.innerHTML = ICONES['🏠']; accueil.title = 'Accueil';
  // Profil : initiales à la place du petit cuisinier
  const bp = header.querySelector('button[onclick="effacerProfil()"], div[title="Profil verrouillé sur cette page"]');
  if (bp) {
    const nom = (getProfil() || {}).nom || '';
    bp.textContent = initiales(nom);
    bp.title = nom ? nom + ' — changer de profil' : 'Changer de profil';
  }
  // Bouton « page précédente » (sauf sur l'accueil)
  const page = location.pathname.split('/').pop();
  if (page !== '' && page !== 'index.html' && !document.getElementById('bouton-retour')) {
    const b = document.createElement('button');
    b.id = 'bouton-retour'; b.type = 'button'; b.title = 'Page précédente'; b.textContent = '←';
    b.setAttribute('aria-label', 'Page précédente');
    b.style.cssText = 'width:44px;height:44px;flex-shrink:0;border-radius:50%;border:none;background:var(--surface, #fff);color:var(--texte, #241A14);font-size:24px;font-weight:700;cursor:pointer;padding:0;line-height:1;';
    b.onclick = () => {
      if (history.length > 1 && document.referrer && document.referrer.indexOf(location.origin) === 0) history.back();
      else location.href = 'index.html';
    };
    header.insertBefore(b, header.firstChild);
  }
}
