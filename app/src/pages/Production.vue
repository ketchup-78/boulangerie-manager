<!-- Production du jour (boulangerie) : fiche de production, signalements manqué / trop, documents du jour, du mois, de l'année -->
<script setup>
import { toastErreur, infoSousBouton } from '@/lib/notif.js';
import { telechargerPDF } from '@/lib/pdf.js';
import { farineG } from './recettes/calcul.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, nextTick, onMounted } from 'vue';
import { db, dateLocale, nombre } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import LigneProduit from './LigneProduit.vue';
import { PRODUITS_BOULANGERIE, PRODUITS_FETES } from '@/lib/produits.js';

const props = defineProps({ profil: Object, atelier: String });
const estChef = props.profil?.role === 'chef';

// ---------- Produits ----------
// unite « kg » = kilos de farine ; « pièce » = nombre de pains
const PRODUITS_FORM = PRODUITS_BOULANGERIE.concat(PRODUITS_FETES);
const NB_BASE = PRODUITS_BOULANGERIE.length;
// Saisies de l'après-midi (par Adel) : affichées et téléchargées, mais pas dans le formulaire
const EXTRAS_BOULANGERIE = [
  { nom: 'Tradition après-midi', unite: 'pièce' },
  { nom: 'Graines après-midi', unite: 'pièce' },
  { nom: 'Héritage après-midi', unite: 'pièce' },
  { nom: 'Tradition pas cuite', unite: 'pièce' },
  { nom: 'Tradition pas cuite après-midi', unite: 'pièce' },
  { nom: 'Tradition manquante matin', unite: 'pièce' },
  { nom: 'Baguettes manquantes après-midi', unite: 'pièce' }
];
const TOUS_PRODUITS = PRODUITS_FORM.concat(EXTRAS_BOULANGERIE);
const LIBELLES = { 'Graines après-midi': 'Graines après-midi (Adel)', 'Héritage après-midi': 'Héritage après-midi (Adel)', 'Tradition': 'Tradition matin', 'Tradition pas cuite': 'Tradition cassées matin', 'Tradition pas cuite après-midi': 'Tradition cassées après-midi', 'Tradition manquante matin': 'Tradition manquante matin' };
const lib = (n) => LIBELLES[n] || n;

// ---------- Fiche du jour ----------
const ligneVide = () => ({ valeur: '', manque: false, heure: '', trop: false, ouvert: false });
const lignes = ref(PRODUITS_FORM.map(ligneVide));
const jour = ref('');                                       // valeur de la case date
const jourSelectionne = computed(() => jour.value || dateLocale());
const totauxDuJour = ref({});
let detailsDuJour = {}; // « manqué / trop » du jour affiché : { produit: { manque, manque_heure, trop } }
const fetesVisibles = ref(false);
const fetesOuvert = ref(false);

const texteJour = computed(() => {
  const [a, m, j] = jourSelectionne.value.split('-').map(Number);
  const t = new Date(a, m - 1, j).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
  return t.charAt(0).toUpperCase() + t.slice(1);
});

// Les produits de fêtes se voient du 20 décembre au 2 janvier, ou un autre jour s'il y a déjà des données dessus
function majVisibiliteFetes(totaux) {
  const [, mo, jo] = jourSelectionne.value.split('-').map(Number);
  const dansLaFenetre = (mo === 12 && jo >= 20) || (mo === 1 && jo <= 2);
  const aDesDonnees = PRODUITS_FETES.some(p => (totaux && totaux[p.nom] > 0) || detailsDuJour[p.nom]);
  fetesVisibles.value = dansLaFenetre || aDesDonnees;
  if (aDesDonnees) fetesOuvert.value = true;
}

// ---------- Vue d'ensemble (cartes du haut) ----------
const quantite = (l) => nombre(l.valeur) || 0;
const nbMax = computed(() => fetesVisibles.value ? PRODUITS_FORM.length : NB_BASE);
const saisis = computed(() => lignes.value.filter((l, i) => i < nbMax.value && quantite(l) > 0).length);
const signes = computed(() => {
  const s = [];
  PRODUITS_FORM.forEach((p, i) => {
    const l = lignes.value[i];
    if (l.manque) s.push({ couleur: '#B00020', nom: p.nom, texte: 'a manqué' + (l.heure ? ' vers ' + l.heure.replace(':', 'h') : '') });
    if (l.trop) s.push({ couleur: '#E08A00', nom: p.nom, texte: 'en trop' });
  });
  return s;
});
const texteSignes = computed(() => {
  if (!signes.value.length) return 'rien à signaler';
  const nbManque = signes.value.filter(s => s.couleur === '#B00020').length;
  return nbManque + ' manqué · ' + (signes.value.length - nbManque) + ' en trop';
});
// Tradition cuite : ce qui est saisi (matin) + après-midi, moins les cassées (chef seulement)
const cuit = computed(() => {
  const t = totauxDuJour.value;
  const matin = quantite(lignes.value[1]);
  const apm = t['Tradition après-midi'] || 0, pc = (t['Tradition pas cuite'] || 0) + (t['Tradition pas cuite après-midi'] || 0);
  const cuites = matin + apm - pc;
  const b = Math.round(cuites / 20 * 10) / 10;
  return { cuites, texte: String(b).replace('.', ',') + ' bac' + (b > 1 ? 's' : '') + ' · ' + pc + ' cassée' + (pc > 1 ? 's' : '') };
});

// ---------- Pièces d'après la recette (produits en kg) ----------
const poidsPieceParProduit = ref({});
const sansAccentP = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").toLowerCase().trim();
async function chargerRecettesPieces() {
  const { data } = await db().from('recettes').select('nom, calcul').not('calcul', 'is', null);
  const recettes = (data || []).map(r => {
    const c = r.calcul || {};
    const enG = (c.lignes || []).filter(l => l.unite === 'g');
    const pate = enG.reduce((a, l) => a + (Number(l.quantite) || 0), 0);
    const farine = farineG(c);   // même règle que la page Recettes (farine, Mella ou « Préparation »)
    const nb = Number(c.nombre_unites) || (Number(c.poids_unite_g) ? pate / Number(c.poids_unite_g) : 0);
    // grammes de farine pour une pièce (les kilos de la fiche de production sont des kilos de farine)
    return { nom: sansAccentP(r.nom), poids: farine && nb ? farine / nb : 0 };
  }).filter(r => r.poids > 0);
  const poids = {};
  PRODUITS_FORM.forEach(p => {
    const n = sansAccentP(p.nom);
    const r = recettes.find(x => x.nom === n) || recettes.find(x => (' ' + x.nom + ' ').includes(' ' + n + ' ') && (!/noel/.test(x.nom) || /noel/.test(n)));
    if (r) poids[p.nom] = r.poids;
  });
  poidsPieceParProduit.value = poids;
}
// kg = kilos de farine → pièces ; pièces → kilos de farine
function pieces(p, l) {
  const poids = poidsPieceParProduit.value[p.nom], kg = nombre(l.valeur);
  if (!poids || !(kg > 0)) return '';
  return p.unite === 'kg'
    ? '≈ ' + Math.round(kg * 1000 / poids) + ' pièces (d\'après la recette)'
    : '≈ ' + (Math.round(kg * poids / 100) / 10).toLocaleString('fr-FR') + ' kg de farine (d\'après la recette)';
}

// ---------- Chargement / changement de jour ----------
async function obtenirTotalDuJour(dateVoulue) {
  const date = dateVoulue || jourSelectionne.value;
  const { data, error } = await db().from('production_jour').select('*')
    .eq('date_production', date).eq('atelier', 'boulangerie');
  const totaux = {};
  PRODUITS_FORM.forEach(p => totaux[p.nom] = 0);
  detailsDuJour = {};
  if (error || !data) { totauxDuJour.value = totaux; return totaux; }
  data.forEach(l => {
    totaux[l.produit] = parseFloat(l.quantite);
    if (l.manque || l.trop) detailsDuJour[l.produit] = { manque: l.manque, manque_heure: l.manque_heure, trop: l.trop };
  });
  totauxDuJour.value = totaux;
  return totaux;
}

function decalerJour(n) {
  const [a, m, j] = jourSelectionne.value.split('-').map(Number);
  jour.value = dateLocale(new Date(a, m - 1, j + n, 12));
  changerJour();
}
function choisirJour(valeur) { jour.value = valeur; changerJour(); }

// Changer de jour repart sur des champs vides, puis la fiche se remplit avec ce qui est déjà enregistré (par toi, Adel ou Mathieu)
async function changerJour() {
  lignes.value.forEach(l => Object.assign(l, ligneVide()));
  majVisibiliteFetes(null);
  await chargerValeursExistantes();
  if (docVisible.value) afficherDocument();
}

async function chargerValeursExistantes() {
  const jourDemande = jourSelectionne.value;
  const totaux = await obtenirTotalDuJour();
  if (jourDemande !== jourSelectionne.value) return; // le jour a changé pendant le chargement
  PRODUITS_FORM.forEach((p, i) => {
    const d = detailsDuJour[p.nom];
    Object.assign(lignes.value[i], {
      valeur: totaux[p.nom] > 0 ? String(totaux[p.nom]) : '',
      manque: !!(d && d.manque), heure: d && d.manque_heure ? d.manque_heure : '', trop: !!(d && d.trop),
      ouvert: !!d
    });
  });
  majVisibiliteFetes(totaux);
}

// ---------- Enregistrer ----------
const message = ref({ texte: '', bon: true, visible: false });
function messageProduction(texte, bon) {
  message.value = { texte, bon, visible: true };
  clearTimeout(messageProduction.t);
  messageProduction.t = setTimeout(() => { message.value.visible = false; }, bon ? 4000 : 8000);
}

const enregistrerProduction = unSeulAppui(async function() {
  const date = jourSelectionne.value;
  const enregistre_par = props.profil ? props.profil.nom : null;
  const aEnvoyer = PRODUITS_FORM.map((p, i) => {
    const l = lignes.value[i];
    return {
      produit: p.nom, unite: p.unite, quantite: quantite(l),
      date_production: date, atelier: 'boulangerie', enregistre_par,
      manque: l.manque, manque_heure: l.manque ? (l.heure || null) : null,
      trop: l.trop
    };
  });
  const { error } = await db().from('production_jour').upsert(aEnvoyer, { onConflict: 'produit,atelier,date_production' });
  if (error) { messageProduction('Erreur : ' + error.message, false); return; }
  messageProduction('Production enregistrée pour le ' + date.split('-').reverse().join('/') + '.', true);
  if (docVisible.value) afficherDocument();
});

// ---------- Document du jour ----------
const docVisible = ref(false);
const docJour = ref(null);
const zoneDoc = ref(null), zoneMois = ref(null), zoneAnnee = ref(null);
const defiler = async (zone) => { await nextTick(); zone.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

function texteAlertes(d) {
  if (!d) return '';
  const m = [];
  if (d.manque) m.push('manqué' + (d.manque_heure ? ' vers ' + d.manque_heure.replace(':', 'h') : ''));
  if (d.trop) m.push('trop');
  return m.join(' · ');
}

async function basculerDocument() {
  if (docVisible.value) { docVisible.value = false; return; }
  await afficherDocument();
  docVisible.value = true;
  defiler(zoneDoc);
}

// Pains en kg : le total en pièces d'après la recette, les kilos entre parenthèses (« 16 pièces (3,91 kg) »)
function texteQuantite(p, q) {
  const poids = poidsPieceParProduit.value[p.nom];
  if (p.unite !== 'kg' || !poids || !(q > 0)) return String(q).replace('.', ',') + ' ' + p.unite;
  const n = Math.round(q * 1000 / poids);
  return n + ' pièce' + (n > 1 ? 's' : '') + ' (' + String(q).replace('.', ',') + ' kg)';
}
async function afficherDocument() {
  const date = jourSelectionne.value;
  const totaux = await obtenirTotalDuJour(date);
  docJour.value = {
    date: date.split('-').reverse().join('/'),
    lignes: TOUS_PRODUITS.filter(p => PRODUITS_BOULANGERIE.includes(p) || totaux[p.nom] > 0 || detailsDuJour[p.nom])
      .map(p => ({ nom: lib(p.nom), texte: texteQuantite(p, totaux[p.nom] || 0), alertes: texteAlertes(detailsDuJour[p.nom]) }))
  };
}

// ---------- Fiches spéciales (à garder pour les années suivantes) ----------
// Chaque fiche additionne la production de plusieurs jours ; « sauf » = produits de ce jour-là qu'on ne compte pas.
const FICHES_SPECIALES = [
  { titre: 'Jeudi 24 décembre 2026', jours: [
    { date: '2026-12-23', sauf: (nom) => ['Baguettes', 'Graines', 'Héritage', 'Graines après-midi', 'Héritage après-midi'].includes(nom) || /^tradition/i.test(nom) },   // la veille : les spéciaux seulement (sans baguettes, traditions, graines, héritage)
    { date: '2026-12-24' }
  ],
  // Ajoutés à la main par le chef (en pièces)
  ajouts: [{ nom: 'Viking de Noël', pieces: 64 }, { nom: 'Châtaigne figue', pieces: 20 }, { nom: 'Pain du réveillon', pieces: 30 }, { nom: 'Seigle noix', pieces: 46 }, { nom: 'Viennoise', kg: -7 }, { nom: 'Seigle figue', kg: 26 }] },
  { titre: 'Jeudi 31 décembre 2026', note: 'Ouverture de la boutique à 7 h, très calme jusqu’à 8 h 30. Manque de spéciaux en général à 14 h 30 : on peut augmenter un petit peu.', jours: [
    { date: '2026-12-30', sauf: (nom) => ['Baguettes', 'Graines', 'Héritage', 'Graines après-midi', 'Héritage après-midi'].includes(nom) || /^tradition/i.test(nom) },   // la veille : les spéciaux seulement
    { date: '2026-12-31' }
  ],
  // Spéciaux du 30 faits en tâche mais sans ligne dans la fiche, plus les ajouts du chef
  ajouts: [{ nom: 'Viking de Noël', pieces: 20 }, { nom: 'Pain du réveillon', pieces: 16 }, { nom: 'Seigle figue', pieces: 36 }, { nom: 'Seigle noix', pieces: 20 },
           { nom: 'Bûcheron', kg: 26 }, { nom: 'Breton', kg: 2 }] }
];
const ficheSpe = ref(null);
const zoneFicheSpe = ref(null);
async function ouvrirFicheSpeciale(f) {
  const dates = f.jours.map(j => j.date);
  const { data, error } = await db().from('production_jour').select('produit, quantite, date_production')
    .eq('atelier', 'boulangerie').in('date_production', dates);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  const parProduit = {};
  (data || []).forEach(l => {
    const j = f.jours.find(x => x.date === l.date_production);
    const q = parseFloat(l.quantite) || 0;
    if (!q || (j.sauf && j.sauf(l.produit))) return;
    const e = (parProduit[l.produit] = parProduit[l.produit] || { total: 0, parJour: {} });
    e.total = Math.round((e.total + q) * 100) / 100;
    e.parJour[l.date_production] = q;
  });
  const jourCourt = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
  const qte = (q, u) => String(q).replace('.', ',') + ' ' + (u === 'pièce' && q > 1 ? 'pièces' : u);
  // Ajouts à la main : sur un produit en kg, on convertit les pièces en kilos d'après la recette
  const lignesEnPlus = [];
  (f.ajouts || []).forEach(a => {
    const p = TOUS_PRODUITS.find(x => x.nom === a.nom);
    const poids = p && poidsPieceParProduit.value[p.nom];
    if (p && a.kg) {   // correction en kilos (ex. − 7 kg)
      const e = (parProduit[p.nom] = parProduit[p.nom] || { total: 0, parJour: {} });
      e.total = Math.max(0, Math.round((e.total + a.kg) * 100) / 100);
      e.correction = (a.kg > 0 ? '+ ' : '− ') + String(Math.abs(a.kg)).replace('.', ',') + (a.kg > 0 ? ' kg ajoutés à la main' : ' kg retirés à la main');
    } else if (p && p.unite === 'kg' && poids) {
      const e = (parProduit[p.nom] = parProduit[p.nom] || { total: 0, parJour: {} });
      e.total = Math.round((e.total + a.pieces * poids / 1000) * 100) / 100;
      e.ajout = a.pieces;
    } else if (p && p.unite === 'pièce') {
      const e = (parProduit[p.nom] = parProduit[p.nom] || { total: 0, parJour: {} });
      e.total += a.pieces; e.ajout = a.pieces;
    } else lignesEnPlus.push({ nom: a.nom, texte: a.kg ? String(a.kg).replace('.', ',') + ' kg' : a.pieces + ' pièces', detail: 'ajouté à la main' });
  });
  ficheSpe.value = {
    titre: f.titre, note: f.note || '',
    sousTitre: 'Production du ' + dates.map(jourCourt).join(' + ') + ' (la veille : spéciaux seulement)',
    lignes: TOUS_PRODUITS.filter(p => parProduit[p.nom]).map(p => {
      const e = parProduit[p.nom];
      const jours = Object.keys(e.parJour);
      return { nom: lib(p.nom), texte: p.unite === 'pièce' ? qte(e.total, p.unite) : texteQuantite(p, e.total),
        detail: [jours.length > 1 ? jours.sort().map(d => jourCourt(d) + ' : ' + qte(e.parJour[d], p.unite)).join(' · ') : jours.length ? 'le ' + jourCourt(jours[0]) : '',
                 e.ajout ? '+ ' + e.ajout + ' pièces ajoutées à la main' : '', e.correction || ''].filter(Boolean).join(' · ') };
    }).concat(lignesEnPlus)
  };
  defiler(zoneFicheSpe);
}

// ---------- Total du mois ----------
const moisVisible = ref(false);
const moisDoc = ref(null);

async function obtenirTotalDuMois(date) {
  const [an, mois] = date.split('-');
  const premierJour = `${an}-${mois}-01`;
  const dernierJourNum = new Date(parseInt(an), parseInt(mois), 0).getDate();
  const dernierJour = `${an}-${mois}-${String(dernierJourNum).padStart(2, '0')}`;
  const { data, error } = await db().from('production_jour').select('*')
    .eq('atelier', 'boulangerie').gte('date_production', premierJour).lte('date_production', dernierJour);
  if (error) return { erreur: error.message };
  const totaux = {}, joursManque = {}, joursTrop = {};
  (data || []).forEach(l => {
    totaux[l.produit] = (totaux[l.produit] || 0) + parseFloat(l.quantite);
    if (l.manque) joursManque[l.produit] = (joursManque[l.produit] || 0) + 1;
    if (l.trop) joursTrop[l.produit] = (joursTrop[l.produit] || 0) + 1;
  });
  return { totaux, joursManque, joursTrop, an, mois };
}

async function basculerTotalMois() {
  if (moisVisible.value) { moisVisible.value = false; return; }
  const r = await obtenirTotalDuMois(jourSelectionne.value);
  if (r.erreur) { moisDoc.value = { erreur: r.erreur }; moisVisible.value = true; return; }
  moisDoc.value = {
    titre: r.mois + '/' + r.an,
    lignes: TOUS_PRODUITS.filter(p => r.totaux[p.nom]).map(p => {
      const m = r.joursManque[p.nom], t = r.joursTrop[p.nom];
      const alertes = [m ? 'manqué ' + m + ' jour' + (m > 1 ? 's' : '') : '', t ? 'trop ' + t + ' jour' + (t > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
      return { nom: lib(p.nom), texte: r.totaux[p.nom] + ' ' + p.unite, alertes };
    })
  };
  moisVisible.value = true;
  defiler(zoneMois);
}

async function telechargerProductionMois() {
  const { totaux, joursManque, joursTrop, an, mois, erreur } = await obtenirTotalDuMois(jourSelectionne.value);
  if (erreur) { toastErreur('Erreur : ' + erreur); return; }
  if (!totaux || Object.keys(totaux).length === 0) { infoSousBouton('Aucune donnée pour ce mois.'); return; }
  const l = [];
  TOUS_PRODUITS.forEach(p => {
    if (totaux[p.nom]) l.push([lib(p.nom), totaux[p.nom], p.unite, joursManque[p.nom] || 0, joursTrop[p.nom] || 0]);
  });
  telechargerPDF('production_boulangerie_' + an + '-' + mois, 'Production du mois', ['Produit', 'Quantité totale', 'Unité', 'Jours manqué', 'Jours trop'], l, ['Mois : ' + mois + '/' + an]);
}

// ---------- Historique de l'année ----------
const annee = ref({ visible: false, etat: '', erreur: '' }); // etat : chargement | erreur | vide | ok
const historiqueAnnee = ref([]);
const moisHistoriqueChoisi = ref(null);

async function chargerLignesAnnee() {
  const dansUnAn = new Date();
  dansUnAn.setFullYear(dansUnAn.getFullYear() - 1);
  const dateLimite = dateLocale(dansUnAn);
  let toutes = [];
  for (let debut = 0; ; debut += 1000) {
    const { data, error } = await db().from('production_jour').select('*')
      .eq('atelier', 'boulangerie').gte('date_production', dateLimite)
      .order('date_production', { ascending: true }).range(debut, debut + 999);
    if (error) return { erreur: error.message };
    toutes = toutes.concat(data || []);
    if (!data || data.length < 1000) break;
  }
  return { lignes: toutes };
}

function ordreProduits(noms) {
  const connus = TOUS_PRODUITS.map(p => p.nom);
  return noms.slice().sort((a, b) => {
    const ia = connus.indexOf(a), ib = connus.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib) || a.localeCompare(b);
  });
}
const formaterNombre = (n) => (Math.round(n * 10) / 10).toLocaleString('fr-FR');
const totalPar = (ls) => { const t = {}; ls.forEach(l => { t[l.produit] = (t[l.produit] || 0) + parseFloat(l.quantite); }); return t; };

async function basculerHistoriqueAnnee() {
  if (annee.value.visible) { annee.value.visible = false; return; }
  annee.value = { visible: true, etat: 'chargement', erreur: '' };
  defiler(zoneAnnee);
  const r = await chargerLignesAnnee();
  if (r.erreur) { annee.value.etat = 'erreur'; annee.value.erreur = r.erreur; return; }
  historiqueAnnee.value = r.lignes.filter(l => parseFloat(l.quantite) > 0);
  if (historiqueAnnee.value.length === 0) { annee.value.etat = 'vide'; return; }
  moisHistoriqueChoisi.value = moisAnnee.value[0];
  annee.value.etat = 'ok';
}

const moisAnnee = computed(() => [...new Set(historiqueAnnee.value.map(l => l.date_production.slice(0, 7)))].sort().reverse());
const nomMois = (m) => {
  const [an, mo] = m.split('-').map(Number);
  const t = new Date(an, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
// 1) Total de chaque produit sur 1 an
const lignesAn = computed(() => { const t = totalPar(historiqueAnnee.value); return ordreProduits(Object.keys(t)).map(n => ({ nom: lib(n), texte: formaterNombre(t[n]) })); });
// 2) Total du mois choisi  3) jours saisis seulement
const duMois = computed(() => historiqueAnnee.value.filter(l => l.date_production.startsWith(moisHistoriqueChoisi.value)));
const lignesMois = computed(() => { const t = totalPar(duMois.value); return ordreProduits(Object.keys(t)).map(n => ({ nom: lib(n), texte: formaterNombre(t[n]) })); });
const joursMois = computed(() => {
  const parJour = {};
  duMois.value.forEach(l => { (parJour[l.date_production] = parJour[l.date_production] || {})[l.produit] = parseFloat(l.quantite); });
  return Object.keys(parJour).sort().reverse().map(d => {
    const [an, mo, jo] = d.split('-').map(Number);
    return {
      date: d,
      titre: new Date(an, mo - 1, jo).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
      detail: ordreProduits(Object.keys(parJour[d])).map(n => `${lib(n)} ${formaterNombre(parJour[d][n])}`).join(' · ')
    };
  });
});

async function telechargerHistoriqueAnnuel() {
  const r = await chargerLignesAnnee();
  if (r.erreur) { toastErreur('Erreur : ' + r.erreur); return; }
  const data = r.lignes;
  if (!data || data.length === 0) { infoSousBouton('Aucune donnée sur les 12 derniers mois.'); return; }
  const l = data.map(x => [x.date_production.split('-').reverse().join('/'), lib(x.produit), x.quantite, x.unite || '', x.enregistre_par || '']);
  telechargerPDF('historique_production_boulangerie_1an', 'Historique de production (12 mois)', ['Date', 'Produit', 'Quantité', 'Unité', 'Enregistré par'], l);
}

// ---------- Plus d'actions ----------
const plusOuvert = ref(false);

// ---------- Détail Tradition cuite (chef) ----------
const cuitVisible = ref(false);
const cuitOuvert = ref(false);
const cuitJour = ref('');
const cuitTitre = ref('');
const cuitContenu = ref(null); // { erreur } | { vide } | { total, lignes }
const carteCuit = ref(null);
// 1 bac = 20 traditions
const bacs = (n) => { const b = Math.round(n / 20 * 10) / 10; return '(' + String(b).replace('.', ',') + ' bac' + (b > 1 ? 's' : '') + ')'; };

function ouvrirCuit() {
  if (!cuitVisible.value) return;
  cuitOuvert.value = true;
  carteCuit.value.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function afficherCuitReel(choix) {
  let d = new Date();
  if (choix === 'semaine') d.setDate(d.getDate() - 7);
  else if (choix) d = new Date(choix + 'T12:00:00');
  const date = dateLocale(d);
  cuitJour.value = date;
  cuitVisible.value = true;
  cuitTitre.value = '· ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const noms = ['Tradition', 'Tradition après-midi', 'Tradition pas cuite', 'Tradition pas cuite après-midi', 'Tradition manquante matin'];
  const { data, error } = await db().from('production_jour').select('produit, quantite')
    .eq('atelier', 'boulangerie').eq('date_production', date).in('produit', noms);
  if (error) { cuitContenu.value = { erreur: error.message }; return; }
  const lu = {};
  (data || []).forEach(l => { lu[l.produit] = parseFloat(l.quantite) || 0; });
  if (lu['Tradition'] === undefined && lu['Tradition après-midi'] === undefined) { cuitContenu.value = { vide: true }; return; }
  const matin = lu['Tradition'] || 0, apm = lu['Tradition après-midi'] || 0;
  const pcM = lu['Tradition pas cuite'] || 0, pcA = lu['Tradition pas cuite après-midi'] || 0;
  cuitContenu.value = {
    total: matin + apm - pcM - pcA,
    lignes: [
      { titre: 'Matin', faites: matin, cassees: pcM, manque: lu['Tradition manquante matin'] || 0 },
      { titre: 'Après-midi', faites: apm, cassees: pcA, manque: 0 }
    ]
  };
}

// ---------- Message pour Adel (chef) ----------
const msg = ref({ date: '', tradition: '', graines: '', heritage: '', note: '' });
const msgRetour = ref({ texte: '', couleur: '', ok: false });
const msgAuto = ref([]);
const bac = (n) => String(n).replace('.', ',') + ' bac' + (n > 1 ? 's' : '');
const texteMessageAdel = (m) => {
  const l = [];
  if (m.tradition) l.push('Tradition ' + bac(m.tradition));
  if (m.graines) l.push('Graines ' + bac(m.graines));
  if (m.heritage) l.push('Héritage ' + bac(m.heritage));
  return l.join(' · ');
};

async function chargerMessageAuto() {
  const { data } = await db().from('messages_adel').select('*')
    .eq('date_pour', dateLocale()).eq('envoye', false).order('created_at', { ascending: true });
  msgAuto.value = data || [];
}

async function supprimerMessageAdel(id) {
  await db().from('messages_adel').delete().eq('id', id);
  chargerMessageAuto();
}

const envoyerMessageAdel = unSeulAppui(async function() {
  const num = (t) => { const v = nombre(t); return v > 0 ? v : null; };
  const ligne = {
    date_pour: msg.value.date || dateLocale(),
    tradition: num(msg.value.tradition), graines: num(msg.value.graines), heritage: num(msg.value.heritage),
    note: msg.value.note.trim() || null,
    cree_par: props.profil ? props.profil.nom : null
  };
  if (!ligne.tradition && !ligne.graines && !ligne.heritage && !ligne.note) { msgRetour.value = { texte: 'Rien à envoyer.', couleur: '#B00020', ok: false }; return; }
  const { error } = await db().from('messages_adel').insert([ligne]);
  if (error) { msgRetour.value = { texte: 'Erreur : ' + error.message, couleur: '#B00020', ok: false }; return; }
  msgRetour.value = { texte: 'Message enregistré : Adel est prévenu à 13h30 (tout de suite si c\'est après 13h30)', couleur: '#2E7D32', ok: true };
  Object.assign(msg.value, { tradition: '', graines: '', heritage: '', note: '' });
  chargerMessageAuto();
});

onMounted(() => {
  if (estChef) {
    afficherCuitReel();
    msg.value.date = dateLocale();
    chargerMessageAuto();
  }
  jour.value = dateLocale();
  changerJour();
  chargerRecettesPieces();
});
</script>

<template>
  <div class="jour-nav">
    <span></span>
    <div class="jour-choix">
      <button type="button" aria-label="Jour précédent" @click="decalerJour(-1)">‹</button>
      <div class="jour-label"><span>{{ texteJour }}</span><input id="date-production" type="date" :value="jour" aria-label="Choisir le jour" @change="choisirJour($event.target.value)"></div>
      <button type="button" aria-label="Jour suivant" @click="decalerJour(1)">›</button>
    </div>
  </div>

  <div class="kpis">
    <div v-if="estChef" class="kpi sombre" @click="ouvrirCuit">
      <div class="t">Tradition cuite</div><div class="v">{{ cuit.cuites }}</div><div class="s">{{ cuit.texte }}</div>
    </div>
    <div class="kpi">
      <div class="t">Produits saisis</div>
      <div class="v">{{ saisis }}<small> / {{ nbMax }}</small></div>
      <div class="barre"><i :style="{ width: Math.round(saisis / nbMax * 100) + '%' }"></i></div>
    </div>
    <div class="kpi" :class="{ alerte: signes.length }">
      <div class="t">Signalements</div><div class="v">{{ signes.length }}</div><div class="s">{{ texteSignes }}</div>
    </div>
  </div>
  <div v-show="signes.length" class="signalements">
    <div v-for="(s, k) in signes" :key="k"><span class="point" :style="{ background: s.couleur }"></span><b>{{ s.nom }}</b><span style="color:var(--texte-2, #6B5B52);">{{ s.texte }}</span></div>
  </div>

  <div class="card" style="padding:6px 22px 10px;">
    <div style="padding:14px 0 8px; display:flex; align-items:baseline; justify-content:space-between; gap:10px; flex-wrap:wrap;">
      <h2 style="margin:0;">Saisir la production</h2><span style="font-size:14px; color:var(--texte-2, #6B5B52);">Touche un chiffre pour le changer</span>
    </div>
    <div>
      <LigneProduit v-for="(p, i) in PRODUITS_BOULANGERIE" :key="p.nom" :p="p" :i="i" :ligne="lignes[i]" :pieces="pieces(p, lignes[i])" />
      <details v-show="fetesVisibles" class="repli" :open="fetesOuvert" style="margin:12px 0 4px; box-shadow:none; background:var(--fond, #FBF6F0);" @toggle="fetesOuvert = $event.target.open">
        <summary><Icone e="🎄" /> Produits de fêtes <small>&nbsp;· Noël, 31</small></summary>
        <div class="corps">
          <LigneProduit v-for="(p, k) in PRODUITS_FETES" :key="p.nom" :p="p" :i="NB_BASE + k" :ligne="lignes[NB_BASE + k]" :pieces="pieces(p, lignes[NB_BASE + k])" />
        </div>
      </details>
    </div>
  </div>

  <details v-if="estChef" class="repli">
    <summary>Message pour Adel</summary>
    <div class="corps">
      <div v-if="msgAuto.length" style="background:var(--jaune-clair, #FFF6DD);border-radius:12px;padding:12px;margin-bottom:14px;font-size:15px;">
        <b>Prévu pour 13h30 :</b>
        <div v-for="m in msgAuto" :key="m.id" style="margin-top:8px;">
          {{ texteMessageAdel(m) }}<template v-if="m.note"><br><small style="opacity:.65;">{{ m.note }}</small></template>{{ ' ' }}<button style="margin-left:8px;border:none;background:var(--surface-2, #eee);border-radius:8px;padding:6px 10px;" @click="supprimerMessageAdel(m.id)">Supprimer</button>
        </div>
      </div>
      <label style="font-size:14px;opacity:.7;">Pour le jour</label>
      <input v-model="msg.date" type="date" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;margin:4px 0 14px;box-sizing:border-box;">
      <div class="ligne-produit"><span>Tradition <small style="opacity:.6;">(bacs)</small></span><input v-model="msg.tradition" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></div>
      <div class="ligne-produit"><span>Graines <small style="opacity:.6;">(bacs)</small></span><input v-model="msg.graines" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></div>
      <div class="ligne-produit"><span>Héritage <small style="opacity:.6;">(bacs)</small></span><input v-model="msg.heritage" type="text" inputmode="decimal" autocomplete="off" placeholder="0"></div>
      <label style="font-size:14px;opacity:.7;">Message (facultatif)</label>
      <input v-model="msg.note" type="text" placeholder="Ex : pense à bien fariner" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;margin:4px 0 14px;box-sizing:border-box;"> <button class="primary" @click="envoyerMessageAdel">Envoyer à Adel</button>
      <div style="text-align:center;font-weight:600;margin-top:10px;min-height:22px;" :style="{ color: msgRetour.couleur }"><Icone v-if="msgRetour.ok" e="✅" /> {{ msgRetour.texte }}</div>
    </div>
  </details>

  <details v-show="cuitVisible" ref="carteCuit" class="repli" :open="cuitOuvert" @toggle="cuitOuvert = $event.target.open">
    <summary><span>Détail Tradition cuite <small>{{ cuitTitre }}</small></span></summary>
    <div class="corps">
      <input id="jour-cuit-reel" type="date" :value="cuitJour" @change="afficherCuitReel($event.target.value)">
      <button class="secondaire" style="margin:0 0 8px;" @click="afficherCuitReel('semaine')">Même jour la semaine dernière</button>
      <div id="contenu-cuit-reel">
        <template v-if="cuitContenu?.erreur">Erreur : {{ cuitContenu.erreur }}</template>
        <p v-else-if="cuitContenu?.vide" style="opacity:.6;margin:0;">Pas de production Tradition enregistrée ce jour-là.</p>
        <template v-else-if="cuitContenu">
          <p style="font-size:42px;font-weight:700;margin:0;font-family:'Fraunces',serif;">{{ cuitContenu.total }} <small style="font-size:16px;font-weight:400;opacity:.6;">traditions cuites <span style="font-size:15px;">{{ bacs(cuitContenu.total) }}</span></small></p>
          <div style="margin-top:10px;">
            <div v-for="l in cuitContenu.lignes" :key="l.titre" style="padding:10px 0;border-top:1px solid var(--bordure, #f0ebe3);">
              <b>{{ l.titre }}</b> : {{ l.faites }} faites {{ bacs(l.faites) }}<template v-if="l.cassees">, <span style="color:var(--rouge-texte, #B00020);font-weight:700;">{{ l.cassees }} cassées {{ bacs(l.cassees) }}</span></template>, donc <b>{{ l.faites - l.cassees }} cuites</b> {{ bacs(l.faites - l.cassees) }}
              <div v-if="l.cassees" style="margin-top:4px;color:var(--rouge-texte, #B00020);font-weight:600;">➜ prévoir {{ l.cassees }} de moins {{ bacs(l.cassees) }} le même jour la semaine prochaine</div>
              <div v-if="l.manque" style="margin-top:4px;color:var(--accent-texte, #A8135E);font-weight:700;"><Icone e="⚠" /> Il a manqué {{ l.manque }} {{ bacs(l.manque) }} ➜ prévoir {{ l.manque }} de plus {{ bacs(l.manque) }} le même jour la semaine prochaine</div>
            </div>
          </div>
        </template>
      </div>
    </div>
  </details>

  <div v-show="docVisible" ref="zoneDoc" class="document">
    <template v-if="docJour">
      <h3>Production du {{ docJour.date }}</h3>
      <p style="opacity:.6; font-size:13px; margin-top:0;">Boulangerie</p>
      <template v-for="l in docJour.lignes" :key="l.nom">
        <div class="ligne-doc"><span>{{ l.nom }}</span><strong>{{ l.texte }}</strong></div>
        <div v-if="l.alertes" style="font-size:13px;color:var(--rouge-texte, #B00020);font-weight:600;padding:0 0 6px;"><Icone e="⚠" /> {{ l.alertes }}</div>
      </template>
    </template>
  </div>

  <div v-show="ficheSpe" ref="zoneFicheSpe" class="document fiche-spe">
    <template v-if="ficheSpe">
      <h3><Icone e="⭐" /> {{ ficheSpe.titre }}</h3>
      <p style="opacity:.7; font-size:13px; margin-top:0;">{{ ficheSpe.sousTitre }}</p>
      <p v-if="ficheSpe.note" class="note-spe">{{ ficheSpe.note }}</p>
      <template v-for="l in ficheSpe.lignes" :key="l.nom">
        <div class="ligne-doc"><span>{{ l.nom }}<small class="detail-spe">{{ l.detail }}</small></span><strong>{{ l.texte }}</strong></div>
      </template>
      <button class="secondaire" style="margin-top:12px;" @click="ficheSpe = null">Fermer la fiche</button>
    </template>
  </div>

  <div v-show="moisVisible" ref="zoneMois" class="document">
    <p v-if="moisDoc?.erreur">Erreur : {{ moisDoc.erreur }}</p>
    <template v-else-if="moisDoc">
      <h3>Total du mois — {{ moisDoc.titre }}</h3>
      <p style="opacity:.6; font-size:13px; margin-top:0;">Boulangerie</p>
      <template v-for="l in moisDoc.lignes" :key="l.nom">
        <div class="ligne-doc"><span>{{ l.nom }}</span><strong>{{ l.texte }}</strong></div>
        <div v-if="l.alertes" style="font-size:13px;color:var(--rouge-texte, #B00020);font-weight:600;padding:0 0 6px;"><Icone e="⚠" /> {{ l.alertes }}</div>
      </template>
      <p v-if="!moisDoc.lignes.length" style="opacity:.5;">Aucune donnée pour ce mois.</p>
    </template>
  </div>

  <div v-show="annee.visible" ref="zoneAnnee" class="document">
    <p v-if="annee.etat === 'chargement'" style="opacity:.6;margin:0;">Chargement...</p>
    <p v-else-if="annee.etat === 'erreur'">Erreur : {{ annee.erreur }}</p>
    <p v-else-if="annee.etat === 'vide'" style="margin:0;">Aucune donnée sur les 12 derniers mois.</p>
    <template v-else-if="annee.etat === 'ok'">
      <h3><Icone e="📊" /> Total sur 1 an</h3>
      <div v-for="l in lignesAn" :key="l.nom" class="ligne-doc"><span>{{ l.nom }}</span><strong>{{ l.texte }}</strong></div>
      <h3 style="margin-top:22px;"><Icone e="📅" /> Par mois</h3>
      <div class="onglets">
        <button v-for="m in moisAnnee" :key="m" class="onglet" :class="{ actif: m === moisHistoriqueChoisi }" @click="moisHistoriqueChoisi = m">{{ nomMois(m) }}</button>
      </div>
      <div style="margin-bottom:14px;">
        <div v-for="l in lignesMois" :key="l.nom" class="ligne-doc"><span>{{ l.nom }}</span><strong>{{ l.texte }}</strong></div>
      </div>
      <h3><Icone e="🗓" /> Jour par jour <small style="font-weight:400;opacity:.6;">(jours saisis seulement)</small></h3>
      <div v-for="j in joursMois" :key="j.date" class="jour-histo"><b>{{ j.titre }}</b>{{ j.detail }}</div>
    </template>
  </div>

  <Teleport to="body">
    <div id="ok-prod" :style="{ display: message.visible ? 'block' : 'none', color: message.bon ? 'var(--vert-texte, #2E7D32)' : 'var(--rouge-texte, #B00020)' }"><Icone v-if="message.bon" e="✅" /> {{ message.texte }}</div>
    <div class="barre-bas">
      <button class="enreg" @click="enregistrerProduction">Enregistrer</button>
      <button class="sec" @click="basculerDocument">Voir le document</button>
      <button class="sec plus" aria-label="Plus d'actions" @click="plusOuvert = true">⋯</button>
    </div>
    <div id="feuille-plus" :style="{ display: plusOuvert ? 'flex' : 'none' }" @click.self="plusOuvert = false">
      <div class="feuille">
        <h2 style="margin:0 0 4px;font-family:'Fraunces',serif;font-size:20px;">Plus d'actions</h2>
        <button v-for="f in FICHES_SPECIALES" :key="f.titre" class="secondaire" @click="plusOuvert = false; ouvrirFicheSpeciale(f)"><Icone e="⭐" /> Fiche spéciale : {{ f.titre.toLowerCase() }}</button>
        <button class="secondaire" @click="plusOuvert = false; basculerTotalMois()"><Icone e="📊" /> Voir le total du mois</button>
        <button class="secondaire" @click="plusOuvert = false; telechargerProductionMois()"><Icone e="⬇" /> Télécharger le mois</button>
        <button class="secondaire" @click="plusOuvert = false; basculerHistoriqueAnnee()"><Icone e="📅" /> Voir l'historique de l'année</button>
        <button class="secondaire" @click="plusOuvert = false; telechargerHistoriqueAnnuel()"><Icone e="⬇" /> Télécharger l'historique (1 an)</button>
        <button class="secondaire" style="border-color:transparent;" @click="plusOuvert = false">Fermer</button>
      </div>
    </div>
  </Teleport>
</template>

<style>
/* Cette page n'avait pas de style commun pour les cases : on enlève celui de base.css (les règles ci-dessous le remplacent) */
main input { padding: revert; border-radius: revert; border: revert; font-size: revert; font-family: revert; width: revert; }
main { padding-bottom: 130px; }
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
.ligne-produit { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.ligne-produit span { flex: 1; }
.bloc-produit { border-top: 1px solid var(--bordure, #F0E9E0); padding: 6px 0 4px; }
.bloc-produit:first-child { border-top: none; }
.bloc-produit .ligne-produit { margin-bottom: 0; min-height: 52px; }
.bloc-produit .nom { display: flex; align-items: center; gap: 12px; flex: 1; font-size: 17px; font-weight: 600; }
.bloc-produit .nom small { font-size: 13px; font-weight: 400; color: var(--texte-2, #6B5B52); }
.ligne-produit .point, .point { flex: none !important; width: 10px; height: 10px; border-radius: 50%; background: var(--bordure, #CFC4B8); flex-shrink: 0; }
.point.ok { background: #2E7D32; }
.nb-pieces { font-size: 14px; font-weight: 600; color: var(--accent-dark); padding: 0 0 2px 22px; min-height: 0; }
.nb-pieces:empty { display: none; }
.btn-alertes { border: none; background: none; color: var(--texte-2, #7A6A60); font-size: 13px; padding: 4px 0 6px 22px; min-height: 44px; cursor: pointer; }
.btn-alertes.actif { color: var(--rouge-texte, #B00020); font-weight: 700; background: var(--rouge-clair, #FDE8EA); border-radius: 99px; padding: 6px 12px; margin: 0 0 6px 22px; min-height: 44px; }
.zone-alertes { background: var(--fond, #FBF6F0); border-radius: 12px; padding: 10px 12px; margin: 2px 0 8px; }
.zone-alertes label { display: flex; align-items: center; gap: 10px; font-size: 15px; margin: 6px 0; }
.zone-alertes input[type=checkbox] { width: 22px; height: 22px; flex-shrink: 0; }
.zone-alertes input[type=time] { width: auto; padding: 8px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; }
.ligne-produit input { width: 110px; height: 44px; text-align: center; padding: 0 8px; border-radius: 12px; border: 1px solid var(--bordure, #E2D8CD); background: var(--fond, #F7F2EC); font-size: 18px; font-weight: 700; color: var(--ink); }
.ligne-produit input:focus { background: var(--surface, #fff); border-color: var(--accent); outline: none; }
#jour-cuit-reel { margin-bottom: 8px; }
/* Vue d'ensemble */
.jour-nav { display: flex; align-items: center; justify-content: space-between; margin: 4px 0 16px; gap: 10px; }
.jour-choix { display: flex; align-items: center; gap: 4px; background: var(--surface, #fff); border-radius: 14px; padding: 5px; box-shadow: 0 1px 2px rgba(42,29,24,.08); }
.jour-choix button { width: 44px; height: 44px; border: none; background: none; border-radius: 10px; font-size: 22px; color: var(--ink); padding: 0; }
.jour-choix .jour-label { position: relative; min-width: 116px; text-align: center; font-weight: 600; font-size: 16px; }
.jour-choix .jour-label input { position: absolute; inset: 0; opacity: 0; width: 100%; height: 100%; cursor: pointer; }
.kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-bottom: 14px; }
.kpi { border-radius: 20px; padding: 16px 18px; background: var(--surface, #fff); box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.kpi .t { font-size: 13px; font-weight: 600; color: var(--texte-2, #6B5B52); }
.kpi .v { font-family: 'Fraunces', serif; font-size: 42px; font-weight: 600; line-height: 1.05; margin-top: 4px; }
.kpi .v small { font-size: 20px; color: var(--texte-2, #6B5B52); font-weight: 600; }
.kpi .s { font-size: 13px; margin-top: 2px; color: var(--texte-2, #6B5B52); }
.kpi.sombre { background: var(--sombre, #2A1D18); color: #F7F2EC; }
.kpi.sombre .t, .kpi.sombre .s { color: #F7F2EC; opacity: .85; }
.kpi.alerte { background: var(--rouge-clair, #FDE8EA); }
.kpi.alerte .t, .kpi.alerte .v, .kpi.alerte .s { color: var(--rouge-texte, #8A1020); }
.kpi .barre { height: 8px; border-radius: 99px; background: var(--surface-2, #EBE3D9); margin-top: 10px; }
.kpi .barre i { display: block; height: 8px; border-radius: 99px; background: var(--accent); }
.signalements { background: var(--surface, #fff); border-radius: 16px; padding: 12px 18px; margin-bottom: 14px; box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.signalements div { display: flex; align-items: center; gap: 12px; font-size: 16px; padding: 4px 0; }
.repli { background: var(--surface, #fff); border-radius: 18px; margin-bottom: 12px; box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.repli > summary { list-style: none; min-height: 60px; padding: 0 22px; display: flex; align-items: center; justify-content: space-between; font-size: 17px; font-weight: 600; cursor: pointer; }
.repli > summary::-webkit-details-marker { display: none; }
.repli > summary::after { content: '⌄'; font-size: 22px; color: var(--texte-2, #6B5B52); transition: transform .2s; }
.repli[open] > summary::after { transform: rotate(180deg); }
.repli > summary small { font-weight: 500; color: var(--texte-2, #6B5B52); font-size: 13px; }
.repli > .corps { padding: 0 22px 20px; }
/* Barre du bas, message et feuille « Plus d'actions » */
.barre-bas { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; padding: 14px 20px calc(18px + env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--fond, #FAF7F2) 70%, rgba(250,247,242,0)); display: flex; gap: 10px; max-width: 700px; margin: 0 auto; }
.barre-bas button { height: 56px; border-radius: 18px; font-size: 16px; font-weight: 600; margin: 0; }
.barre-bas .enreg { flex: 1; border: none; background: var(--accent); color: #fff !important; font-weight: 700; font-size: 18px; box-shadow: 0 8px 20px rgba(216,27,123,.28); }
.barre-bas .sec { padding: 0 18px; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); color: var(--ink) !important; }
.barre-bas .plus { width: 56px; padding: 0; font-size: 26px; line-height: 1; color: var(--ink) !important; }
#ok-prod { position: fixed; left: 20px; right: 20px; bottom: 92px; z-index: 31; max-width: 660px; margin: 0 auto; text-align: center; font-weight: 600; border-radius: 14px; padding: 12px; background: var(--surface, #fff); box-shadow: 0 6px 20px rgba(0,0,0,.15); }
#feuille-plus { position: fixed; inset: 0; z-index: 40; background: rgba(36,26,20,.4); align-items: flex-end; justify-content: center; }
#feuille-plus .feuille { background: var(--surface, #fff); width: 100%; max-width: 700px; border-radius: 24px 24px 0 0; padding: 18px 20px calc(24px + env(safe-area-inset-bottom)); }
#feuille-plus button.secondaire { margin-top: 10px; min-height: 52px; }
button.primary { margin-top: 10px; width: 100%; border: none; background: var(--accent); color: var(--texte, #241A14); padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.secondaire { margin-top: 10px; width: 100%; border: 1px solid var(--bordure, #ddd); background: var(--surface, #fff); color: var(--ink); padding: 14px; border-radius: 12px; font-size: 15px; font-weight: 600; }
button.primary:active, button.secondaire:active { transform: scale(0.98); }
/* Historique */
.onglets { display: flex; gap: 8px; overflow-x: auto; padding: 4px 0 10px; }
.onglet { flex: 0 0 auto; border: 1px solid var(--bordure, #ddd); background: var(--surface, #fff); color: var(--ink); padding: 10px 14px; border-radius: 20px; font-size: 14px; font-weight: 600; cursor: pointer; }
.onglet.actif { background: var(--sombre, var(--sombre, var(--ink))); color: #fff; border-color: var(--ink); }
.jour-histo { padding: 8px 0; border-bottom: 1px solid var(--bordure, #f0ebe3); font-size: 14px; }
.jour-histo:last-child { border-bottom: none; }
.jour-histo b { display: block; margin-bottom: 2px; }
.document { border: 1px solid var(--bordure, #eee); border-radius: 12px; padding: 18px; margin-top: 16px; }
.document h3 { font-family: 'Fraunces', serif; margin: 0 0 4px; }
.document .ligne-doc { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--bordure, #f0ebe3); font-size: 14px; }
.document .ligne-doc:last-child { border-bottom: none; }
.fiche-spe { border: 2px solid var(--accent, #D81B78); }
.note-spe { background: var(--jaune-clair, #FFF6DC); border-radius: 12px; padding: 10px 14px; margin: 0 0 12px; font-size: 15px; font-weight: 600; }
.fiche-spe .ligne-doc { align-items: center; gap: 10px; }
.fiche-spe .ligne-doc strong { text-align: right; }
.detail-spe { display: block; font-size: 12px; opacity: .7; margin-top: 2px; }
#contenu-cuit-reel .ligne-doc { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--bordure, #f0ebe3); font-size: 16px; }
</style>
