<!-- Page labo d'un atelier (boulangerie ou pâtisserie) : raccourcis, Tradition d'hier, semaine, commandes, tâches, frigo -->
<script setup>
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, nextTick, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import Signalement from '@/components/Signalement.vue';

const props = defineProps({ profil: Object, atelier: String });
const atelier = props.atelier;
const nom = (props.profil.nom || '').trim().toLowerCase();
const estChef = props.profil.role === 'chef';
const estMathieu = nom === 'mathieu';
const boulangerie = atelier === 'boulangerie';

// ---------- Raccourcis ----------
// Profils qui ne voient pas certains raccourcis
const MASQUES = { 'lola apprentie': ['lien-boutique-client', 'lien-facture-client', 'lien-production', 'lien-lot'] };
const masques = MASQUES[nom] || [];
const voit = (id) => !masques.includes(id);
const voitCongelateur = estChef || ['maxence', 'mathieu'].includes(nom);

// ---------- TÂCHES (affichage par taches.js, dans #liste-taches) ----------
const listeTaches = ref(null);
const raccourcisTaches = ref([]);
const description = ref('');
const assigne = ref('');
const employes = ref([]);

async function chargerTaches() {
  await window.afficherTaches(listeTaches.value, { atelier, vide: 'Aucune tâche en attente.' });
}
window.rechargerTaches = chargerTaches; // taches.js recharge la liste après avoir coché

// Boutons rapides pour remplir la description sans tout retaper
async function chargerRaccourcisTaches() {
  const { data } = await db().from('taches_recurrentes').select('*').eq('atelier', atelier).order('description');
  raccourcisTaches.value = data || [];
}
async function remplirDescriptionTache(texte) {
  description.value = texte;
  await nextTick();
  window.majSuggestionRecette();
}

const ajouterTache = unSeulAppui(async function() {
  const d = description.value.trim();
  const assigne_a = assigne.value || null;
  if (!d) { champManquant('Décrire la tâche.'); return; }
  // recetteChoisieTache : recette liée proposée par taches.js
  // eslint-disable-next-line no-undef
  const { error } = await db().from('taches').insert([{ description: d, atelier, assigne_a, recette_id: recetteChoisieTache || null }]);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  description.value = '';
  assigne.value = '';
  await nextTick();
  window.reinitialiserSuggestionRecette();
  chargerTaches();
});

// Liste des employés de l'atelier pour l'assignation
async function remplirListeEmployes() {
  const { data } = await db().from('employes').select('*').eq('service', atelier).order('nom');
  if (data) employes.value = data;
}

// ---------- VUE DE LA SEMAINE ----------
const decalageSemaine = ref(0);
const semaine = ref({ label: '', jours: [], erreur: '' });

async function chargerVueSemaine() {
  const aujourdhui = new Date();
  const dates = [], jours = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(aujourdhui);
    d.setDate(aujourdhui.getDate() + decalageSemaine.value * 7 + i);
    dates.push(d);
    jours.push(dateLocale(d));
  }
  const label = jours[0].slice(8, 10) + '/' + jours[0].slice(5, 7) + ' - ' + jours[6].slice(8, 10) + '/' + jours[6].slice(5, 7);
  semaine.value.label = label;

  const { data, error } = await db().from('commandes').select('date_retrait')
    .neq('statut', 'annule').or(`atelier.eq.${atelier},atelier.is.null`)
    .gte('date_retrait', jours[0]).lte('date_retrait', jours[6]);
  if (error) { semaine.value = { label, jours: [], erreur: error.message }; return; }

  const compte = {};
  jours.forEach(j => compte[j] = 0);
  (data || []).forEach(c => { if (compte[c.date_retrait] !== undefined) compte[c.date_retrait]++; });
  // Le jour en surbrillance est celui choisi au moment du chargement de la semaine
  const jourChoisi = dateCommandes.value || jours[0];
  semaine.value = {
    label, erreur: '',
    jours: jours.map((j, i) => ({ date: j, actif: j === jourChoisi, nom: dates[i].toLocaleDateString('fr-FR', { weekday: 'short' }), court: j.slice(8, 10) + '/' + j.slice(5, 7), nb: compte[j] }))
  };
}
function changerSemaineVue(direction) { decalageSemaine.value += direction; chargerVueSemaine(); }
function selectionnerJour(date) { dateCommandes.value = date; chargerCommandes(); }

// ---------- COMMANDES À PRÉPARER ----------
const dateCommandes = ref('');
const afficherTout = ref(false);
const commandes = ref({ etat: 'chargement', erreur: '', groupes: [], jusquAujourdhui: false });

// Ordre de lecture : Tradition, Baguette, Graines, Croissant, Pain au chocolat, puis le reste
function rangProduit(n0) {
  const n = String(n0 || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const ordre = [/tradition/, /baguette/, /graine/, /croissant/, /pains? au chocolat|chocolatine/];
  const i = ordre.findIndex(r => r.test(n));
  return i === -1 ? ordre.length : i;
}

async function chargerCommandes() {
  const aujourdhui = dateLocale();
  const dateChoisie = dateCommandes.value || aujourdhui;
  const tout = afficherTout.value;
  let requete = db().from('commandes').select('*').eq('date_retrait', dateChoisie)
    .or(`atelier.eq.${atelier},atelier.is.null`).order('heure_retrait', { ascending: true });
  if (!tout) requete = requete.in('statut', ['a_faire', 'annule']);
  const { data, error } = await requete;

  if (error) { commandes.value = { etat: 'erreur', erreur: error.message, groupes: [] }; return; }
  if (!data || data.length === 0) { commandes.value = { etat: tout ? 'aucune' : 'pret', groupes: [] }; return; }

  // Regroupe les lignes par client ET par heure de retrait : un même client peut commander à 8h30 puis à 17h
  const groupes = {};
  data.forEach(c => {
    const cle = c.client + '|' + (c.heure_retrait ? c.heure_retrait.slice(0, 5) : '');
    (groupes[cle] = groupes[cle] || []).push(c);
  });
  commandes.value = {
    etat: 'ok',
    jusquAujourdhui: dateChoisie <= aujourdhui, // « Marquer prêt » seulement pour aujourd'hui ou avant
    groupes: Object.keys(groupes).map(cle => {
      const l = groupes[cle];
      return {
        cle, client: l[0].client,
        tousAnnules: l.every(c => c.statut === 'annule'),
        idsAFaire: l.filter(c => c.statut === 'a_faire').map(c => c.id),
        heure: (l.find(c => c.heure_retrait) || {}).heure_retrait,
        notes: [...new Set(l.map(c => c.notes).filter(Boolean))].join(' · '),
        produits: l.slice().sort((a, b) => rangProduit(a.produit) - rangProduit(b.produit)),
        pret: false
      };
    })
  };
}

async function marquerPretMultiple(g) {
  g.pret = true; // confirmation immédiate à l'écran, avant même la réponse du serveur
  const { error } = await db().from('commandes').update({ statut: 'pret' }).in('id', g.idsAFaire);
  if (error) toastErreur('Erreur : ' + error.message);
}

// ---------- La Tradition d'hier (chef et Mathieu, boulangerie) ----------
const PAS_CUITE = 'Tradition pas cuite';
const MANQUE_TRAD = 'Tradition manquante matin';
const carteTradition = boulangerie && (estMathieu || estChef);
const tuiles = ref(null);       // { vide, jourH } | { jourH, jourS, h, s7 }
const chefInfo = ref(null);     // pas cuites d'hier vues par le chef
const formMathieu = ref(null);  // { pasCuites, manqueChoix, manqueNb }
const retourPasCuites = ref({ texte: '', couleur: '#2E7D32', ok: false });

async function lireTradition(jour) {
  const { data } = await db().from('production_jour').select('produit, quantite')
    .in('produit', ['Tradition', 'Tradition après-midi', 'Tradition pas cuite', 'Tradition pas cuite après-midi'])
    .eq('atelier', 'boulangerie').eq('date_production', dateLocale(jour));
  const lu = {};
  (data || []).forEach(l => { lu[l.produit] = parseFloat(l.quantite) || 0; });
  const faites = (lu['Tradition'] || 0) + (lu['Tradition après-midi'] || 0);
  const pasCuites = (lu['Tradition pas cuite'] || 0) + (lu['Tradition pas cuite après-midi'] || 0);
  return { faites, pasCuites, cuites: Math.max(0, faites - pasCuites), vide: !(data || []).length };
}
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

async function afficherTuilesTradition() {
  const hier = new Date(); hier.setDate(hier.getDate() - 1);
  const avant = new Date(); avant.setDate(avant.getDate() - 8);
  const [h, s7] = await Promise.all([lireTradition(hier), lireTradition(avant)]);
  const jourH = hier.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const jourS = avant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric' });
  tuiles.value = h.vide ? { vide: true, jourH } : { jourH: majuscule(jourH), jourS: majuscule(jourS), h, s7, ecart: h.cuites - s7.cuites };
}

// Nombre tapé comme avant (virgule acceptée, espaces ignorés)
const texteNombre = (t) => String(t ?? '').replace(/\s/g, '').replace(',', '.');

async function initCartePasCuites() {
  if (!boulangerie) return;
  if (carteTradition) afficherTuilesTradition();
  if (estMathieu) {
    const { data } = await db().from('production_jour').select('quantite')
      .eq('produit', PAS_CUITE).eq('atelier', 'boulangerie').eq('date_production', dateLocale());
    const dejaSaisi = data && data[0] ? parseFloat(data[0].quantite) : '';
    const { data: dm } = await db().from('production_jour').select('quantite')
      .eq('produit', MANQUE_TRAD).eq('atelier', 'boulangerie').eq('date_production', dateLocale());
    const manqueDeja = dm && dm[0] ? parseFloat(dm[0].quantite) || 0 : 0;
    formMathieu.value = { pasCuites: String(dejaSaisi), manqueChoix: manqueDeja > 0 ? 'oui' : 'non', manqueNb: manqueDeja > 0 ? String(manqueDeja) : '' };
  } else if (estChef) {
    const hier = new Date(); hier.setDate(hier.getDate() - 1);
    const { data } = await db().from('production_jour').select('produit, quantite')
      .in('produit', [PAS_CUITE, 'Tradition pas cuite après-midi', MANQUE_TRAD]).eq('atelier', 'boulangerie').eq('date_production', dateLocale(hier));
    const lu = {};
    (data || []).forEach(l => { lu[l.produit] = parseFloat(l.quantite) || 0; });
    const matin = lu[PAS_CUITE], apm = lu['Tradition pas cuite après-midi'];
    chefInfo.value = (matin === undefined && apm === undefined) ? null : { matin: matin || 0, apm: apm || 0, manque: lu[MANQUE_TRAD] };
  }
}

const enregistrerPasCuites = unSeulAppui(async function() {
  const f = formMathieu.value;
  const q = parseFloat(texteNombre(f.pasCuites)) || 0;
  const oui = f.manqueChoix === 'oui';
  const manque = oui ? (parseInt(texteNombre(f.manqueNb), 10) || 0) : 0;
  if (oui && !manque) { champManquant('Dis combien de Tradition il a manqué (ex : 20).'); return; }
  const par = props.profil ? props.profil.nom : null;
  const { error } = await db().from('production_jour').upsert([
    { produit: PAS_CUITE, unite: 'pièce', quantite: q, date_production: dateLocale(), atelier: 'boulangerie', enregistre_par: par },
    { produit: MANQUE_TRAD, unite: 'pièce', quantite: manque, date_production: dateLocale(), atelier: 'boulangerie', enregistre_par: par }
  ], { onConflict: 'produit,atelier,date_production' });
  if (error) { retourPasCuites.value = { texte: 'Erreur : ' + error.message, couleur: '#B00020', ok: false }; return; }
  retourPasCuites.value = { texte: ' Enregistré', couleur: '#2E7D32', ok: true };
  afficherTuilesTradition();
});

// ---------- Jours de réception des notifications Casino ----------
const NOMS_JOURS = [[1, 'Lun'], [2, 'Mar'], [3, 'Mer'], [4, 'Jeu'], [5, 'Ven'], [6, 'Sam'], [7, 'Dim']];
const joursNotifs = ref([1, 2, 3, 4, 5, 6, 7]);
const notifsVisibles = ref(false);
const retourNotifs = ref({ texte: '', erreur: false });

async function initReglageNotifs() {
  if (!boulangerie || props.profil.service === 'vente') return;
  const { data, error } = await db().from('employes').select('jours_casino').eq('nom', props.profil.nom).maybeSingle();
  if (error) return; // colonne pas encore créée : on n'affiche rien
  if (data && Array.isArray(data.jours_casino)) joursNotifs.value = data.jours_casino;
  notifsVisibles.value = true;
}

async function basculerJourNotif(n) {
  const j = joursNotifs.value;
  joursNotifs.value = j.includes(n) ? j.filter(x => x !== n) : j.concat([n]).sort();
  const { error } = await db().from('employes').update({ jours_casino: joursNotifs.value }).eq('nom', props.profil.nom);
  retourNotifs.value = { texte: error ? 'Erreur : ' + error.message : ' Enregistré', erreur: !!error };
}

// ---------- Demandes Casino à valider (chef et Mathieu) ----------
const nbDemandes = ref(0);
async function verifierDemandesCasino() {
  if (!boulangerie || (!estChef && !estMathieu)) return;
  const { count, error } = await db().from('demandes_casino').select('*', { count: 'exact', head: true }).eq('statut', 'en_attente').gte('date_retrait', dateLocale());
  if (error) return;
  nbDemandes.value = count;
}

// ---------- Dans le frigo (produits avec une DLC) ----------
const frigo = ref({ etat: 'chargement', erreur: '', elements: [] });
const nettoyerLot = (l) => String(l || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function chargerDlc() {
  const [rec, anc] = await Promise.all([
    db().from('receptions').select('*').not('dlc', 'is', null).neq('statut', 'utilise').order('dlc', { ascending: true }),
    db().from('dlc').select('*').eq('ecoule', false).or(`atelier.eq.${atelier},atelier.is.null`).order('dlc', { ascending: true })
  ]);
  const erreur = rec.error || anc.error;
  if (erreur) { frigo.value = { etat: 'erreur', erreur: erreur.message, elements: [] }; return; }

  // Les réceptions d'un même lot (même DLC, même produit) sont regroupées : « ×3 »
  const elements = [];
  (rec.data || []).filter(r => r.type_date !== 'DDM').forEach(r => {
    const k = 'r|' + nettoyerLot(r.numero_lot) + '|' + r.dlc + '|' + r.produit;
    let g = elements.find(x => x.k === k);
    if (!g) { g = { k, source: 'reception', id: r.id, produit: r.produit, dlc: r.dlc, n: 0 }; elements.push(g); }
    g.n++;
  });
  (anc.data || []).forEach(d => elements.push({ k: 'd|' + d.id, source: 'dlc', id: d.id, produit: d.produit + (d.quantite ? ' (' + d.quantite + ')' : ''), dlc: d.dlc, n: 1 }));
  elements.sort((a, b) => a.dlc < b.dlc ? -1 : a.dlc > b.dlc ? 1 : 0);

  const aujourdhui = new Date(); aujourdhui.setHours(0, 0, 0, 0);
  elements.forEach(e => {
    const j = Math.round((new Date(e.dlc) - aujourdhui) / 86400000);
    if (j < 0) { e.etiquette = 'Périmé'; e.classe = 'alert'; }
    else if (j === 0) { e.etiquette = "Expire aujourd'hui"; e.classe = 'alert'; }
    else if (j === 1) { e.etiquette = 'Expire demain'; e.classe = 'soon'; }
    else { e.etiquette = `Expire dans ${j} jours`; e.classe = j <= 3 ? 'soon' : ''; }
  });
  frigo.value = { etat: elements.length ? 'ok' : 'vide', erreur: '', elements };
}

async function marquerFini(e) {
  const { error } = e.source === 'reception'
    ? await db().from('receptions').update({ statut: 'utilise', utilise_le: new Date().toISOString(), utilise_par: window.profilActuel ? window.profilActuel.nom : null }).eq('id', e.id)
    : await db().from('dlc').update({ ecoule: true }).eq('id', e.id);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  chargerDlc();
}

// ---------- MESSAGE DU JOUR (boutique -> labo) ----------
const messagesJour = ref([]);
async function verifierMessageDuJour() {
  const { data, error } = await db().from('messages_jour').select('*')
    .eq('atelier', atelier).eq('vu', false).order('created_at', { ascending: true });
  if (error || !data || data.length === 0) return;
  messagesJour.value = data;
}
async function fermerMessages() {
  const ids = messagesJour.value.map(m => m.id);
  await db().from('messages_jour').update({ vu: true }).in('id', ids);
  messagesJour.value = [];
}

// ---------- RAPPEL RELEVÉ DE TEMPÉRATURES ----------
const RAPPELS_TEMPERATURE = [
  { heure: '05:10', moment: 'matin', libelle: 'du matin' },
  { heure: '11:00', moment: 'midi', libelle: 'du midi' },
  { heure: '18:00', moment: 'soir', libelle: 'du soir' }
];
const rappel = ref(null); // relevés manquants affichés dans la fenêtre de rappel

async function verifierRappelTemperature() {
  const maintenant = new Date();
  const heureActuelle = String(maintenant.getHours()).padStart(2, '0') + ':' + String(maintenant.getMinutes()).padStart(2, '0');
  const aujourdhui = dateLocale();
  const rappelsDus = RAPPELS_TEMPERATURE.filter(r => heureActuelle >= r.heure);
  if (rappelsDus.length === 0) return;
  const { data } = await db().from('temperatures').select('moment').eq('atelier', atelier).eq('date_releve', aujourdhui);
  const momentsFaits = new Set((data || []).map(t => t.moment));
  const manquants = rappelsDus.filter(r => !momentsFaits.has(r.moment));
  if (manquants.length === 0) return;
  // Une seule fois par session pour les mêmes relevés manquants
  const cleSession = 'rappel_temp_vu_' + aujourdhui + '_' + manquants.map(m => m.moment).join('-');
  if (sessionStorage.getItem(cleSession)) return;
  sessionStorage.setItem(cleSession, '1');
  rappel.value = manquants;
}

function chargerTout() {
  chargerTaches();
  chargerCommandes();
  chargerDlc();
  chargerVueSemaine();
}

onMounted(() => {
  dateCommandes.value = dateLocale();
  verifierMessageDuJour();
  verifierRappelTemperature();
  setInterval(verifierRappelTemperature, 5 * 60 * 1000);
  // Seul le chef peut créer et assigner des tâches
  if (estChef) {
    remplirListeEmployes();
    chargerRaccourcisTaches();
  }
  window.chargerRecettesTaches(atelier).then(chargerTaches);
  chargerTout();
  initCartePasCuites();
  verifierDemandesCasino();
  db().channel('demandes-labo').on('postgres_changes', { event: '*', schema: 'public', table: 'demandes_casino' }, verifierDemandesCasino).subscribe();
  initReglageNotifs();
  db().channel('labo-' + atelier)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'taches' }, chargerTaches)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, chargerCommandes)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'dlc' }, chargerDlc)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'receptions' }, chargerDlc)
    .subscribe();
});
</script>

<template>
  <a v-if="nbDemandes > 0" href="casino-admin.html" style="display:block; background:#D81B7B; color:#fff; text-decoration:none; font-weight:700; padding:16px; border-radius:14px; margin-bottom:16px; text-align:center;">
    <Icone e="⏳" /> {{ nbDemandes }} demande{{ nbDemandes > 1 ? 's' : '' }} Casino Shop à valider →
  </a>

  <div v-if="carteTradition" id="card-pas-cuites" class="card">
    <h2>{{ estMathieu ? 'La Tradition : hier et ce matin' : 'La Tradition d\'hier' }}</h2>
    <p style="margin:-4px 0 12px;font-size:14px;color:var(--texte-2, #6B5B52);">{{ estMathieu ? 'En haut, le bilan d\'hier. En bas, note les traditions qui n\'ont pas été cuites ce matin.' : 'Combien de traditions ont été cuites, et combien sont restées crues (pas cuites).' }}</p>
    <div style="display:flex; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
      <p v-if="tuiles?.vide" class="empty" style="flex-basis:100%;margin:0;">Rien d'enregistré hier ({{ tuiles.jourH }}).</p>
      <template v-else-if="tuiles">
        <p style="flex-basis:100%;margin:0 0 8px;font-size:14px;font-weight:600;">{{ tuiles.jourH }} · {{ tuiles.h.faites }} façonnées</p>
        <div v-for="t in [{ titre: 'cuites', n: tuiles.h.cuites, fond: '#E6F4E7', couleur: '#1B5E20' }, { titre: 'pas cuites', n: tuiles.h.pasCuites, fond: '#FBE9EC', couleur: '#A8135E' }]" :key="t.titre"
             :style="{ flex: 1, background: t.fond, borderRadius: '14px', padding: '14px 8px', textAlign: 'center' }">
          <div :style="{ fontSize: '34px', fontWeight: 700, fontFamily: '\'Fraunces\',serif', color: t.couleur }">{{ t.n }}</div>
          <div :style="{ fontSize: '14px', fontWeight: 600, color: t.couleur, opacity: .85 }">{{ t.titre }}</div>
        </div>
        <!-- Comparaison avec le même jour la semaine précédente -->
        <p v-if="!tuiles.s7.vide" style="flex-basis:100%;margin:8px 0 0;font-size:14px;color:var(--texte-2, #6B5B52);">
          {{ tuiles.jourS }} dernier : {{ tuiles.s7.cuites }} cuites, {{ tuiles.s7.pasCuites }} pas cuites<template v-if="tuiles.ecart">{{ ' ' }}<b :style="{ color: tuiles.ecart > 0 ? 'var(--vert-texte, #2E7D32)' : 'var(--accent-texte, #A8135E)' }">({{ tuiles.ecart > 0 ? '+' : '' }}{{ tuiles.ecart }} cuites cette semaine)</b></template>
        </p>
      </template>
    </div>
    <div>
      <template v-if="formMathieu">
        <label>Combien de traditions n'ont pas été cuites ce matin ? (en pièces)</label>
        <input v-model="formMathieu.pasCuites" type="text" inputmode="decimal" autocomplete="off" placeholder="0">
        <label style="margin-top:12px;display:block;">Est-ce qu'il a manqué de Tradition aujourd'hui ?</label>
        <select v-model="formMathieu.manqueChoix" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;"><option value="non">Non</option><option value="oui">Oui</option></select>
        <div v-show="formMathieu.manqueChoix === 'oui'">
          <label style="margin-top:10px;display:block;">Combien en a-t-il manqué ? (en pièces)</label>
          <input v-model="formMathieu.manqueNb" type="text" inputmode="decimal" autocomplete="off" placeholder="ex : 20">
        </div>
        <button class="primary" @click="enregistrerPasCuites">Enregistrer</button>
        <p style="text-align:center;font-weight:600;margin:8px 0 0;" :style="{ color: retourPasCuites.couleur }"><Icone v-if="retourPasCuites.ok" e="✅" />{{ retourPasCuites.texte }}</p>
      </template>
      <template v-else-if="chefInfo">
        <p style="font-size:14px;color:var(--texte-2, #6B5B52);margin:0;">Pas cuites du matin (Mathieu) : <b>{{ chefInfo.matin }}</b> · de l'aprem (Adel) : <b>{{ chefInfo.apm }}</b></p>
        <p v-if="chefInfo.manque" style="color:var(--accent-texte, #A8135E);font-weight:700;margin:6px 0 0;"><Icone e="⚠" /> Il a manqué {{ chefInfo.manque }} Tradition hier matin</p>
      </template>
    </div>
  </div>

  <div style="display:flex; gap:10px; margin-bottom:16px; overflow-x:auto; max-width:100%; padding-bottom:4px; -webkit-overflow-scrolling:touch;">
    <a :href="'recettes.html?atelier=' + atelier" class="raccourci"><span style="font-size:24px;"><Icone e="📖" /></span><span>Recettes</span></a>
    <a v-if="voit('lien-lot')" href="reception.html" class="raccourci"><span style="font-size:24px;"><Icone e="📁" /></span><span>Traçabilité</span></a>
    <a :href="'temperatures.html?atelier=' + atelier" class="raccourci"><span style="font-size:24px;"><Icone e="🌡" /></span><span>Relevé des températures</span></a>
    <a :href="'haccp.html?atelier=' + atelier" class="raccourci"><span style="font-size:24px;"><Icone e="🏷" /></span><span>Étiquettes HACCP</span></a>
    <a v-if="boulangerie && voit('lien-boutique-client')" href="boutique-client.html" class="raccourci"><span style="font-size:24px;"><Icone e="🛍" /></span><span>Boutique client</span></a>
    <a v-if="boulangerie && voit('lien-facture-client')" href="facture-client.html" class="raccourci"><span style="font-size:24px;"><Icone e="📒" /></span><span>Facture client</span></a>
    <a v-if="boulangerie && voit('lien-production')" href="production.html" class="raccourci"><span style="font-size:24px;"><Icone e="🏭" /></span><span>Production</span></a>
    <a v-if="voitCongelateur" href="congelateur.html" class="raccourci"><span style="font-size:24px;"><Icone e="❄" /></span><span>Congélateur</span></a>
    <a v-if="!boulangerie" href="magasin-labo.html" class="raccourci"><span style="font-size:24px;"><Icone e="🛒" /></span><span>Commande magasin</span></a>
  </div>

  <div class="card">
    <h2>Vue de la semaine</h2>
    <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
      <button class="fleche-semaine" style="border:none; background:var(--rose-clair, #FBE4F0); border-radius:8px; padding:8px 14px; font-size:16px; color:var(--texte, #241A14);" @click="changerSemaineVue(-1)">◀</button>
      <span style="flex:1; text-align:center; font-size:13px; opacity:.7;">{{ semaine.label }}</span>
      <button class="fleche-semaine" style="border:none; background:var(--rose-clair, #FBE4F0); border-radius:8px; padding:8px 14px; font-size:16px; color:var(--texte, #241A14);" @click="changerSemaineVue(1)">▶</button>
    </div>
    <div style="display:flex; gap:8px; overflow-x:auto; padding-bottom:4px;">
      <p v-if="semaine.erreur" class="empty">Erreur : {{ semaine.erreur }}</p>
      <div v-for="j in semaine.jours" :key="j.date" :style="{ cursor: 'pointer', textAlign: 'center', padding: '10px 6px', borderRadius: '10px', background: j.actif ? 'var(--accent)' : '#f7f4ee', border: j.actif ? '2px solid var(--accent-dark)' : '2px solid transparent', minWidth: '58px', flexShrink: 0, transform: j.actif ? 'scale(1.05)' : 'none' }" @click="selectionnerJour(j.date)">
        <div :style="{ fontSize: '12px', opacity: j.actif ? '.85' : '.6', textTransform: 'capitalize', color: j.actif ? 'var(--texte, #241A14)' : 'inherit', fontWeight: j.actif ? '700' : '400' }">{{ j.nom }}</div>
        <div :style="{ fontSize: '13px', fontWeight: 700, color: j.actif ? 'var(--texte, #241A14)' : 'inherit' }">{{ j.court }}</div>
        <div :style="{ fontSize: '16px', fontWeight: 700, color: j.actif ? '#241A14' : 'var(--accent-dark)', marginTop: '4px' }">{{ j.nb }}</div>
      </div>
    </div>
  </div>

  <div class="card">
    <h2>Commandes à préparer</h2>
    <label>Jour consulté</label>
    <input v-model="dateCommandes" type="date" @change="chargerCommandes">
    <label style="display:flex;align-items:center;gap:8px;margin-top:12px;font-size:14px;opacity:.8;">
      <input v-model="afficherTout" type="checkbox" style="width:auto;" @change="chargerCommandes">
      Voir aussi les commandes déjà prêtes
    </label>
    <div style="margin-top:10px;">
      <p v-if="commandes.etat === 'chargement'" class="empty">Chargement...</p>
      <p v-else-if="commandes.etat === 'erreur'" class="empty">Erreur : {{ commandes.erreur }}</p>
      <p v-else-if="commandes.etat === 'aucune'" class="empty">Aucune commande pour ce jour.</p>
      <p v-else-if="commandes.etat === 'pret'" class="empty">Tout est prêt ! <Icone e="✅" /></p>
      <div v-for="g in commandes.groupes" :key="g.cle" class="commande" :style="g.tousAnnules ? 'background:var(--rouge-clair, #fdeaea); border-radius:10px; padding:10px; margin-bottom:6px;' : ''">
        <span>
          <strong>{{ g.client }}</strong>
          <small>{{ g.heure ? 'Retrait ' + g.heure.slice(0, 5) : 'Heure non précisée' }}{{ g.notes ? ' · ' + g.notes : '' }}</small>
          <div v-for="c in g.produits" :key="c.id" :style="c.statut === 'annule' ? 'text-decoration:line-through; opacity:.5;' : ''">
            {{ c.produit }} (x{{ c.quantite }})<template v-if="c.statut === 'annule'">{{ ' ' }}<strong style="color:var(--danger);">✕ Annulée</strong></template>
          </div>
        </span>
        <template v-if="commandes.jusquAujourdhui && g.idsAFaire.length > 0">
          <span v-if="g.pret" class="done"><Icone e="✅" /> Prêt</span>
          <button v-else class="small" @click="marquerPretMultiple(g)">Marquer prêt</button>
        </template>
      </div>
    </div>
  </div>

  <div v-if="estChef" class="card">
    <h2>Ajouter une tâche</h2>
    <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
      <button v-for="t in raccourcisTaches" :key="t.id || t.description" type="button" style="border:1px solid var(--bordure, #ddd); background:var(--surface, #fff); color:var(--ink); padding:6px 12px; border-radius:20px; font-size:13px; cursor:pointer;" @click="remplirDescriptionTache(t.description)">{{ t.description }}</button>
    </div>
    <label>Description</label>
    <!-- les id servent à taches.js (suggestion de recette liée) -->
    <input id="description-tache" v-model="description" placeholder="ex: Triple alliance 10 kg" @input="window.majSuggestionRecette()">
    <div id="suggestion-recette" class="suggestion-recette"></div>
    <label>Assigner à (optionnel)</label>
    <select v-model="assigne">
      <option value="">Tout le monde</option>
      <option v-for="e in employes" :key="e.id || e.nom" :value="e.nom">{{ e.nom }}</option>
    </select>
    <button class="primary" @click="ajouterTache">Ajouter la tâche</button>
  </div>

  <div class="card">
    <h2>Tâches</h2>
    <!-- rempli par taches.js (afficherTaches) -->
    <div id="liste-taches" ref="listeTaches"><p class="empty">Chargement...</p></div>
  </div>

  <div class="card">
    <h2>Dans le frigo</h2>
    <div>
      <p v-if="frigo.etat === 'chargement'" class="empty">Chargement...</p>
      <p v-else-if="frigo.etat === 'erreur'" class="empty">Erreur : {{ frigo.erreur }}</p>
      <p v-else-if="frigo.etat === 'vide'" class="empty">Rien dans le frigo pour l'instant.</p>
      <div v-for="e in frigo.elements" :key="e.k" class="dlc-item">
        <span>{{ e.produit }}<template v-if="e.n > 1">{{ ' ' }}<b>×{{ e.n }}</b></template></span>
        <span :class="e.classe">{{ e.etiquette }}</span>
        <button style="border:1px solid var(--bordure, #ddd); background:var(--surface, #fff); color:var(--ink); padding:6px 10px; border-radius:8px; font-size:13px; margin-left:8px; flex-shrink:0;" @click="marquerFini(e)"><Icone e="✅" /> {{ e.n > 1 ? 'Fini (1)' : 'Fini' }}</button>
      </div>
    </div>
  </div>

  <Signalement v-if="boulangerie && estMathieu" />

  <div v-if="notifsVisibles" class="card">
    <h2>Mes notifications Casino et L'Escale</h2>
    <p style="font-size:14px;opacity:.7;margin:0 0 12px;">Choisis les jours où tu veux recevoir la notification de 6h (commandes Casino Shop) et celles de L'Escale.</p>
    <div style="display:flex; flex-wrap:wrap; gap:8px;">
      <button v-for="[n, nomJour] in NOMS_JOURS" :key="n" :style="{ border: '2px solid ' + (joursNotifs.includes(n) ? 'var(--accent)' : 'var(--bordure, #ddd)'), background: joursNotifs.includes(n) ? 'var(--accent)' : 'var(--surface, #fff)', color: 'var(--ink)', padding: '12px 14px', borderRadius: '12px', fontSize: '15px', fontWeight: 600, minWidth: '60px' }" @click="basculerJourNotif(n)">{{ nomJour }}</button>
    </div>
    <p style="font-size:13px;font-weight:600;min-height:18px;margin:10px 0 0;" :style="{ color: retourNotifs.erreur ? 'var(--danger)' : 'var(--success)' }"><Icone v-if="retourNotifs.texte && !retourNotifs.erreur" e="✅" />{{ retourNotifs.texte }}</p>
  </div>

  <Teleport to="body">
    <div v-if="messagesJour.length" style="position:fixed;inset:0;background:rgba(36,26,20,.6);display:flex;align-items:center;justify-content:center;z-index:9998;padding:20px;">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:24px;max-width:380px;width:100%;">
        <h2 style="font-family:'Fraunces',serif;margin-top:0;"><Icone e="💬" /> Message de la boutique</h2>
        <p v-for="m in messagesJour" :key="m.id" style="margin:14px 0; padding-bottom:14px; border-bottom:1px solid var(--bordure, #eee);">
          {{ m.message }}<template v-if="m.auteur"><br><small style="opacity:.6;">— {{ m.auteur }}</small></template>
        </p>
        <button class="primary" style="margin-top:0;" @click="fermerMessages">J'ai vu, merci</button>
      </div>
    </div>

    <div v-if="rappel" id="overlay-rappel-temperature" style="position:fixed;inset:0;background:rgba(36,26,20,.7);display:flex;align-items:center;justify-content:center;z-index:10000;padding:20px;">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:28px;max-width:340px;width:100%;text-align:center;">
        <div style="font-size:40px;margin-bottom:10px;"><Icone e="🌡" /></div>
        <h2 style="font-family:'Fraunces',serif;margin:0 0 10px;">Rappel température</h2>
        <p style="opacity:.8;margin:0 0 20px;">Relevé{{ rappel.length > 1 ? 's' : '' }} pas encore fait{{ rappel.length > 1 ? 's' : '' }} : {{ rappel.map(m => m.libelle).join(', ') }}.</p>
        <a :href="'temperatures.html?atelier=' + atelier" style="display:block;text-decoration:none;background:var(--accent);color:var(--texte, #241A14);padding:14px;border-radius:12px;font-weight:600;margin-bottom:8px;">Aller au relevé</a>
        <button style="width:100%;border:none;background:none;color:var(--texte-2, #999);padding:10px;" @click="rappel = null">Plus tard</button>
      </div>
    </div>
  </Teleport>
</template>

<style>
:root { --success: #16803C; }
html, body { overflow-x: hidden; max-width: 100%; }
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
input[type="date"] { display: block; width: 100%; max-width: 100%; min-width: 0; box-sizing: border-box; -webkit-appearance: none; appearance: none; height: 48px; text-align: center; }
button.primary { margin-top: 16px; width: 100%; border: none; background: var(--accent); color: var(--texte, #241A14); padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.primary:active { transform: scale(0.98); }
button.small { border: none; background: var(--sombre, var(--sombre, var(--ink))); color: #fff; padding: 10px 15px; border-radius: 10px; font-size: 14px; }
.task, .commande, .dlc-item { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 14px 0; border-bottom: 1px solid var(--bordure, #eee); }
.task:last-child, .commande:last-child, .dlc-item:last-child { border-bottom: none; }
.task small, .commande small { opacity: .6; display: block; margin-top: 2px; }
.done { color: var(--success); font-weight: 600; font-size: 14px; }
.alert { color: var(--danger); font-weight: 600; font-size: 14px; }
.soon { color: var(--accent-dark); font-weight: 600; font-size: 14px; }
.empty { opacity: .5; font-size: 14px; padding: 10px 0; }
.raccourci { flex: 1 0 auto; background: var(--surface); border-radius: 14px; padding: 14px 12px; text-decoration: none; color: var(--ink); text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,.06); display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
.raccourci:active { transform: scale(0.97); }
/* theme.css agrandit les flèches ◀ ▶ (règle prévue pour onclick="changerSemaine…") */
button.fleche-semaine { min-width: 48px !important; min-height: 44px !important; }
</style>
