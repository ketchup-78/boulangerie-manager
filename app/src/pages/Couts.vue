<!-- Prix de revient : prix des matières premières, lecture de factures / fiches recettes, fiches de coût (réservé au chef) -->
<script setup>
import { demanderConfirmation, avertir } from '@/lib/notif.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, reactive, computed, onMounted, nextTick } from 'vue';
import { db, nombre, sansAccent } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object, atelier: String });
const estChef = props.profil?.role === 'chef';

// Comme parseFloat : texte invalide → NaN (et « 4,5 » → 4.5)
const num = (t) => { const v = nombre(t); return v === null ? NaN : v; };

// ---------- Matières premières ----------
const matieresPremieres = ref([]);
const filtreMatieres = ref('');

async function chargerMatieres() {
  const { data } = await db().from('prix_matieres').select('*').order('nom');
  matieresPremieres.value = data || [];
  // une ligne de fiche sans matière choisie prend la première de la liste (comme une liste déroulante neuve)
  lignes.value.forEach(l => { if (!l.matiereId && matieresPremieres.value.length) l.matiereId = matieresPremieres.value[0].id; });
}

const titreListeMatieres = computed(() => {
  const n = matieresPremieres.value.length;
  return 'Voir la liste (' + n + ' matière' + (n > 1 ? 's' : '') + ')';
});
const matieresFiltrees = computed(() => {
  const q = sansAccent(filtreMatieres.value.trim());
  return matieresPremieres.value.filter(m => !q || sansAccent(m.nom).includes(q));
});
// Prix affiché au kilo / au litre / à la pièce
const prixLisible = (m) => m.unite === 'g' ? (m.prix_unitaire * 1000).toFixed(2) + ' € / kg'
  : m.unite === 'ml' ? (m.prix_unitaire * 1000).toFixed(2) + ' € / L'
  : m.prix_unitaire.toFixed(2) + ' € / ' + m.unite;

// Achat au kg / L / pièce → prix par g / ml / pièce dans les recettes
const CONVERSIONS_ACHAT = {
  kg: { uniteRecette: 'g', facteur: 1000, libelleQuantite: 'Pour combien de kg' },
  L: { uniteRecette: 'ml', facteur: 1000, libelleQuantite: 'Pour combien de litres' },
  pièce: { uniteRecette: 'pièce', facteur: 1, libelleQuantite: 'Pour combien de pièces' }
};

const nouvelleMatiere = reactive({ nom: '', uniteAchat: 'kg', prixTotal: '', quantite: '' });

const prixUnitaireMatiere = computed(() => {
  const conversion = CONVERSIONS_ACHAT[nouvelleMatiere.uniteAchat];
  const prixTotal = num(nouvelleMatiere.prixTotal);
  const quantiteAchat = num(nouvelleMatiere.quantite);
  if (!isNaN(prixTotal) && quantiteAchat > 0) {
    return { prixUnitaire: prixTotal / (quantiteAchat * conversion.facteur), uniteRecette: conversion.uniteRecette };
  }
  return null;
});

const ajouterMatiere = unSeulAppui(async function() {
  const nom = nouvelleMatiere.nom.trim();
  const resultat = prixUnitaireMatiere.value;
  if (!nom || !resultat) { avertir('Merci de renseigner le nom, le prix payé et la quantité correspondante.'); return; }

  const existante = matieresPremieres.value.find(m => normaliserNom(m.nom) === normaliserNom(nom));
  const { error } = existante
    ? await db().from('prix_matieres').update({ unite: resultat.uniteRecette, prix_unitaire: resultat.prixUnitaire }).eq('id', existante.id)
    : await db().from('prix_matieres').insert([{ nom, unite: resultat.uniteRecette, prix_unitaire: resultat.prixUnitaire }]);
  if (error) { avertir('Erreur : ' + error.message); return; }

  nouvelleMatiere.nom = '';
  nouvelleMatiere.prixTotal = '';
  nouvelleMatiere.quantite = '';
  chargerMatieres();
});

async function supprimerMatiere(id) {
  if (!(await demanderConfirmation('Supprimer cette matière première ? Les fiches déjà enregistrées ne seront pas affectées.'))) return;
  const { error } = await db().from('prix_matieres').delete().eq('id', id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerMatieres();
}

// ---------- Outils communs pour lire un document ----------
function normaliserNom(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
// Retrouve une matière par son nom (exact, sinon un nom qui contient l'autre)
function trouverMatiere(nom) {
  const n = normaliserNom(nom);
  if (!n) return null;
  let m = matieresPremieres.value.find(x => normaliserNom(x.nom) === n);
  if (m) return m;
  if (n.length >= 4) m = matieresPremieres.value.find(x => { const k = normaliserNom(x.nom); return k.length >= 4 && (k.includes(n) || n.includes(k)); });
  return m || null;
}
function lireFichier64(f) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = () => rej(new Error('Fichier illisible')); r.readAsDataURL(f); });
}
// PDF tel quel ; photo réduite à 1800 px en JPEG
async function preparerFichier(f) {
  if (f.type === 'application/pdf') {
    if (f.size > 8e6) throw new Error('PDF trop lourd (8 Mo maximum)');
    return { data: await lireFichier64(f), mime: 'application/pdf' };
  }
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Photo illisible')); i.src = url; });
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return { data: c.toDataURL('image/jpeg', 0.8).split(',')[1], mime: 'image/jpeg' };
  } finally { URL.revokeObjectURL(url); }
}

// Zone de message sous un bouton (couleur, petite icône, texte, encadré « pas de prix pour… »)
const nouvelEtat = () => reactive({ couleur: '', icone: '', texte: '', sansPrix: null, finAvert: '' });
const etatFacture = nouvelEtat();
const etatRecette = nouvelEtat();
const etatRecetteSite = nouvelEtat();
function ecrireEtat(etat, icone, texte) { Object.assign(etat, { icone, texte, sansPrix: null, finAvert: '' }); }

// Envoie les fichiers à la fonction « lire-document » (facture ou recette)
async function lireDocument(input, mode, etat) {
  const fichiers = Array.from(input.files || []);
  input.value = '';
  if (!fichiers.length) return null;
  if (fichiers.length > 8) { ecrireEtat(etat, '', '8 fichiers au maximum à la fois.'); return null; }
  etat.couleur = '';
  ecrireEtat(etat, '⏳', 'Lecture en cours… (jusqu\'à 1 minute)');
  try {
    const preparés = [];
    for (const f of fichiers) preparés.push(await preparerFichier(f));
    const appel = db().functions.invoke('lire-document', { body: { fichiers: preparés, mode } });
    const delai = new Promise((_, rej) => setTimeout(() => rej(new Error('La lecture a pris trop de temps, réessaie')), 120000));
    const { data, error } = await Promise.race([appel, delai]);
    if (error) {
      let detail = error.message || 'erreur';
      try { const j = await error.context.json(); if (j && j.erreur) detail = j.erreur; } catch (e) {}
      throw new Error(detail);
    }
    if (!data || data.erreur) throw new Error((data && data.erreur) || 'réponse vide');
    ecrireEtat(etat, '', '');
    return data;
  } catch (e) {
    etat.couleur = '#B00020';
    ecrireEtat(etat, '⚠', 'Lecture impossible : ' + e.message);
    return null;
  }
}

// ---------- Facture fournisseur ----------
const revueFacture = ref(null);   // { entete, ttc } une fois la facture lue
const lignesFacture = ref([]);    // lignes à vérifier (texte tapé)
const resultatFacture = reactive({ couleur: '', icone: '', texte: '' });

function versUniteAchat(contenu, unite) {
  if (unite === 'kg') return { qte: contenu, unite: 'kg' };
  if (unite === 'g') return { qte: contenu / 1000, unite: 'kg' };
  if (unite === 'L') return { qte: contenu, unite: 'L' };
  if (unite === 'mL') return { qte: contenu / 1000, unite: 'L' };
  if (unite === 'pièce') return { qte: contenu, unite: 'pièce' };
  return { qte: null, unite: 'kg' };
}
async function lireFacture(e) {
  const data = await lireDocument(e.target, 'facture', etatFacture);
  if (!data) return;
  const lues = (data.lignes || []).map(l => {
    const total = l.contenu_unitaire && l.nb_unites ? versUniteAchat(l.contenu_unitaire * l.nb_unites, l.unite_contenu) : { qte: null, unite: 'kg' };
    return { nom: l.designation, total: l.total_ht, qte: total.qte != null ? Math.round(total.qte * 1000) / 1000 : null, unite: total.unite, matiere: l.est_matiere };
  });
  if (!lues.length) { ecrireEtat(etatFacture, '', 'Aucune ligne trouvée sur cette facture.'); return; }
  ecrireEtat(etatFacture, '', '');
  afficherRevueFacture(data, lues);
}
function afficherRevueFacture(meta, lues) {
  const entete = [meta.fournisseur, meta.date ? new Date(meta.date + 'T12:00:00').toLocaleDateString('fr-FR') : ''].filter(Boolean).join(' · ');
  revueFacture.value = { entete: entete || 'Facture lue', ttc: !!meta.prix_en_ttc };
  lignesFacture.value = lues.map(l => ({
    ok: !!(l.matiere && l.total > 0 && l.qte > 0),
    nom: l.nom == null ? '' : String(l.nom),
    total: l.total != null ? String(l.total) : '',
    qte: l.qte != null ? String(l.qte) : '',
    unite: ['kg', 'L', 'pièce'].includes(l.unite) ? l.unite : 'kg',
    info: { alerte: false, texte: '', uniteAncienne: '' }
  }));
  Object.assign(resultatFacture, { couleur: '', icone: '', texte: '' });
  lignesFacture.value.forEach((_, i) => majLigneFacture(i));
}
function valeursLigneFacture(i) {
  const l = lignesFacture.value[i];
  return { ok: l.ok, nom: l.nom.trim(), total: num(l.total), qte: num(l.qte), unite: l.unite };
}
// Phrase sous la ligne : prix au kilo et matière mise à jour (recalculée à chaque saisie)
function majLigneFacture(i) {
  const v = valeursLigneFacture(i);
  const info = lignesFacture.value[i].info;
  Object.assign(info, { alerte: false, texte: '', uniteAncienne: '' });
  if (!(v.total >= 0) || !(v.qte > 0)) { info.alerte = true; info.texte = 'À compléter : prix payé et quantité.'; return; }
  const conv = CONVERSIONS_ACHAT[v.unite];
  const prix = v.total / (v.qte * conv.facteur);
  const ex = trouverMatiere(v.nom);
  const lisible = (x) => conv.uniteRecette === 'pièce' ? x.toFixed(2) + ' € / pièce' : (x * 1000).toFixed(2) + ' € / ' + (v.unite === 'L' ? 'L' : 'kg');
  let txt = `Soit ${lisible(prix)}. `;
  if (ex) {
    const avant = ex.prix_unitaire;
    const diff = avant > 0 ? Math.round((prix - avant) / avant * 100) : null;
    txt += `Met à jour « ${ex.nom} » (avant ${lisible(avant)}${diff != null ? ', ' + (diff > 0 ? '+' : '') + diff + ' %' : ''}).`;
    if (ex.unite !== conv.uniteRecette) { info.alerte = true; info.uniteAncienne = ex.unite; }
  } else { txt += 'Nouvelle matière.'; }
  info.texte = txt;
}
const enregistrerPrixFacture = unSeulAppui(async function() {
  let maj = 0, ajout = 0, ignore = 0;
  for (let i = 0; i < lignesFacture.value.length; i++) {
    const v = valeursLigneFacture(i);
    if (!v.ok) continue;
    if (!v.nom || !(v.total >= 0) || !(v.qte > 0)) { ignore++; continue; }
    const conv = CONVERSIONS_ACHAT[v.unite];
    const prix = v.total / (v.qte * conv.facteur);
    const ex = trouverMatiere(v.nom);
    const { error } = ex
      ? await db().from('prix_matieres').update({ prix_unitaire: prix, unite: conv.uniteRecette }).eq('id', ex.id)
      : await db().from('prix_matieres').insert([{ nom: v.nom, unite: conv.uniteRecette, prix_unitaire: prix }]);
    if (error) { Object.assign(resultatFacture, { couleur: '#B00020', icone: '⚠', texte: 'Erreur : ' + error.message }); return; }
    ex ? maj++ : ajout++;
    await chargerMatieres(); // pour que deux lignes du même produit ne fassent pas de doublon
  }
  Object.assign(resultatFacture, {
    couleur: '#2E7D32', icone: '✅',
    texte: `${maj} prix mis à jour, ${ajout} ajouté(s)` + (ignore ? ` — ${ignore} ligne(s) incomplète(s) non enregistrée(s)` : '')
  });
});

// ---------- Fiche recette (photo ou PDF) ----------
async function lireRecette(e) {
  const data = await lireDocument(e.target, 'recette', etatRecette);
  if (!data) return;
  if (!data.ingredients || !data.ingredients.length) { ecrireEtat(etatRecette, '', 'Aucun ingrédient trouvé sur cette fiche.'); return; }
  fiche.nom = data.nom_produit || '';
  fiche.modeVente = 'piece';
  changerModeVente();
  fiche.nombreUnites = String(data.nombre_unites > 0 ? data.nombre_unites : 1);
  fiche.poidsUnite = data.poids_unite_g > 0 ? String(data.poids_unite_g) : '';
  lignes.value = [];
  const sansPrix = [];
  data.ingredients.forEach(ing => {
    const m = trouverMatiere(ing.nom);
    let qte = null;
    if (m) {
      const f = { g: ['g', 1], kg: ['g', 1000], mL: ['ml', 1], L: ['ml', 1000], 'pièce': ['pièce', 1] }[ing.unite];
      if (f && f[0] === m.unite) qte = Math.round(ing.quantite * f[1] * 100) / 100;
    }
    if (qte != null) ajouterLigneIngredient(m.id, qte);
    else sansPrix.push(ing.nom + (m ? ' (unité différente)' : ''));
  });
  etatRecette.couleur = '';
  Object.assign(etatRecette, {
    icone: '✅', texte: 'Fiche remplie plus bas : vérifie-la, puis « Enregistrer la fiche ».',
    sansPrix: sansPrix.length ? sansPrix.join(', ') : null,
    finAvert: 'Le coût est donc incomplet. Envoie d\'abord la facture de ces produits, puis relis la fiche.'
  });
  recalculerFiche();
  defilerVersFiche();
}

// ---------- Recettes du site (onglet Recettes) ----------
const recettesSite = ref([]);
const etatChargementRecettes = ref('chargement'); // chargement | erreur | pret
const choixRecetteSite = ref('');
const recettesDe = (at) => recettesSite.value.filter(r => r.atelier === at);

async function chargerRecettesSite() {
  const { data, error } = await db().from('recettes').select('id, nom, atelier, calcul').not('calcul', 'is', null).order('nom');
  if (error) { etatChargementRecettes.value = 'erreur'; choixRecetteSite.value = ''; return; }
  recettesSite.value = data || [];
  etatChargementRecettes.value = 'pret';
  choixRecetteSite.value = '';
}

function remplirDepuisRecetteSite() {
  const r = recettesSite.value.find(x => x.id === choixRecetteSite.value);
  if (!r) { etatRecetteSite.couleur = '#B00020'; ecrireEtat(etatRecetteSite, '', 'Choisis d\'abord une recette.'); return; }
  const c = r.calcul || {};
  fiche.nom = r.nom;
  fiche.atelier = r.atelier === 'boulangerie' ? 'boulangerie' : 'patisserie';
  fiche.modeVente = 'piece';
  changerModeVente();
  fiche.nombreUnites = String(c.nombre_unites > 0 ? c.nombre_unites : 1);
  fiche.poidsUnite = c.poids_unite_g > 0 ? String(c.poids_unite_g) : '';
  lignes.value = [];
  const sansPrix = [];
  (c.lignes || []).forEach(l => {
    const m = trouverMatiere(l.nom);
    let qte = null;
    // les recettes sont en g (eau et lait compris : 1 mL = 1 g) ou en pièces
    if (m && ((l.unite === 'g' && (m.unite === 'g' || m.unite === 'ml')) || (l.unite === 'pièce' && m.unite === 'pièce'))) qte = Math.round(Number(l.quantite) * 100) / 100;
    if (qte != null) ajouterLigneIngredient(m.id, qte);
    else sansPrix.push(l.nom + (m ? ' (unité différente)' : ''));
  });
  etatRecetteSite.couleur = '';
  Object.assign(etatRecetteSite, {
    icone: '✅',
    texte: `Fiche remplie plus bas pour la recette de base${c.nombre_unites ? ' (' + c.nombre_unites + ' pièces)' : ''} : vérifie-la, puis « Enregistrer la fiche ».`,
    sansPrix: sansPrix.length ? sansPrix.join(', ') : null,
    finAvert: 'Le coût est donc incomplet : ajoute leur prix dans « Prix des matières premières ».'
  });
  recalculerFiche();
  defilerVersFiche();
}

const champNomFiche = ref(null);
const choixFacture = ref(null);   // sélecteurs de fichiers cachés
const choixRecette = ref(null);
function defilerVersFiche() {
  nextTick(() => champNomFiche.value?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
}

// ---------- FICHE DE COÛT ----------
const fiche = reactive({ nom: '', atelier: 'patisserie', modeVente: 'piece', nombreUnites: '1', poidsUnite: '', poidsTotal: '', marge: '70' });
const lignes = ref([]);        // ingrédients : { id, matiereId, quantite (texte) }
const resultat = ref(null);    // dernier calcul affiché (vide tant qu'on n'a rien calculé, comme avant)
let compteurLignes = 0;

function ajouterLigneIngredient(matiereId, quantite) {
  compteurLignes++;
  lignes.value.push({
    id: compteurLignes,
    matiereId: matiereId || (matieresPremieres.value[0]?.id ?? ''),
    quantite: quantite ? String(quantite) : ''
  });
  recalculerFiche();
}
function retirerLigne(id) {
  lignes.value = lignes.value.filter(l => l.id !== id);
  recalculerFiche();
}

function changerModeVente() {
  recalculerFiche();
}

// Coût de la fournée, coût par pièce (ou par kg) et prix de vente conseillé selon la marge
function recalculerFiche() {
  let coutTotal = 0;
  const detail = [];
  lignes.value.forEach(l => {
    const quantite = num(l.quantite) || 0;
    const matiere = matieresPremieres.value.find(m => m.id === l.matiereId);
    if (matiere && quantite > 0) {
      const cout = matiere.prix_unitaire * quantite;
      coutTotal += cout;
      detail.push({ nom: matiere.nom, quantite, unite: matiere.unite, cout });
    }
  });

  const marge = num(fiche.marge) || 0;
  const modeVente = fiche.modeVente;
  let diviseur, poidsUnite;
  if (modeVente === 'poids') {
    diviseur = num(fiche.poidsTotal) || 1;
    poidsUnite = null;
  } else {
    diviseur = num(fiche.nombreUnites) || 1;
    poidsUnite = num(fiche.poidsUnite) || null;
  }

  const coutParUnite = coutTotal / diviseur;
  const prixVenteUnite = marge < 100 ? coutParUnite / (1 - marge / 100) : coutParUnite;
  const margeEurosUnite = prixVenteUnite - coutParUnite;
  const libelleUnite = modeVente === 'poids' ? 'kg' : 'pain';

  resultat.value = { coutTotal, coutParUnite, prixVenteUnite, margeEurosUnite, libelleUnite, diviseur, poidsUnite, modeVente, detail, marge };
  return resultat.value;
}

const enregistrerFiche = unSeulAppui(async function() {
  const nom_produit = fiche.nom.trim();
  const atelier = fiche.atelier;
  const marge_pourcentage = num(fiche.marge) || 0;
  const mode_vente = fiche.modeVente;
  const poids_unite_g = mode_vente === 'piece' ? (num(fiche.poidsUnite) || null) : null;
  const cree_par = props.profil ? props.profil.nom : null;

  if (!nom_produit) { avertir('Merci de donner un nom au produit.'); return; }

  const res = recalculerFiche();
  if (res.detail.length === 0) { avertir('Ajoute au moins un ingrédient.'); return; }

  const nombre_unites = res.diviseur;
  const { error } = await db().from('fiches_cout').insert([{
    nom_produit, atelier, marge_pourcentage, mode_vente, nombre_unites, poids_unite_g,
    lignes: res.detail.map(({ nom, quantite, unite, cout }) => ({ nom, quantite, unite, cout })),
    cree_par
  }]);
  if (error) { avertir('Erreur : ' + error.message); return; }

  const libelle = mode_vente === 'poids' ? 'kg' : 'pain';
  avertir('Fiche enregistrée — coût par ' + libelle + ' ' + res.coutParUnite.toFixed(2) + ' €, prix conseillé ' + res.prixVenteUnite.toFixed(2) + ' € / ' + libelle + '.');

  fiche.nom = '';
  lignes.value = [];
  fiche.marge = '70';
  fiche.nombreUnites = '1';
  fiche.poidsUnite = '';
  fiche.poidsTotal = '';
  recalculerFiche();
  chargerFiches();
});

// ---------- Fiches enregistrées ----------
const fichesCout = ref([]);
const etatFiches = ref({ chargement: true, erreur: '' });
const versionFiches = ref(0); // change à chaque chargement : les tuiles repartent fermées

async function chargerFiches() {
  const { data, error } = await db().from('fiches_cout').select('*').order('nom_produit');
  if (error) { etatFiches.value = { chargement: false, erreur: error.message }; fichesCout.value = []; return; }
  etatFiches.value = { chargement: false, erreur: '' };
  fichesCout.value = data || [];
  versionFiches.value++;
  ouverte.value = null;
}

// Résumé d'une fiche : coût et prix conseillé par pièce (ou par kg)
function resumeFiche(f) {
  const coutTotal = (f.lignes || []).reduce((s, l) => s + l.cout, 0);
  const diviseur = f.nombre_unites || 1;
  const coutParUnite = coutTotal / diviseur;
  const prixVenteUnite = f.marge_pourcentage < 100 ? coutParUnite / (1 - f.marge_pourcentage / 100) : coutParUnite;
  const libelle = f.mode_vente === 'poids' ? 'kg' : 'pain';
  const descQuantite = f.mode_vente === 'poids' ? diviseur + ' kg obtenus' : diviseur + ' pain(s)';
  return `${descQuantite} · Coût/${libelle} ${coutParUnite.toFixed(2)} € · Marge ${f.marge_pourcentage}% · Vente conseillée ${prixVenteUnite.toFixed(2)} € / ${libelle}`;
}

// ---------- Glisser une fiche vers la gauche pour faire apparaître « Supprimer » ----------
const LARGEUR_SUP = 104;
const ouverte = ref(null); // numéro de la tuile ouverte
const geste = reactive({ i: null, x0: 0, y0: 0, base: 0, dx: 0, actif: false, decide: false, glisse: false, pos: null });

function positionTuile(i) {
  if (geste.i === i && geste.pos !== null) return `translateX(${geste.pos}px)`;
  return ouverte.value === i ? `translateX(${-LARGEUR_SUP}px)` : '';
}
function debutGlisse(e, i) {
  Object.assign(geste, { i, x0: e.clientX, y0: e.clientY, base: ouverte.value === i ? -LARGEUR_SUP : 0, dx: 0, actif: true, decide: false, glisse: false, pos: null });
}
function bougeGlisse(e, i) {
  if (!geste.actif || geste.i !== i) return;
  const mx = e.clientX - geste.x0, my = e.clientY - geste.y0;
  // on décide après 10 px : geste horizontal = glisser la fiche, vertical = faire défiler la page
  if (!geste.decide && Math.abs(mx) + Math.abs(my) > 10) {
    geste.decide = true;
    geste.glisse = Math.abs(mx) > Math.abs(my);
    if (geste.glisse) {
      e.currentTarget.setPointerCapture(e.pointerId);
      if (ouverte.value !== null && ouverte.value !== i) ouverte.value = null;
    }
  }
  if (!geste.glisse) return;
  geste.dx = mx;
  let pos = geste.base + geste.dx;
  if (pos > 0) pos = pos * 0.25;                                              // résiste vers la droite
  if (pos < -LARGEUR_SUP) pos = -LARGEUR_SUP + (pos + LARGEUR_SUP) * 0.25;    // résiste au-delà du bouton
  geste.pos = pos;
}
function finGlisse(i) {
  if (!geste.actif || geste.i !== i) return;
  geste.actif = false;
  if (!geste.glisse) return;
  const ouvrir = geste.base + geste.dx < -LARGEUR_SUP / 2;
  ouverte.value = ouvrir ? i : (ouverte.value === i ? null : ouverte.value);
  geste.pos = null;
}
function toucheTuile(i) {
  if (geste.glisse && geste.i === i) { geste.glisse = false; return; } // fin d'un glissement : pas d'ouverture
  if (ouverte.value === i) { ouverte.value = null; return; }           // touche une fiche ouverte : elle se referme
  if (ouverte.value !== null) { ouverte.value = null; return; }
  chargerFicheExistante(fichesCout.value[i]);
}

async function supprimerFiche(i) {
  const f = fichesCout.value[i];
  if (!f) return;
  const { error } = await db().from('fiches_cout').delete().eq('id', f.id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  ouverte.value = null;
  chargerFiches();
}

// Remet une fiche enregistrée dans le formulaire pour la modifier / la refaire
function chargerFicheExistante(f) {
  fiche.nom = f.nom_produit;
  fiche.atelier = f.atelier || 'patisserie';
  fiche.marge = String(f.marge_pourcentage);
  fiche.modeVente = f.mode_vente || 'piece';
  changerModeVente();
  if (f.mode_vente === 'poids') {
    fiche.poidsTotal = f.nombre_unites ? String(f.nombre_unites) : '';
  } else {
    fiche.nombreUnites = String(f.nombre_unites || 1);
    fiche.poidsUnite = f.poids_unite_g ? String(f.poids_unite_g) : '';
  }
  lignes.value = [];
  (f.lignes || []).forEach(l => {
    const matiere = matieresPremieres.value.find(m => m.nom === l.nom && m.unite === l.unite);
    ajouterLigneIngredient(matiere ? matiere.id : null, l.quantite);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

onMounted(() => {
  if (!estChef) return;
  chargerMatieres();
  chargerFiches();
  chargerRecettesSite();
});
</script>

<template>
  <div v-if="!estChef" class="card"><p class="empty">Cette page est réservée au chef.</p></div>

  <template v-else>
    <div class="card">
      <h2>Lire une facture fournisseur</h2>
      <p style="margin:0 0 10px;font-size:14px;opacity:.7;">Envoie la facture (photos ou PDF). Le site lit les prix, tu vérifies, et les prix se mettent à jour.</p>
      <input ref="choixFacture" type="file" accept="image/*,application/pdf" multiple style="display:none;" @change="lireFacture">
      <button class="primary" @click="choixFacture.click()"><Icone e="📷" /> Envoyer une facture</button>
      <div id="etat-facture" style="font-size:14px;margin-top:10px;" :style="{ color: etatFacture.couleur }"><Icone v-if="etatFacture.icone" :e="etatFacture.icone" />{{ etatFacture.icone ? ' ' : '' }}{{ etatFacture.texte }}</div>
      <div id="revue-facture">
        <template v-if="revueFacture">
          <p style="margin:14px 0 4px;font-weight:600;">{{ revueFacture.entete }} — vérifie chaque ligne</p>
          <div v-if="revueFacture.ttc" class="avert"><Icone e="⚠" /> Cette facture affiche des prix TTC : les prix enregistrés seront TTC.</div>
          <p style="margin:8px 0 0;font-size:13px;opacity:.65;">Décoche ce que tu ne veux pas enregistrer. Les prix sont ceux hors taxes de la facture.</p>
          <div v-for="(l, i) in lignesFacture" :key="i" class="lf" :class="{ off: !l.ok }">
            <label class="lf-tete"><input v-model="l.ok" type="checkbox" @change="majLigneFacture(i)">
              <input v-model="l.nom" type="text" list="liste-noms-matieres" @input="majLigneFacture(i)"></label>
            <div class="lf-ligne">
              <input v-model="l.total" type="text" inputmode="decimal" autocomplete="off" placeholder="Prix payé (€)" @input="majLigneFacture(i)">
              <input v-model="l.qte" type="text" inputmode="decimal" autocomplete="off" placeholder="Quantité" @input="majLigneFacture(i)">
              <select v-model="l.unite" @change="majLigneFacture(i)">
                <option value="kg">kg</option><option value="L">L</option><option value="pièce">pièce(s)</option>
              </select>
            </div>
            <span class="lf-info" :class="{ alerte: l.info.alerte }">{{ l.info.texte }}<template v-if="l.info.uniteAncienne"> <Icone e="⚠" /> Unité différente de l'ancienne ({{ l.info.uniteAncienne }}).</template></span>
          </div>
          <button class="primary" style="margin-top:14px;" @click="enregistrerPrixFacture">Enregistrer les prix cochés</button>
          <div style="font-size:14px;margin-top:10px;font-weight:600;" :style="{ color: resultatFacture.couleur }"><Icone v-if="resultatFacture.icone" :e="resultatFacture.icone" />{{ resultatFacture.icone ? ' ' : '' }}{{ resultatFacture.texte }}</div>
        </template>
      </div>
    </div>

    <datalist id="liste-noms-matieres"><option v-for="m in matieresPremieres" :key="m.id" :value="m.nom"></option></datalist>

    <div class="card">
      <h2>Prix des matières premières</h2>
      <label>Nom</label>
      <input v-model="nouvelleMatiere.nom" placeholder="ex: Farine T65">

      <label>Comment tu l'achètes</label>
      <select v-model="nouvelleMatiere.uniteAchat">
        <option value="kg">Au kilo (kg) → utilisée en grammes dans les recettes</option>
        <option value="L">Au litre (L) → utilisée en millilitres dans les recettes</option>
        <option value="pièce">À la pièce → utilisée en pièces dans les recettes</option>
      </select>

      <label style="margin-top:14px;">Ce que tu as vraiment payé</label>
      <div class="row">
        <div>
          <label style="margin-top:0;">Prix payé (€)</label>
          <input v-model="nouvelleMatiere.prixTotal" type="text" inputmode="decimal" autocomplete="off" placeholder="ex: 18">
        </div>
        <div>
          <label style="margin-top:0;">{{ CONVERSIONS_ACHAT[nouvelleMatiere.uniteAchat].libelleQuantite }}</label>
          <input v-model="nouvelleMatiere.quantite" type="text" inputmode="decimal" autocomplete="off" placeholder="ex: 25">
        </div>
      </div>
      <p style="font-size:14px; opacity:.7; margin:8px 0 0;">{{ prixUnitaireMatiere ? `Soit ${prixUnitaireMatiere.prixUnitaire.toFixed(4)} € / ${prixUnitaireMatiere.uniteRecette}` : '' }}</p>

      <button class="primary" @click="ajouterMatiere">Ajouter / Mettre à jour</button>
      <details class="liste-repliee">
        <summary><span>{{ titreListeMatieres }}</span></summary>
        <input v-model="filtreMatieres" type="search" placeholder="Chercher une matière" style="margin-top:8px;">
        <div style="margin-top:6px;">
          <p v-if="!matieresPremieres.length" class="empty">Aucune matière première pour l'instant.</p>
          <p v-else-if="!matieresFiltrees.length" class="empty">Aucune matière ne correspond.</p>
          <div v-for="m in matieresFiltrees" v-else :key="m.id" style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px solid var(--bordure, #eee);">
            <span>{{ m.nom }}</span>
            <span style="opacity:.7;">{{ prixLisible(m) }}</span>
            <button style="border:none; background:none; font-size:16px; opacity:.4;" @click="supprimerMatiere(m.id)"><Icone e="🗑" /></button>
          </div>
        </div>
      </details>
    </div>

    <div class="card">
      <h2>Depuis une recette du site</h2>
      <p style="margin:0 0 10px;font-size:14px;opacity:.7;">Choisis une recette de l'onglet Recettes (boulangerie ou pâtisserie) : la fiche de coût ci-dessous se remplit toute seule.</p>
      <select v-model="choixRecetteSite">
        <option v-if="etatChargementRecettes === 'chargement'" value="">Chargement…</option>
        <option v-else-if="etatChargementRecettes === 'erreur'" value="">Erreur de chargement</option>
        <option v-else-if="!recettesSite.length" value="">Aucune recette vérifiée pour l'instant</option>
        <template v-else>
          <option value="">Choisir une recette…</option>
          <optgroup v-if="recettesDe('boulangerie').length" label="Boulangerie">
            <option v-for="r in recettesDe('boulangerie')" :key="r.id" :value="r.id">{{ r.nom }}</option>
          </optgroup>
          <optgroup v-if="recettesDe('patisserie').length" label="Pâtisserie">
            <option v-for="r in recettesDe('patisserie')" :key="r.id" :value="r.id">{{ r.nom }}</option>
          </optgroup>
        </template>
      </select>
      <button class="primary" @click="remplirDepuisRecetteSite">Remplir la fiche de coût</button>
      <div style="font-size:14px;margin-top:10px;" :style="{ color: etatRecetteSite.couleur }">
        <Icone v-if="etatRecetteSite.icone" :e="etatRecetteSite.icone" />{{ etatRecetteSite.icone ? ' ' : '' }}{{ etatRecetteSite.texte }}
        <div v-if="etatRecetteSite.sansPrix" class="avert"><Icone e="⚠" /> Pas de prix pour : <b>{{ etatRecetteSite.sansPrix }}</b>.<br>{{ etatRecetteSite.finAvert }}</div>
      </div>
    </div>

    <div class="card">
      <h2>Lire une fiche recette</h2>
      <p style="margin:0 0 10px;font-size:14px;opacity:.7;">Envoie une fiche recette (photo ou PDF) : le site remplit la fiche de coût ci-dessous avec les prix déjà enregistrés.</p>
      <input ref="choixRecette" type="file" accept="image/*,application/pdf" multiple style="display:none;" @change="lireRecette">
      <button class="primary" @click="choixRecette.click()"><Icone e="📷" /> Envoyer une fiche recette</button>
      <div style="font-size:14px;margin-top:10px;" :style="{ color: etatRecette.couleur }">
        <Icone v-if="etatRecette.icone" :e="etatRecette.icone" />{{ etatRecette.icone ? ' ' : '' }}{{ etatRecette.texte }}
        <div v-if="etatRecette.sansPrix" class="avert"><Icone e="⚠" /> Pas de prix pour : <b>{{ etatRecette.sansPrix }}</b>.<br>{{ etatRecette.finAvert }}</div>
      </div>
    </div>

    <div class="card">
      <h2>Nouvelle fiche de coût</h2>
      <label>Nom du produit</label>
      <input ref="champNomFiche" v-model="fiche.nom" placeholder="ex: Tarte aux fraises">

      <label>Atelier</label>
      <select v-model="fiche.atelier">
        <option value="patisserie">Pâtisserie</option>
        <option value="boulangerie">Boulangerie</option>
      </select>

      <label style="margin-top:14px;">Ingrédients utilisés</label>
      <div>
        <div v-for="l in lignes" :key="l.id" class="ligne-ingredient">
          <select v-model="l.matiereId" @change="recalculerFiche">
            <option v-for="m in matieresPremieres" :key="m.id" :value="m.id">{{ m.nom }} ({{ m.unite }})</option>
          </select>
          <input v-model="l.quantite" type="text" inputmode="decimal" autocomplete="off" placeholder="Qté" @input="recalculerFiche">
          <button @click="retirerLigne(l.id)"><Icone e="🗑" /></button>
        </div>
      </div>
      <button class="secondaire" @click="ajouterLigneIngredient()">+ Ajouter un ingrédient</button>

      <label style="margin-top:14px;">Ce produit est vendu...</label>
      <select v-model="fiche.modeVente" @change="changerModeVente">
        <option value="piece">À la pièce (ex: 1 pain, 1 tarte)</option>
        <option value="poids">Au poids (ex: pain vendu au kilo)</option>
      </select>

      <div v-show="fiche.modeVente === 'piece'">
        <label style="margin-top:14px;">Cette recette fait combien de pains (ou pièces) ?</label>
        <div class="row">
          <div>
            <input v-model="fiche.nombreUnites" type="text" inputmode="decimal" autocomplete="off" @input="recalculerFiche">
          </div>
          <div>
            <!-- comme avant : ce champ ne relance pas le calcul tout seul -->
            <input v-model="fiche.poidsUnite" type="text" inputmode="decimal" autocomplete="off" placeholder="Poids d'1 pièce (g), optionnel">
          </div>
        </div>
      </div>

      <div v-show="fiche.modeVente === 'poids'">
        <label style="margin-top:14px;">Poids total obtenu après cuisson (kg)</label>
        <input v-model="fiche.poidsTotal" type="text" inputmode="decimal" autocomplete="off" placeholder="ex: 3.2" @input="recalculerFiche">
      </div>

      <label style="margin-top:14px;">Marge souhaitée (%)</label>
      <input v-model="fiche.marge" type="text" inputmode="decimal" autocomplete="off" @input="recalculerFiche">

      <div class="resultat">
        <template v-if="resultat">
          <div v-for="(d, k) in resultat.detail" :key="k" class="ligne"><span>{{ d.nom }} ({{ d.quantite }} {{ d.unite }})</span><span>{{ d.cout.toFixed(2) }} €</span></div>
          <div class="ligne total"><span>Coût total de la fournée</span><span>{{ resultat.coutTotal.toFixed(2) }} €</span></div>
          <div v-if="resultat.modeVente === 'poids'" class="ligne"><span>Poids total obtenu</span><span>{{ resultat.diviseur }} kg</span></div>
          <div v-else class="ligne"><span>Fait {{ resultat.diviseur }} pain(s){{ resultat.poidsUnite ? ' de ' + resultat.poidsUnite + ' g' : '' }}</span><span></span></div>
          <div class="ligne total" style="border-top:2px solid var(--bordure, #e0dace); margin-top:10px; padding-top:12px;"><span>Coût par {{ resultat.libelleUnite }}</span><span>{{ resultat.coutParUnite.toFixed(2) }} €</span></div>
          <div class="ligne"><span>Marge par {{ resultat.libelleUnite }} ({{ resultat.marge }}%)</span><span>{{ resultat.margeEurosUnite.toFixed(2) }} €</span></div>
          <div class="prix-vente">Prix de vente conseillé : {{ resultat.prixVenteUnite.toFixed(2) }} € / {{ resultat.libelleUnite }}</div>
        </template>
      </div>

      <button class="primary" @click="enregistrerFiche">Enregistrer la fiche</button>
    </div>

    <div class="card">
      <h2>Fiches enregistrées</h2>
      <div>
        <p v-if="etatFiches.chargement" class="empty">Chargement...</p>
        <p v-else-if="etatFiches.erreur" class="empty">Erreur : {{ etatFiches.erreur }}</p>
        <p v-else-if="!fichesCout.length" class="empty">Aucune fiche enregistrée pour l'instant.</p>
        <template v-else>
          <p class="aide-glisse">Glisse une fiche vers la gauche pour la supprimer.</p>
          <div v-for="(f, i) in fichesCout" :key="versionFiches + '-' + f.id" class="glisse">
            <button class="sup-fiche" tabindex="-1" @click="supprimerFiche(i)">Supprimer</button>
            <button class="fiche-tuile" :class="{ tire: geste.i === i && geste.actif && geste.glisse }" :style="{ transform: positionTuile(i) }"
              @pointerdown="debutGlisse($event, i)" @pointermove="bougeGlisse($event, i)" @pointerup="finGlisse(i)" @pointercancel="finGlisse(i)" @click="toucheTuile(i)">
              <strong>{{ f.nom_produit }}</strong>
              <small>{{ resumeFiche(f) }}</small>
            </button>
          </div>
        </template>
      </div>
    </div>
  </template>
</template>

<style>
.liste-repliee { margin-top: 16px; border-top: 1px solid var(--bordure, #F0E9E0); }
.liste-repliee > summary { list-style: none; min-height: 52px; display: flex; align-items: center; justify-content: space-between; font-size: 16px; font-weight: 600; cursor: pointer; }
.liste-repliee > summary::-webkit-details-marker { display: none; }
.liste-repliee > summary::after { content: '⌄'; font-size: 22px; color: var(--texte-2, #6B5B52); transition: transform .2s; }
.liste-repliee[open] > summary::after { transform: rotate(180deg); }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
.row { display: flex; gap: 10px; }
.row > div { flex: 1; }
button.primary { margin-top: 16px; width: 100%; border: none; background: var(--accent); color: var(--texte, #241A14); padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.primary:active { transform: scale(0.98); }
button.secondaire { width: 100%; border: 1px solid var(--bordure, #ddd); background: var(--surface, #fff); color: var(--ink); padding: 12px; border-radius: 12px; font-size: 14px; margin-top: 8px; font-weight: normal; }
.ligne-ingredient { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
.ligne-ingredient select { flex: 2; }
.ligne-ingredient input { flex: 1; width: auto; }
.ligne-ingredient button { border: none; background: none; font-size: 18px; padding: 4px; flex-shrink: 0; }
.resultat { background: var(--fond, #f7f4ee); border-radius: 14px; padding: 16px; margin-top: 16px; }
.resultat .ligne { display: flex; justify-content: space-between; padding: 6px 0; font-size: 15px; }
.resultat .ligne.total { font-weight: 700; border-top: 1px solid var(--bordure, #e0dace); margin-top: 6px; padding-top: 10px; }
.resultat .prix-vente { font-size: 24px; font-weight: 700; color: var(--accent-dark); text-align: center; margin-top: 10px; }
/* Fiche qu'on glisse vers la gauche : le bouton rouge « Supprimer » est dessous */
.glisse { position: relative; margin-bottom: 8px; border-radius: 14px; overflow: hidden; background: #C62828; }
.glisse .sup-fiche { position: absolute; right: 0; top: 0; bottom: 0; width: 104px; border: none; background: #C62828; color: #fff; font-size: 15px; font-weight: 700; font-family: inherit; cursor: pointer; }
.glisse .fiche-tuile { position: relative; margin-bottom: 0; touch-action: pan-y; user-select: none; -webkit-user-select: none; transition: transform .25s cubic-bezier(.2,.8,.2,1); will-change: transform; }
.glisse .fiche-tuile.tire { transition: none; }
@media (prefers-reduced-motion: reduce) { .glisse .fiche-tuile { transition: none; } }
.aide-glisse { font-size: 13px; color: var(--texte-2, #6B5B52); margin: -4px 0 10px; }
.fiche-tuile { width: 100%; text-align: left; background: var(--surface, #fff); border: none; border-radius: 14px; padding: 14px 16px; margin-bottom: 8px; box-shadow: 0 2px 8px rgba(0,0,0,.06); cursor: pointer; font-family: inherit; }
.fiche-tuile strong { font-family: 'Fraunces', serif; }
.fiche-tuile small { display: block; opacity: .6; margin-top: 2px; }
/* Revue d'une facture lue */
.lf { border-top: 1px solid var(--bordure, #eee); padding: 12px 0; }
.lf.off { opacity: .45; }
.lf-tete { display: flex; gap: 10px; align-items: center; }
.lf-tete input[type=checkbox] { width: 24px; height: 24px; flex-shrink: 0; }
.lf-tete input[type=text] { flex: 1; }
.lf-ligne { display: flex; gap: 8px; margin-top: 8px; align-items: center; }
.lf-ligne input { flex: 1; width: auto; min-width: 0; }
.lf-ligne select { flex: 1; width: auto; }
.lf-info { display: block; margin-top: 6px; font-size: 13px; opacity: .75; }
.lf-info.alerte { color: var(--rouge-texte, #B00020); opacity: 1; }
.avert { background: var(--jaune-clair, #FFF6DD); border-radius: 12px; padding: 12px 14px; margin-top: 12px; font-size: 14px; }
</style>
