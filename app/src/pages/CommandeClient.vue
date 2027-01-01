<!-- Page de commande d'un client professionnel (Casino Shop ou L'Escale), sans profil employé :
     on entre un code, puis on choisit les produits, le jour et l'heure de retrait.
     Tout passe par des fonctions Supabase protégées par le code (casino_… ou escale_…). -->
<script setup>
import { demanderConfirmation } from '@/lib/notif.js';
import { telechargerPDF } from '@/lib/pdf.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import Icone from '@/components/Icone.vue';

// boutique : 'casino' | 'escale'
const props = defineProps({ boutique: String });
const estCasino = props.boutique === 'casino';
// Même client que db() de base.js, mais sans importer base.js (ses styles communs changeraient cette page)
// eslint-disable-next-line no-undef
const db = () => supabaseClient;
// Vœux de nouvelle année : une fois par téléphone, jusqu'au 15 janvier 2027
const CLE_VOEUX = 'bm_voeux_2027';
const jourIci = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
const voeuxVus = ref((() => { try { return localStorage.getItem(CLE_VOEUX) === '1'; } catch (e) { return false; } })());
const voirVoeux = computed(() => !voeuxVus.value && jourIci >= '2027-01-01' && jourIci <= '2027-01-15');
function fermerVoeux() { voeuxVus.value = true; try { localStorage.setItem(CLE_VOEUX, '1'); } catch (e) { /* rien */ } }
const rpc = (nom, args) => db().rpc(props.boutique + '_' + nom, args);

// Casino : créneaux à la demi-heure ; après 8h c'est une demande à valider et seuls certains pains sont proposés
const CRENEAUX = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30'];
const dispoApres8h = (p) => /baguette|tradition|graine/i.test(p.nom);

const ecran = ref('');           // '' (vérification du code) | 'acces' | 'boutique'
const saisieCode = ref('');
const erreurCode = ref('');
let code = null;

const info = ref(null);          // bandeau d'information de la boulangerie
const produits = ref([]);
const etatProduits = ref('chargement');
const quantites = ref([]);
const champsQte = [];
const dateLivraison = ref('');
const dateMin = ref('');
const heure = ref('08:00');
const envoi = ref(false);
const message = ref(null);       // petit message en haut { texte, icone, couleur }

const commandes = ref({ etat: 'chargement' });
const mois = ref('');
const facture = ref({ etat: 'chargement' });

const echapper = (t) => String(t == null ? '' : t);
const dateLocaleCasino = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const lireCode = () => { try { return localStorage.getItem(props.boutique + '_code'); } catch (e) { return null; } };
const ecrireCode = (v) => { try { v ? localStorage.setItem(props.boutique + '_code', v) : localStorage.removeItem(props.boutique + '_code'); } catch (e) {} };

function toast(texte, couleur) {
  // un emoji au début devient une icône
  const m = texte.match(/^(⏳|✅)\s*(.*)$/u);
  message.value = { icone: m ? m[1] : null, texte: m ? ' ' + m[2] : texte, couleur: couleur || '' };
  setTimeout(() => { message.value = null; }, 3500);
}

// ---------- Code d'accès ----------
async function demarrer() {
  code = lireCode();
  if (code) {
    const { data } = await rpc('verifier', { p_code: code });
    if (data === true) { ouvrirBoutique(); return; }
    ecrireCode(null);
  }
  ecran.value = 'acces';
}

async function validerCode() {
  const saisi = saisieCode.value.trim();
  erreurCode.value = '';
  if (!saisi) return;
  const { data, error } = await rpc('verifier', { p_code: saisi });
  if (error) { erreurCode.value = 'Problème de connexion, réessaie.'; return; }
  if (data !== true) { erreurCode.value = 'Code incorrect.'; return; }
  code = saisi; ecrireCode(code);
  ouvrirBoutique();
}
const toucheEntree = (e) => { if (e.key === 'Enter' && ecran.value === 'acces') validerCode(); };

function deconnecter() { ecrireCode(null); location.reload(); }

async function ouvrirBoutique() {
  afficherInfoClient();
  chargerDatesLimites();
  ecran.value = 'boutique';
  const demain = new Date(); demain.setDate(demain.getDate() + 1);
  dateMin.value = dateLocaleCasino();
  dateLivraison.value = dateLocaleCasino(demain);
  await chargerProduits();
  chargerMesCommandes();
  if (!mois.value) mois.value = dateLocaleCasino().slice(0, 7);
  chargerFacture();
}

// ---------- Jours particuliers (ex. 24 décembre) : commande avant une date limite ----------
const datesLimites = ref([]);           // [{ date_retrait, limite }]
const maintenant = ref(Date.now());
let horloge = null;
const popupLimite = ref(null);          // date limite affichée en pop-up à chaque visite

async function chargerDatesLimites() {
  const { data } = await db().from('dates_limites').select('date_retrait, limite, produits_jour_meme')
    .eq('boutique', props.boutique).gte('date_retrait', dateLocaleCasino()).order('date_retrait');
  datesLimites.value = data || [];
  if (!datesLimites.value.length) return;
  clearInterval(horloge);
  horloge = setInterval(() => { maintenant.value = Date.now(); }, 1000);
  // Le pop-up s'affiche à chaque ouverture de la page, tant que la date limite n'est pas passée
  popupLimite.value = limitesOuvertes.value[0] || null;
}
// Jours encore ouverts à la commande (date limite pas encore passée), le plus proche d'abord
const limitesOuvertes = computed(() => datesLimites.value.filter(d => new Date(d.limite).getTime() > maintenant.value));
// Jours dont la date limite est passée
const estClos = (date) => datesLimites.value.some(d => d.date_retrait === date && new Date(d.limite).getTime() <= maintenant.value);
const limiteDu = (date) => datesLimites.value.find(d => d.date_retrait === date);
// Le jour même, on peut encore demander du pain en plus (produits autorisés), à valider par la boulangerie
const painEnPlus = computed(() => {
  const d = limiteDu(dateLivraison.value);
  return d && estClos(d.date_retrait) && d.date_retrait === dateLocaleCasino() && (d.produits_jour_meme || []).length ? d : null;
});
// Le jour choisi dans le panier est-il clos (sans possibilité de pain en plus) ?
const jourClos = computed(() => (!painEnPlus.value && estClos(dateLivraison.value)) ? limiteDu(dateLivraison.value) : null);

const jourLongTexte = (d) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const limiteTexte = (iso) => {
  const d = new Date(iso);
  const h = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }).replace(':', 'h').replace('h00', 'h');
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' }) + ' à ' + h;
};
// Compte à rebours : « 1 j 22 h 15 min », puis les secondes dans la dernière heure
function compteARebours(iso) {
  let s = Math.max(0, Math.floor((new Date(iso).getTime() - maintenant.value) / 1000));
  const j = Math.floor(s / 86400); s -= j * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  if (j) return `${j} j ${h} h ${String(m).padStart(2, '0')} min`;
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  return `${m} min ${String(s).padStart(2, '0')} s`;
}
function commanderPourCeJour(d) { dateLivraison.value = d.date_retrait; popupLimite.value = null; }

// Bandeau d'information (même règle que info-boutique.js : actif, avec un message, pas dépassé)
async function afficherInfoClient() {
  try {
    const { data } = await db().from('infos_boutique').select('*').eq('boutique', props.boutique);
    const r = (data || [])[0];
    const visible = r && r.actif && (r.message || '').trim() && (!r.jusqu_au || r.jusqu_au >= dateLocaleCasino());
    info.value = visible ? { type: ['info', 'ouvert', 'ferme'].includes(r.type) ? r.type : 'info', lignes: String(r.message).split('\n') } : null;
  } catch (e) {}
}
const ICONES_INFO = { info: 'ℹ️', ouvert: '✅' }; // « fermé » n'a pas d'icône (comme avant)

// ---------- Produits et quantités ----------
async function chargerProduits() {
  const [{ data, error }, sec, hab] = await Promise.all([
    db().from('produits_' + props.boutique).select('*').eq('actif', true).order('ordre', { ascending: true }).order('nom', { ascending: true }),
    db().from('sections_boutique').select('section, masquee').eq('boutique', props.boutique).then(r => r, () => ({ data: [] })),
    rpc('mes_habitudes', { p_code: code }).then(r => r, () => ({ data: [] })),
  ]);
  if (error) { etatProduits.value = 'erreur'; return; }
  // Sections saisonnières masquées par la boulangerie : leurs produits ne s'affichent pas (sans être supprimés)
  const masquees = (sec.data || []).filter(x => x.masquee).map(x => x.section);
  // Nombre de jours où chaque produit a été commandé ces 60 derniers jours
  habitudes.value = Object.fromEntries((hab.data || []).map(h => [sansAccentC(h.produit), Number(h.jours) || 0]));
  // Les produits saisonniers passent en premier, dans l'ordre des sections
  const rang = (p) => { const r = ORDRE_SECTIONS.indexOf(p.section); return r < 0 ? 99 : r; };
  produits.value = (data || []).filter(p => !masquees.includes(p.section)).sort((a, b) => rang(a) - rang(b));
  quantites.value = produits.value.map(() => 0);
  etatProduits.value = 'pret';
}

// Produits habituels : ceux qu'il commande le plus souvent, affichés tout en haut
const habitudes = ref({});
const sansAccentC = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
// Score d'un produit : jours de commande du produit, et pour une carte à choix, de tous ses choix (et de l'ancien nom)
function scoreDe(i) {
  const p = produits.value[i];
  if (!p.groupe) return habitudes.value[sansAccentC(p.nom)] || 0;
  let s = habitudes.value[sansAccentC(p.groupe)] || 0;
  produits.value.forEach(x => { if (x.groupe === p.groupe) s += habitudes.value[sansAccentC(x.nom)] || 0; });
  return s;
}

// Sections affichées : ses habituels, les saisons (s'il y a des produits), puis le reste
const ORDRE_SECTIONS = ['fetes', 'epiphanie'];
const TITRES_SECTIONS = { fetes: 'Fêtes de fin d\'année', epiphanie: 'Épiphanie' };
const sections = computed(() => {
  const idx = produits.value.map((p, i) => i);
  const saisons = ORDRE_SECTIONS
    .map(cle => ({ cle, titre: TITRES_SECTIONS[cle], indices: idx.filter(i => produits.value[i].section === cle) }))
    .filter(sec => sec.indices.length);
  let reste = idx.filter(i => !ORDRE_SECTIONS.includes(produits.value[i].section));
  // Habituels : commandés au moins 3 jours et au moins 20 % aussi souvent que son produit le plus commandé
  const scores = Object.fromEntries(reste.map(i => [i, scoreDe(i)]));
  const max = Math.max(0, ...Object.values(scores));
  const seuil = Math.max(3, max * 0.2);
  const habituels = reste.filter(i => scores[i] >= seuil).sort((a, b) => scores[b] - scores[a] || a - b);
  if (habituels.length) reste = reste.filter(i => scores[i] < seuil);
  const debut = habituels.length ? [{ cle: 'habituels', titre: 'Vos produits habituels', indices: habituels }] : [];
  const fin = (reste.length || !habituels.length) ? [{ cle: 'tous', titre: habituels.length ? 'Autres produits' : (saisons.length ? 'Tous les jours' : 'Nos produits'), indices: reste }] : [];
  return [...debut, ...saisons, ...fin];
});
// Cartes d'une section : un produit seul, ou une carte commune pour les produits d'un même groupe
// (ex. « Galettes des rois » avec les tailles 4 pers et 6 pers, chacune avec sa quantité)
function cartesDe(sec) {
  const cartes = [], vus = {};
  sec.indices.forEach(i => {
    const g = produits.value[i].groupe;
    if (!g) { cartes.push({ cle: 'p' + i, i }); return; }
    if (vus[g]) { vus[g].indices.push(i); return; }
    vus[g] = { cle: 'g' + g, groupe: g, indices: [i] };
    cartes.push(vus[g]);
  });
  return cartes;
}
// Tailles cochées dans une carte commune (une taille cochée montre sa quantité)
const tailleCochee = ref({});
const estCochee = (i) => !!tailleCochee.value[i] || quantites.value[i] > 0;
function cocherTaille(i) {
  if (estCochee(i)) { tailleCochee.value[i] = false; quantites.value[i] = 0; afficherQte(i); majBouton(); return; }
  if (tropTot(produits.value[i])) { changerQte(i, 1); return; }   // affiche le message « à partir du … »
  tailleCochee.value[i] = true;
  changerQte(i, 1);
}

// Nombre de produits choisis dans une section (affiché sur la ligne repliée)
const choisisDans = (sec) => sec.indices.filter(i => quantites.value[i] > 0).length;
const limiteProduit = (i) => produits.value[i].quantite_max || 999;
const apres8h = computed(() => estCasino && heure.value > '08:00');
const cache = (p) => (painEnPlus.value && !painEnPlus.value.produits_jour_meme.includes(p.nom)) || (apres8h.value && !dispoApres8h(p));
const total = computed(() => quantites.value.reduce((a, b) => a + b, 0));
const texteBouton = computed(() => {
  if (envoi.value) return 'Envoi…';
  if (jourClos.value) return 'Commandes closes pour ce jour';
  if (total.value === 0) return 'Choisis tes produits';
  return (apres8h.value || painEnPlus.value ? 'Envoyer la demande' : 'Valider la commande') + ' (' + total.value + ' pièce' + (total.value > 1 ? 's' : '') + ')';
});

// La case montre toujours la quantité retenue (sauf pendant la frappe)
const afficherQte = (i) => { if (champsQte[i]) champsQte[i].value = quantites.value[i]; };

function saisirQte(i, valeur) {
  if (tropTot(produits.value[i])) { quantites.value[i] = 0; afficherQte(i); changerQte(i, 1); return; }
  const n = parseInt(String(valeur).replace(/\s/g, '').replace(',', '.'), 10);
  quantites.value[i] = isNaN(n) ? 0 : Math.max(0, Math.min(limiteProduit(i), n));
  if (!isNaN(n) && n > limiteProduit(i)) { afficherQte(i); toast('Maximum ' + limiteProduit(i) + ' pour ce produit', '#A8135E'); }
  majBouton();
}

function changerQte(i, delta) {
  if (delta > 0 && tropTot(produits.value[i])) {
    toast(produits.value[i].nom + ' : possible seulement à partir du ' + jjmm(premierJour(produits.value[i])), '#A8135E');
    return;
  }
  const voulu = quantites.value[i] + delta;
  if (voulu > limiteProduit(i)) toast('Maximum ' + limiteProduit(i) + ' pour ce produit', '#A8135E');
  quantites.value[i] = Math.max(0, Math.min(limiteProduit(i), voulu));
  afficherQte(i);
  majBouton();
}

// Après 8h (Casino) : les produits non disponibles sont cachés et remis à 0
// En changeant de jour (ex. pain en plus le 24), les produits non disponibles repassent à 0
watch(dateLivraison, () => majBouton());
function majBouton() {
  produits.value.forEach((p, i) => {
    if ((cache(p) || tropTot(p)) && quantites.value[i] > 0) { quantites.value[i] = 0; afficherQte(i); }
  });
}

// Premier jour possible pour un produit : disponible à partir d'une date (ex. galettes : 3 janvier)
// et/ou à commander quelques jours à l'avance (ex. 2 jours)
const avecDelai = (p) => {
  if (!p.delai_jours) return null;
  const d = new Date(dateLocaleCasino() + 'T12:00:00'); d.setDate(d.getDate() + p.delai_jours);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
const premierJour = (p) => [avecDelai(p), p.dispo_debut || null].filter(Boolean).sort().pop() || null;
// Phrase affichée sous le produit
function texteDelai(p) {
  const morceaux = [];
  if (p.dispo_debut && p.dispo_debut > dateLocaleCasino()) morceaux.push('Disponible à partir du ' + jjmm(p.dispo_debut));
  if (p.delai_jours) morceaux.push('À commander ' + p.delai_jours + ' jours à l\'avance');
  return morceaux.join(' · ');
}
// Le jour choisi est trop proche pour ce produit
const tropTot = (p) => !!premierJour(p) && !!dateLivraison.value && dateLivraison.value < premierJour(p);
const jjmm = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);

const validerCommande = unSeulAppui(async function() {
  if (!dateLivraison.value) { toast('Choisis une date', '#B00020'); return; }
  if (jourClos.value) { toast('Les commandes pour le ' + jourLongTexte(jourClos.value.date_retrait) + ' sont closes.', '#B00020'); return; }
  const lignes = produits.value.map((p, i) => ({ produit: p.nom, quantite: quantites.value[i] })).filter(l => l.quantite > 0);
  if (lignes.length === 0) return;
  envoi.value = true;
  const h = estCasino ? heure.value : (heure.value || '08:00');
  const { data: resultat, error } = await rpc('commander', { p_code: code, p_date: dateLivraison.value, p_heure: h, p_lignes: lignes });
  envoi.value = false;
  if (error) {
    if ((error.message || '').includes('Code invalide')) { ecrireCode(null); location.reload(); return; }
    toast(error.message, '#B00020'); majBouton(); return;
  }
  quantites.value = produits.value.map(() => 0);
  produits.value.forEach((p, i) => afficherQte(i));
  majBouton();
  toast(estCasino && resultat === 'demande' ? '⏳ Demande envoyée : la boulangerie te confirme le retrait.' : '✅ Commande envoyée, merci !');
  chargerMesCommandes();
});

// ---------- Mes commandes à venir ----------
const quand = (d, h) => {
  const [an, mo, jo] = d.split('-').map(Number);
  return new Date(an, mo - 1, jo).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + h.replace(':', 'h');
};

async function chargerMesCommandes() {
  const { data, error } = await rpc('mes_commandes', { p_code: code });
  if (error) { commandes.value = { etat: 'erreur' }; return; }
  // Casino seulement : les demandes après 8h, en attente ou refusées
  const demandes = estCasino ? (await rpc('mes_demandes', { p_code: code })).data : [];
  if ((!data || data.length === 0) && (!demandes || demandes.length === 0)) { commandes.value = { etat: 'vide' }; return; }
  const groupes = {};
  (data || []).forEach(l => { (groupes[l.date_retrait + '|' + l.heure_retrait] ??= []).push(l); });
  commandes.value = {
    etat: 'pret',
    demandes: demandes || [],
    groupes: Object.keys(groupes).sort().map(cle => {
      const [d, h] = cle.split('|');
      const lignes = groupes[cle];
      return { cle, d, h, titre: quand(d, h), lignes, annulable: lignes.every(l => l.statut === 'a_faire'), pret: lignes.some(l => l.statut === 'pret') };
    })
  };
}

async function annulerDemande(id) {
  if (!(await demanderConfirmation('Annuler cette demande ?'))) return;
  const { error } = await rpc('annuler_demande', { p_code: code, p_id: id });
  if (error) { toast('Erreur : ' + error.message, '#B00020'); return; }
  chargerMesCommandes();
}

async function annulerJour(date, h) {
  if (!(await demanderConfirmation('Annuler cette commande ?'))) return;
  const { error } = await rpc('annuler', { p_code: code, p_date: date, p_heure: h });
  if (error) { toast('Erreur : ' + error.message, '#B00020'); return; }
  toast('Commande annulée');
  chargerMesCommandes();
}

// ---------- Facture du mois ----------
async function chargerFacture() {
  if (!mois.value) { facture.value = { etat: '' }; return; }
  facture.value = { etat: 'chargement' };
  const { data, error } = await rpc('ma_facture', { p_code: code, p_mois: mois.value });
  if (error) { facture.value = { etat: 'erreur' }; return; }
  const lignes = data || [];
  if (lignes.length === 0) { facture.value = { etat: 'vide' }; return; }
  const totaux = {}, parJour = {};
  lignes.forEach(l => {
    totaux[l.produit] = (totaux[l.produit] || 0) + Number(l.quantite);
    (parJour[l.date_retrait] ??= []).push(l);
  });
  const totalPieces = Object.values(totaux).reduce((a, b) => a + b, 0);
  facture.value = {
    etat: 'pret', lignes, totalPieces,
    totaux: Object.keys(totaux).sort().map(p => echapper(p) + ' × ' + totaux[p]),
    jours: Object.keys(parJour).sort().map(d => ({
      d,
      jour: new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }),
      lignes: parJour[d].map(l => echapper(l.produit) + ' × ' + Number(l.quantite))
    }))
  };
}

function telechargerFacture() {
  const lignes = facture.value.lignes.map(l => [l.date_retrait.split('-').reverse().join('/'), l.produit, Number(l.quantite)]);
  telechargerPDF('facture_' + props.boutique + '_' + mois.value, estCasino ? 'Facture Casino' : "Facture L'Escale",
    ['Date', 'Produit', 'Quantité'], lignes, ['Mois : ' + mois.value.split('-').reverse().join('/')]);
}

onMounted(() => { document.addEventListener('keydown', toucheEntree); demarrer(); });
onUnmounted(() => { document.removeEventListener('keydown', toucheEntree); clearInterval(horloge); });
</script>

<template>
  <div v-show="ecran === 'acces'" id="acces">
    <h2 style="margin-top:0;">Bienvenue <Icone e="👋" /></h2>
    <p>Entre ton code pour passer commande.</p>
    <input v-model="saisieCode" type="password" inputmode="numeric" autocomplete="off" placeholder="Code">
    <div id="erreur-code">{{ erreurCode }}</div>
    <button class="btn" @click="validerCode">Entrer</button>
  </div>

  <main v-show="ecran === 'boutique'">
    <div>
      <div v-if="info" class="bandeau-info" :class="info.type">
        <span class="pic"><Icone v-if="ICONES_INFO[info.type]" :e="ICONES_INFO[info.type]" /></span>
        <span><template v-for="(l, i) in info.lignes" :key="i"><br v-if="i">{{ l }}</template></span>
      </div>
    </div>
    <!-- Jours particuliers : date limite et compte à rebours -->
    <div v-for="d in limitesOuvertes" :key="d.date_retrait" class="bandeau-limite">
      <div class="bl-texte">
        <b>Commandes du {{ jourLongTexte(d.date_retrait) }}</b>
        <span>À passer avant le {{ limiteTexte(d.limite) }}</span>
      </div>
      <div class="bl-compte" aria-live="off"><small>Il reste</small>{{ compteARebours(d.limite) }}</div>
    </div>

    <!-- Chaque section est une ligne qui se déplie ; les produits du quotidien sont ouverts d'office -->
    <details v-for="(sec, k) in sections" :key="sec.cle" class="section-produits" :open="sec.cle === 'tous' || sec.cle === 'habituels'" :style="k === 0 ? 'margin-top:0;' : ''">
      <summary :class="{ 'titre-saison': sec.cle !== 'tous', ['titre-' + sec.cle]: true }">
        <span class="nom-section">{{ sec.titre }}</span>
        <span class="compte-section">{{ choisisDans(sec) ? choisisDans(sec) + ' choisi' + (choisisDans(sec) > 1 ? 's' : '') : sec.indices.length + ' produit' + (sec.indices.length > 1 ? 's' : '') }}</span>
      </summary>
      <div class="grille">
        <template v-if="sec.cle === 'tous'">
          <p v-if="etatProduits === 'chargement'" class="vide">Chargement…</p>
          <p v-else-if="etatProduits === 'erreur'" class="vide">Impossible de charger les produits.</p>
          <p v-else-if="!produits.length" class="vide">Aucun produit pour le moment.</p>
        </template>
        <template v-for="c in cartesDe(sec)" :key="c.cle">
          <!-- Produit seul -->
          <template v-if="!c.groupe">
            <div v-for="i in [c.i]" v-show="!cache(produits[i])" :key="produits[i].id ?? i" class="carte" :class="{ choisi: quantites[i] > 0, 'trop-tot': tropTot(produits[i]) }">
              <div class="photo">
                <img v-if="produits[i].photo_url" :src="produits[i].photo_url" :alt="produits[i].nom" loading="lazy" :style="{ objectPosition: (produits[i].photo_x ?? 50) + '% ' + (produits[i].photo_y ?? 50) + '%' }">
                <Icone v-else e="🥖" />
              </div>
              <div class="corps">
                <div class="titre">{{ produits[i].nom }}</div>
                <div class="desc">{{ produits[i].description || '' }}<template v-if="produits[i].quantite_max"><br><small v-if="estCasino" style="opacity:.8;">Maximum {{ produits[i].quantite_max }} par créneau</small></template>
                  <small v-if="texteDelai(produits[i])" class="delai" :class="{ bloque: tropTot(produits[i]) }"><br>{{ texteDelai(produits[i]) }}<template v-if="tropTot(produits[i]) && produits[i].delai_jours && !(produits[i].dispo_debut && produits[i].dispo_debut >= premierJour(produits[i]))"> : à partir du {{ jjmm(premierJour(produits[i])) }}</template></small></div>
                <div class="qte">
                  <button aria-label="Moins" @click="changerQte(i, -1)">−</button>
                  <input :ref="el => champsQte[i] = el" class="n" type="text" inputmode="decimal" autocomplete="off" value="0" aria-label="Quantité"
                         @focus="$event.target.select()" @input="saisirQte(i, $event.target.value)" @blur="afficherQte(i)">
                  <button class="plus" aria-label="Plus" :disabled="tropTot(produits[i])" @click="changerQte(i, 1)">+</button>
                </div>
              </div>
            </div>
          </template>
          <!-- Carte commune : une photo, puis une case par taille avec sa quantité -->
          <div v-else v-show="c.indices.some(i => !cache(produits[i]))" class="carte carte-groupe" :class="{ choisi: c.indices.some(i => quantites[i] > 0), 'trop-tot': c.indices.every(i => tropTot(produits[i])) }">
            <div class="photo">
              <img v-if="produits[c.indices.find(i => produits[i].photo_url) ?? c.indices[0]].photo_url" :src="produits[c.indices.find(i => produits[i].photo_url)].photo_url" :alt="c.groupe" loading="lazy">
              <Icone v-else e="🥖" />
            </div>
            <div class="corps">
              <div class="titre">{{ c.groupe }}</div>
              <div class="desc">{{ produits[c.indices[0]].description || '' }}
                <small v-if="texteDelai(produits[c.indices[0]])" class="delai" :class="{ bloque: tropTot(produits[c.indices[0]]) }"><br>{{ texteDelai(produits[c.indices[0]]) }}</small></div>
              <div v-for="i in c.indices" v-show="!cache(produits[i])" :key="produits[i].id ?? i" class="taille">
                <button type="button" class="case-taille" role="checkbox" :aria-checked="estCochee(i)" :class="{ on: estCochee(i) }" @click="cocherTaille(i)">
                  <span class="coche-taille" aria-hidden="true"><svg v-if="estCochee(i)" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></span>
                  {{ produits[i].variante || produits[i].nom }}
                </button>
                <div v-if="estCochee(i)" class="qte">
                  <button aria-label="Moins" @click="changerQte(i, -1)">−</button>
                  <input :ref="el => champsQte[i] = el" class="n" type="text" inputmode="decimal" autocomplete="off" :value="quantites[i]" aria-label="Quantité"
                         @focus="$event.target.select()" @input="saisirQte(i, $event.target.value)" @blur="afficherQte(i)">
                  <button class="plus" aria-label="Plus" :disabled="tropTot(produits[i])" @click="changerQte(i, 1)">+</button>
                </div>
              </div>
            </div>
          </div>
        </template>
      </div>
    </details>

    <h2>Mes commandes à venir</h2>
    <div>
      <p v-if="commandes.etat === 'chargement'" class="vide">Chargement…</p>
      <p v-else-if="commandes.etat === 'erreur'" class="vide">Impossible de charger tes commandes.</p>
      <p v-else-if="commandes.etat === 'vide'" class="vide">Aucune commande à venir.</p>
      <template v-else>
        <div v-for="dm in commandes.demandes" :key="dm.id" class="cmd" :style="dm.statut === 'refusee' ? 'opacity:.85;' : ''">
          <b v-if="dm.statut === 'refusee'">{{ quand(dm.date_retrait, dm.heure_retrait) }} — <Icone e="❌" /> refusée</b>
          <b v-else>{{ quand(dm.date_retrait, dm.heure_retrait) }} — <Icone e="⏳" /> en attente de validation</b>
          <div class="detail"><template v-for="(l, j) in dm.lignes" :key="j"><br v-if="j">{{ echapper(l.quantite) }} × {{ echapper(l.produit) }}</template></div>
          <div v-if="dm.statut === 'refusee'" class="detail" style="margin-top:6px;">La boulangerie ne peut pas à cette heure : choisis un autre créneau.</div>
          <button v-if="dm.annulable !== false" @click="annulerDemande(dm.id)">{{ dm.statut === 'refusee' ? 'Supprimer' : 'Annuler la demande' }}</button>
          <p v-else class="plus-annulable">Plus annulable : appelle la boulangerie.</p>
        </div>
        <div v-for="g in commandes.groupes" :key="g.cle" class="cmd">
          <b>{{ g.titre }}<template v-if="g.pret"> — <Icone e="✅" /> prête</template></b>
          <div class="detail"><template v-for="(l, j) in g.lignes" :key="j"><br v-if="j">{{ echapper(l.quantite) }} × {{ echapper(l.produit) }}<span v-if="l.quantite_fournie === 0" class="pas-fourni"> — pas fourni, non facturé</span><span v-else-if="l.quantite_fournie != null" class="pas-fourni"> — seulement {{ l.quantite_fournie }} fourni{{ l.quantite_fournie > 1 ? 's' : '' }}</span></template></div>
          <button v-if="g.annulable && !estClos(g.d)" @click="annulerJour(g.d, g.h)">Annuler cette commande</button>
          <p v-else-if="g.annulable" class="plus-annulable">Plus annulable : appelle la boulangerie.</p>
        </div>
      </template>
    </div>

    <h2>Mes factures</h2>
    <div class="cmd">
      <label for="mois-facture" style="font-size:13px;opacity:.7;">Choisis un mois</label>
      <input id="mois-facture" v-model="mois" type="month" class="champ-mois" @change="chargerFacture">
      <div>
        <p v-if="facture.etat === 'chargement'" class="vide">Chargement…</p>
        <p v-else-if="facture.etat === 'erreur'" class="vide">Impossible de charger la facture.</p>
        <p v-else-if="facture.etat === 'vide'" class="vide">Rien à facturer sur ce mois.</p>
        <template v-else-if="facture.etat === 'pret'">
          <b>Total du mois : {{ facture.totalPieces }} pièce{{ facture.totalPieces > 1 ? 's' : '' }}</b>
          <div class="detail"><template v-for="(t, j) in facture.totaux" :key="j"><br v-if="j">{{ t }}</template></div>
          <details style="margin-top:10px;">
            <summary style="font-weight:600;cursor:pointer;">Détail jour par jour</summary>
            <div v-for="j in facture.jours" :key="j.d" class="detail" style="margin-top:8px;">
              <b style="margin:0;">{{ j.jour }}</b><template v-for="(l, k) in j.lignes" :key="k"><br v-if="k">{{ l }}</template>
            </div>
          </details>
          <button style="background:var(--surface-2, #f3ead9);color:var(--ink);" @click="telechargerFacture"><Icone e="⬇️" /> Télécharger</button>
        </template>
      </div>
    </div>
    <button class="deco" @click="deconnecter">Se déconnecter</button>
  </main>

  <div v-show="ecran === 'boutique'" class="panier">
    <div class="ligne">
      <label for="date-livraison">Pour le</label>
      <input id="date-livraison" v-model="dateLivraison" type="date" :min="dateMin">
      <label for="heure-livraison">à</label>
      <select v-if="estCasino" id="heure-livraison" v-model="heure" @change="majBouton">
        <option v-for="h in CRENEAUX" :key="h" :value="h">{{ h.replace(':', 'h') }}</option>
      </select>
      <input v-else id="heure-livraison" v-model="heure" type="time" @change="majBouton">
    </div>
    <p v-if="painEnPlus" class="info-creneau">Aujourd'hui, tu peux encore demander du pain en plus ({{ painEnPlus.produits_jour_meme.join(', ') }}) : la boulangerie te confirme.</p>
    <p v-if="jourClos" class="info-clos">Les commandes pour le {{ jourLongTexte(jourClos.date_retrait) }} sont closes depuis le {{ limiteTexte(jourClos.limite) }}. Choisis un autre jour.</p>
    <p v-if="estCasino" v-show="apres8h" class="info-creneau">Après 8h, ta demande doit être validée par la boulangerie. Seuls les baguettes, traditions et graines sont disponibles.</p>
    <button class="btn" :disabled="envoi || total === 0 || !!jourClos" @click="validerCommande">{{ texteBouton }}</button>
  </div>
  <Teleport to="body">
    <div v-if="voirVoeux && ecran === 'boutique' && !popupLimite" class="fond-popup" @click.self="fermerVoeux">
      <div class="popup-limite popup-voeux" role="dialog" aria-modal="true" aria-labelledby="titre-voeux">
        <svg class="etoiles" viewBox="0 0 120 40" aria-hidden="true">
          <path d="M60 4l3.2 9.8L73 17l-9.8 3.2L60 30l-3.2-9.8L47 17l9.8-3.2z" fill="#C9A24A"/>
          <path d="M30 14l1.8 5.2L37 21l-5.2 1.8L30 28l-1.8-5.2L23 21l5.2-1.8z" fill="#E0BE6A" opacity=".8"/>
          <path d="M90 10l1.8 5.2L97 17l-5.2 1.8L90 24l-1.8-5.2L83 17l5.2-1.8z" fill="#E0BE6A" opacity=".8"/>
          <circle cx="14" cy="26" r="2" fill="#D81B7B" opacity=".6"/><circle cx="106" cy="28" r="2" fill="#D81B7B" opacity=".6"/>
        </svg>
        <p class="annee">2027</p>
        <h3 id="titre-voeux">Bonne année !</h3>
        <p>Toute l'équipe de la Pâtisserie Daniel Desauw vous remercie pour votre confiance et vous souhaite une très belle année 2027, pleine de bonheur, de santé… et de bon pain.</p>
        <p class="signature">Hugo et toute l'équipe</p>
        <button class="btn" @click="fermerVoeux">Merci, à vous aussi !</button>
      </div>
    </div>
    <div v-if="popupLimite && ecran === 'boutique'" class="fond-popup" @click.self="popupLimite = null">
      <div class="popup-limite" role="dialog" aria-modal="true" aria-labelledby="titre-popup-limite">
        <h3 id="titre-popup-limite">Commandes du {{ jourLongTexte(popupLimite.date_retrait) }}</h3>
        <p>C'est un jour particulier à la boulangerie : passe ta commande <b>avant le {{ limiteTexte(popupLimite.limite) }}</b>. Après, on ne pourra plus la prendre.</p>
        <div class="popup-compte"><small>Il reste</small>{{ compteARebours(popupLimite.limite) }}</div>
        <button class="btn" @click="commanderPourCeJour(popupLimite)">Commander pour le {{ popupLimite.date_retrait.slice(8, 10) }}/{{ popupLimite.date_retrait.slice(5, 7) }}</button>
        <button class="plus-tard" @click="popupLimite = null">Plus tard</button>
      </div>
    </div>
  </Teleport>
  <div v-if="message" class="toast" :style="{ display: 'block', background: message.couleur }"><Icone v-if="message.icone" :e="message.icone" />{{ message.texte }}</div>
</template>

<style>
html, body, button, input, a { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
button { -webkit-user-select: none; user-select: none; }
:root { --bg: #FAF7F2; --surface: #fff; --ink: #241A14; --accent: #D81B7B; --accent-dark: #A8135E; --danger: #B00020; --success: #16803C; --radius: 18px; }
* { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
body { font-family: 'Inter', Arial, sans-serif; margin: 0; background: var(--bg); color: var(--ink); padding-bottom: 200px; }
header { background: var(--sombre, var(--sombre, var(--ink))); color: #fff; padding: 26px 20px 22px; text-align: center; }
header .sous { opacity: .7; font-size: 14px; margin: 6px 0 0; }
main { padding: 20px; max-width: 760px; margin: auto; }
h2 { font-family: 'Fraunces', serif; font-size: 20px; margin: 26px 0 12px; }

/* Produits */
.grille { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
@media (min-width: 640px) { .grille { grid-template-columns: repeat(3, 1fr); } }
.carte { background: var(--surface); border-radius: var(--radius); overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,.07); display: flex; flex-direction: column; }
.carte .photo { aspect-ratio: 4/3; background: var(--surface-2, #efe7d9); display: flex; align-items: center; justify-content: center; font-size: 42px; overflow: hidden; }
.carte .photo img { width: 100%; height: 100%; object-fit: cover; }
.carte .corps { padding: 12px 12px 14px; display: flex; flex-direction: column; gap: 6px; flex: 1; }
.carte .titre { font-weight: 600; font-size: 16px; }
.carte .desc { font-size: 13px; opacity: .65; line-height: 1.35; flex: 1; }
.carte.choisi { outline: 3px solid var(--accent); }
.qte { display: flex; align-items: center; justify-content: space-between; margin-top: 6px; }
.qte button { width: 44px; height: 44px; border-radius: 50%; border: none; background: var(--surface-2, #f1e9da); font-size: 24px; font-weight: 600; color: var(--ink); }
.qte button.plus { background: var(--accent); }
.qte button:active { transform: scale(.92); }
.qte .n { font-size: 20px; font-weight: 700; width: 64px; height: 44px; text-align: center; border: 1px solid var(--bordure, #e3dac8); border-radius: 12px; background: var(--surface, #fff); color: var(--ink); font-family: inherit; padding: 0; -moz-appearance: textfield; appearance: textfield; }

/* Panier en bas de l'écran */
.panier { position: fixed; left: 0; right: 0; bottom: 0; background: var(--surface); box-shadow: 0 -4px 18px rgba(0,0,0,.12); padding: 14px 16px 18px; z-index: 50; }
.panier .ligne { display: flex; gap: 10px; align-items: center; max-width: 760px; margin: auto; }
.panier label { font-size: 13px; opacity: .7; }
.panier select, .panier input[type=time] { padding: 12px 8px; font-size: 16px; border-radius: 12px; border: 1px solid var(--bordure, #ddd); font-family: inherit; background: var(--surface, #fff); color: var(--ink); }
.panier input[type=date] { flex: 1; min-width: 0; padding: 12px; font-size: 16px; border-radius: 12px; border: 1px solid var(--bordure, #ddd); font-family: inherit; }
.info-creneau { max-width: 760px; margin: 8px auto 0; font-size: 13px; color: var(--accent-dark); font-weight: 600; }
.btn { width: 100%; max-width: 760px; display: block; margin: 10px auto 0; border: none; background: var(--accent); color: var(--ink); padding: 16px; border-radius: 14px; font-size: 18px; font-weight: 700; font-family: inherit; }
.btn:disabled { opacity: .4; }

/* Commandes et factures */
.cmd { background: var(--surface); border-radius: 14px; padding: 14px; margin-bottom: 10px; box-shadow: 0 2px 8px rgba(0,0,0,.05); }
.cmd b { display: block; margin-bottom: 4px; }
.cmd b::first-letter { text-transform: uppercase; }
.cmd .detail { font-size: 14px; opacity: .75; }
.cmd button { margin-top: 10px; border: none; background: var(--rouge-clair, #fbe9ec); color: var(--danger); padding: 10px 14px; border-radius: 10px; font-weight: 600; font-size: 14px; }
.champ-mois { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; margin: 4px 0 10px; box-sizing: border-box; }
.vide { opacity: .55; }

/* Écran du code */
#acces { max-width: 380px; margin: 60px auto; padding: 0 24px; text-align: center; }
#acces input { width: 100%; padding: 16px; font-size: 22px; text-align: center; border-radius: 14px; border: 1px solid var(--bordure, #ddd); margin: 14px 0; letter-spacing: 3px; }
#erreur-code { color: var(--danger); min-height: 22px; font-size: 14px; }
.toast { position: fixed; top: 16px; left: 16px; right: 16px; background: var(--success); color: #fff; padding: 16px; border-radius: 14px; text-align: center; font-weight: 600; z-index: 100; display: none; }
.deco { background: none; border: none; color: var(--ink); opacity: .5; font-size: 13px; text-decoration: underline; margin: 30px auto 0; display: block; }

/* Bandeau d'information (repris de info-boutique.js) */
.bandeau-info { display: flex; gap: 12px; align-items: flex-start; border-radius: 14px; padding: 14px 16px; margin: 0 0 16px; font-size: 16px; line-height: 1.35; font-weight: 600; }
.bandeau-info .pic { flex: 0 0 auto; font-size: 20px; line-height: 1.2; }
.bandeau-info.info { background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #8C1250); }
.bandeau-info.ouvert { background: var(--vert-clair, #DFF3E4); color: var(--vert-texte, #14602F); }
.bandeau-info.ferme { background: var(--rouge-clair, #FDE3E3); color: var(--rouge-texte, #9B1C1C); }
/* Sections saisonnières : fin d'année (flocon), Épiphanie (couronne) */
.titre-habituels::before { -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z'/%3E%3C/svg%3E") center / contain no-repeat; }
.titre-saison { color: var(--accent-texte, #A8135E); }
.titre-saison::before { content: ''; width: 22px; height: 22px; flex: none; background: currentColor; }
.titre-fetes::before { -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 2v20M4.9 6.5l14.2 11M19.1 6.5 4.9 17.5M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 2v20M4.9 6.5l14.2 11M19.1 6.5 4.9 17.5M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5'/%3E%3C/svg%3E") center / contain no-repeat; }
.titre-epiphanie::before { -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z'/%3E%3C/svg%3E") center / contain no-repeat; }
/* Lignes qui se déplient */
.section-produits { margin: 14px 0; border-radius: var(--radius); background: var(--surface, #fff); box-shadow: 0 2px 10px rgba(0,0,0,.07); }
.section-produits > summary { list-style: none; display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 0 18px; cursor: pointer; font-family: 'Fraunces', serif; font-size: 20px; font-weight: 600; }
.section-produits > summary::-webkit-details-marker { display: none; }
.section-produits > summary .nom-section { flex: 1; }
.section-produits > summary .compte-section { font: 600 13px 'Inter', sans-serif; color: var(--texte-2, #6B5B52); }
.section-produits > summary::after { content: '⌄'; font: 400 22px 'Inter', sans-serif; color: var(--texte-2, #6B5B52); transition: transform .2s; }
.section-produits[open] > summary::after { transform: rotate(180deg); }
.section-produits > .grille { padding: 0 14px 14px; }
@media (prefers-reduced-motion: reduce) { .section-produits > summary::after { transition: none; } }
/* Jours particuliers : bandeau avec compte à rebours, message « clos », pop-up */
.bandeau-limite { display: flex; align-items: center; gap: 12px; margin: 0 0 14px; padding: 14px 16px; border-radius: var(--radius); background: var(--sombre, #241A14); color: #F7F2EC; }
.bandeau-limite .bl-texte { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 14px; }
.bandeau-limite .bl-texte b { font-size: 16px; }
.bandeau-limite .bl-texte b::first-letter, .popup-limite h3::first-letter { text-transform: uppercase; }
.bandeau-limite .bl-compte { text-align: right; font: 700 17px 'Inter', sans-serif; color: #FF8AC4; font-variant-numeric: tabular-nums; white-space: nowrap; }
.bandeau-limite .bl-compte small, .popup-compte small { display: block; font-size: 11px; font-weight: 600; color: inherit; opacity: .75; text-transform: uppercase; letter-spacing: .05em; }
.pas-fourni { font-weight: 700; color: var(--rouge-texte, #B00020); }
.delai { font-weight: 600; color: var(--texte-2, #6B5B52); }
.delai.bloque { color: var(--rouge-texte, #B00020); }
.carte.trop-tot .photo, .carte.trop-tot .qte { opacity: .45; }
.carte-groupe .taille { border-top: 1px solid var(--bordure, #f0e9e0); padding-top: 8px; }
.case-taille { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0; border: none; background: none; color: var(--texte, #241A14); font: 600 15px 'Inter', sans-serif; text-align: left; cursor: pointer; }
.coche-taille { width: 24px; height: 24px; flex: none; border-radius: 7px; border: 2px solid var(--bordure, #cfc4b8); display: flex; align-items: center; justify-content: center; }
.case-taille.on .coche-taille { background: var(--accent); border-color: var(--accent); }
.carte-groupe .qte { margin-top: 2px; }
.plus-annulable { margin: 8px 0 0; font-size: 13px; font-weight: 600; color: var(--texte-2, #6B5B52); }
.info-clos { max-width: 760px; margin: 8px auto 0; font-size: 13px; font-weight: 600; color: var(--rouge-texte, #B00020); }
.fond-popup { position: fixed; inset: 0; z-index: 200; background: rgba(20,12,8,.55); display: flex; align-items: flex-end; justify-content: center; padding: 16px; }
.popup-limite { width: 100%; max-width: 440px; background: var(--surface, #fff); color: var(--texte, #241A14); border-radius: 24px; padding: 24px 22px calc(18px + env(safe-area-inset-bottom)); box-shadow: 0 20px 50px rgba(0,0,0,.3); animation: monte .3s cubic-bezier(.2,.8,.2,1); }
@media (min-width: 600px) { .fond-popup { align-items: center; } }
.popup-limite h3 { margin: 0 0 8px; font-family: 'Fraunces', serif; font-size: 22px; }
.popup-limite p { margin: 0 0 16px; font-size: 15px; line-height: 1.45; color: var(--texte-2, #6B5B52); }
.popup-limite p b { color: var(--texte, #241A14); }
.popup-compte { text-align: center; margin: 0 0 18px; padding: 14px; border-radius: 16px; background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #A8135E); font: 700 28px 'Inter', sans-serif; font-variant-numeric: tabular-nums; }
.popup-limite .btn { width: 100%; }
.popup-limite .plus-tard { display: block; width: 100%; min-height: 48px; margin-top: 6px; border: none; background: none; color: var(--texte-2, #6B5B52); font: 600 15px 'Inter', sans-serif; cursor: pointer; }
.popup-voeux { text-align: center; }
.popup-voeux .etoiles { display: block; width: 120px; height: 40px; margin: 0 auto 4px; }
.popup-voeux .annee { margin: 0; font: 600 44px/1 'Fraunces', serif; letter-spacing: -0.02em; color: #B8902F; }
.popup-voeux h3 { font-size: 26px; margin: 6px 0 12px; }
.popup-voeux .signature { font-family: 'Fraunces', serif; font-style: italic; color: var(--texte, #241A14); margin-bottom: 18px; }
@keyframes monte { from { transform: translateY(30px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .popup-limite { animation: none; } }
</style>
