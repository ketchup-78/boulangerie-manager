// Règles du calculateur de quantités (recettes.html) : mêmes formules qu'avant la migration
import { sansAccent } from '@/lib/base.js';

// 1234,5 → « 1 234,5 » (au plus d décimales)
export const fmtN = (x, d) => x.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
export function fmtG(g) {
  if (g < 10) return fmtN(g, 1) + ' g';
  return fmtN(Math.round(g), 0) + ' g';
}
// Nombre tapé (la virgule marche) ; vide, invalide ou négatif → null
export function nombreSaisi(t) { const x = parseFloat(String(t).replace(/\s/g, '').replace(',', '.')); return isFinite(x) && x >= 0 ? x : null; }

// Poids total de pâte : toutes les lignes en g
export function totalPateG(calcul) { return (calcul.lignes || []).filter(l => l.unite === 'g').reduce((a, l) => a + (Number(l.quantite) || 0), 0); }

// Le calcul se fait sur la farine (toutes les lignes « farine » en g) ; sans farine, sur le poids de pâte
export function nomBase(c) { return (c.lignes || []).some(l => /mella/i.test(l.nom)) ? 'Mella' : 'farine'; }
export function farineG(c) {
  const enG = (c.lignes || []).filter(l => l.unite === 'g');
  const somme = (ls) => ls.reduce((a, l) => a + (Number(l.quantite) || 0), 0);
  const f = somme(enG.filter(l => /farine|mella/i.test(l.nom)));
  // Sans farine, une « Préparation … » (mix tout prêt, ex. Pavé d'avoine IREKS) compte comme la farine
  return f || somme(enG.filter(l => /pr[ée]paration/i.test(l.nom)));
}

// Les graines et l'héritage se comptent en bacs (1 bac = 7 kg de pâte) ; la tradition, en kilos de farine
export const G_PAR_BAC = 7000;
// Recettes où l'on peut aussi demander des kilos de pâte
export const PATE_EN_PLUS = ['seigle'];
// Recettes qu'on demande directement en kilos de pâte (même s'il y a de la farine dans la fiche)
export const EN_PATE = ['pain surprise'];
// Recettes qu'on demande en pots : 1 pot = la recette telle qu'elle est écrite (taille du pot pour l'affichage)
export const EN_POTS = { 'caramel mcdo': '500 ml' };
// Boutons de kilos de farine proposés pour certaines recettes (nom sans accent)
export const PUCES_RECETTE = { 'tradition': [25, 50, 75, 100], 'bucheron': [6, 10, 12, 14, 18], 'triple alliance': [1, 1.5, 2, 3, 4], 'viennoise': [7, 10], 'pave d’avoine': [1, 2, 3, 4], "pave d'avoine": [1, 2, 3, 4] };

export function libPuce(k, m) { return fmtN(k, 1) + ' ' + ((m.bacs || m.pots) && k <= 1 ? (m.bacs ? 'bac' : 'pot') : m.unite); }

// Comment on saisit la quantité pour cette recette : bacs ou kilos, et la 2e case (pains ou bacs)
export function modeSaisie(r) {
  const c = r.calcul;
  if (/graine|heritage/.test(sansAccent(r.nom))) {
    return { bacs: true, question: 'Combien de bacs ?', unite: 'bacs', gParUnite: G_PAR_BAC, baseG: totalPateG(c), puces: [2, 4, 6, 8], secNb: Number(c.nombre_unites) || 0, secNom: 'pains' };
  }
  const pot = EN_POTS[sansAccent(r.nom).trim()];
  if (pot) {
    return { bacs: false, pots: true, potLib: pot, quoi: 'pots de ' + pot, question: 'Combien de pots de ' + pot + ' ?', unite: 'pots', gParUnite: totalPateG(c), baseG: totalPateG(c), puces: [1, 2, 3, 4], secNb: 0, secNom: 'pains' };
  }
  const pateEnPlus = PATE_EN_PLUS.includes(sansAccent(r.nom).trim());
  const f = EN_PATE.includes(sansAccent(r.nom).trim()) ? 0 : farineG(c), tradi = /^tradition$/.test(sansAccent(r.nom).trim());
  return { bacs: false, quoi: f ? nomBase(c) : 'pâte', question: 'Combien de kilos de ' + (f ? nomBase(c) : 'pâte') + ' ?', unite: 'kg', gParUnite: 1000, baseG: f || totalPateG(c), puces: PUCES_RECETTE[sansAccent(r.nom).trim()] || [1, 2, 5, 10, 20],
    // la tradition se compte en bacs (1 bac = 7 kg de pâte), les autres en pains
    secNb: tradi ? totalPateG(c) / G_PAR_BAC : (Number(c.nombre_unites) || 0), secNom: tradi ? 'bacs' : 'pains', pateEnPlus };
}

// Méthode selon la quantité : une recette peut avoir un procédé différent à partir d'un certain lot
// calcul.methodes_par_lot = [{ min_kg: 10, etapes: [...] }]  (kg de la base : farine / mix)
export function methodeActive(c, kg) {
  const lots = (c.methodes_par_lot || []).filter(l => (l.etapes || []).length).sort((a, b) => b.min_kg - a.min_kg);
  const lot = kg !== null ? lots.find(l => kg >= l.min_kg) : null;
  if (lot) return { titre: 'Procédé pour ' + fmtN(lot.min_kg, 1) + ' kg et plus', etapes: lot.etapes };
  return { titre: lots.length ? 'Procédé pour moins de ' + fmtN(Math.min(...lots.map(l => l.min_kg)), 1) + ' kg' : '', etapes: c.methode || [] };
}

// Le moule s'affiche en petit sur l'étape de la méthode qui en parle (-2 : à la fin ; -1 : pas de moule)
export function etapeMoule(etapes, aUnMoule) {
  if (!aUnMoule) return -1;
  const i = (etapes || []).findIndex(e => /moule|mouler|moulage/i.test(e));
  return i >= 0 ? i : -2;
}

export function nettoyerNomFichier(nom) {
  return nom
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // enlève les accents
    .replace(/[^a-zA-Z0-9._-]/g, '_'); // remplace tout caractère non autorisé par _
}
