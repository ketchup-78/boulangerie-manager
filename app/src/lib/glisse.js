// Glisser une ligne vers la gauche pour faire apparaître un bouton rouge « Supprimer » (comme sur iPhone).
// Utilisation :  const { vGlisse, fermerOuverte } = creerGlisse();   puis  <div v-glisse class="…">
// (v-glisse="false" : la ligne ne glisse pas, par exemple pour les profils qui n'ont pas le droit de supprimer)
// La ligne doit être posée dans un conteneur qui contient le bouton rouge (voir Catalogue.vue / Recettes.vue).
export function creerGlisse(largeur = 110) {
  let ouverte = null;

  function fermer(t) {
    if (t) { t.style.transform = ''; t.dataset.ouvert = ''; }
    if (ouverte === t) ouverte = null;
  }

  function activer(tuile) {
    let x0 = 0, y0 = 0, base = 0, dx = 0, actif = false, decide = false, glisse = false, vitesse = 0, tPrec = 0, xPrec = 0;
    tuile.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      x0 = e.clientX; y0 = e.clientY; base = tuile.dataset.ouvert ? -largeur : 0;
      dx = 0; actif = true; decide = false; glisse = false; vitesse = 0; tPrec = e.timeStamp; xPrec = e.clientX;
    });
    tuile.addEventListener('pointermove', e => {
      if (!actif) return;
      const mx = e.clientX - x0, my = e.clientY - y0;
      // on attend 10 px pour savoir si c'est un glissé horizontal ou un défilement de la page
      if (!decide && Math.abs(mx) + Math.abs(my) > 10) {
        decide = true; glisse = Math.abs(mx) > Math.abs(my);
        if (glisse) { tuile.setPointerCapture(e.pointerId); tuile.classList.add('tire'); if (ouverte && ouverte !== tuile) fermer(ouverte); }
      }
      if (!glisse) return;
      const t = e.timeStamp, dt = t - tPrec;
      if (dt > 0) vitesse = vitesse * 0.5 + ((e.clientX - xPrec) / dt) * 0.5;   // px/ms, lissée
      tPrec = t; xPrec = e.clientX;
      dx = mx;
      let pos = base + dx;
      if (pos > 0) pos *= 0.25;                                  // résistance vers la droite
      if (pos < -largeur) pos = -largeur + (pos + largeur) * 0.25; // et au-delà du bouton
      tuile.style.transform = `translateX(${pos}px)`;
    });
    const fin = () => {
      if (!actif) return; actif = false; tuile.classList.remove('tire');
      if (!glisse) return;
      // On regarde où la ligne irait avec l'élan du doigt (comme sur iPhone) : un petit coup sec suffit
      const projete = base + dx + vitesse * 99;   // élan : vitesse (px/ms) × 0,99 / (1 − 0,99)
      const ouvrir = projete < -largeur / 2;
      tuile.style.transform = ouvrir ? `translateX(${-largeur}px)` : '';
      tuile.dataset.ouvert = ouvrir ? '1' : '';
      ouverte = ouvrir ? tuile : (ouverte === tuile ? null : ouverte);
    };
    tuile.addEventListener('pointerup', fin);
    tuile.addEventListener('pointercancel', fin);
    // un glissé n'est pas un clic ; toucher une ligne ouverte la referme
    tuile.addEventListener('click', e => {
      if (glisse) { glisse = false; e.stopPropagation(); return; }
      if (tuile.dataset.ouvert) { fermer(tuile); e.stopPropagation(); }
    }, true);
  }

  return { vGlisse: { mounted: (el, b) => { if (b.value !== false) activer(el); } }, fermerOuverte: () => fermer(ouverte) };
}
