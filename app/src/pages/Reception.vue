<!-- Traçabilité : réception des marchandises (DLC / DDM), lots utilisés, lecture de l'étiquette en photo -->
<script setup>
import { avertir } from '@/lib/notif.js';
import { telechargerPDF } from '@/lib/pdf.js';
import { estApprenti } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, reactive, computed, onMounted } from 'vue';
import { db, dateLocale, dateFr } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object, atelier: String });

// Réservé au chef, à Mathieu et aux apprentis
const nomProfil = (props.profil?.nom || '').trim().toLowerCase();
const autorise = props.profil?.role === 'chef' || nomProfil === 'mathieu' || estApprenti(props.profil);

const normLot = (l) => String(l || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const joursEntre = (d) => Math.round((new Date(d + 'T12:00:00') - new Date(dateLocale() + 'T12:00:00')) / 86400000);

// ---------- Lecture de l'étiquette (texte -> produit / lot / DLC) ----------
const MOIS = { janv: 1, jan: 1, janvier: 1, fevr: 2, fev: 2, feb: 2, fevrier: 2, mars: 3, mar: 3, avr: 4, apr: 4, avril: 4, mai: 5, may: 5, juin: 6, jun: 6, juil: 7, jul: 7, juillet: 7, aout: 8, aug: 8, sept: 9, sep: 9, septembre: 9, oct: 10, octobre: 10, nov: 11, novembre: 11, dec: 12, decembre: 12 };
function dateValide(j, m, a) {
  if (a < 100) a += 2000;
  if (m < 1 || m > 12 || j < 1 || j > 31 || a < 2020 || a > 2100) return null;
  const d = new Date(a, m - 1, j);
  if (d.getMonth() !== m - 1) return null;
  return a + '-' + String(m).padStart(2, '0') + '-' + String(j).padStart(2, '0');
}
// Toutes les dates trouvées dans le texte (12/03/2027, 12 mars 2027, 03/2027, 12/03…)
function datesDuTexte(t) {
  const trouvees = [];
  const sans = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const texte = t.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0');
  let m;
  const re1 = /(\d{1,2})\s*[\/.\-\s]\s*(\d{1,2})\s*[\/.\-\s]\s*(\d{4}|\d{2})(?!\d)/g;
  while ((m = re1.exec(texte))) { const d = dateValide(+m[1], +m[2], +m[3]); if (d) trouvees.push({ d, pos: m.index }); }
  const re2 = /(\d{1,2})\s*[\/.\-\s]?\s*([A-Za-zéûÉ]{3,9})\.?\s*[\/.\-\s]?\s*(\d{4}|\d{2})(?!\d)/g;
  while ((m = re2.exec(texte))) { const mo = MOIS[sans(m[2])]; if (mo) { const d = dateValide(+m[1], mo, +m[3]); if (d) trouvees.push({ d, pos: m.index }); } }
  const re4 = /(?<![\d\/.\-])(\d{1,2})\s*[\/.\-]\s*(\d{4})(?![\d\/.\-])/g;
  while ((m = re4.exec(texte))) { const mo = +m[1], an = +m[2]; if (mo >= 1 && mo <= 12 && an >= 2020 && an <= 2100) { const dernier = new Date(an, mo, 0).getDate(); const d = dateValide(dernier, mo, an); if (d) trouvees.push({ d, pos: m.index }); } }
  const re3 = /(?<![\d\/.\-])(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?![\d\/.\-])/g;
  const annee = new Date().getFullYear();
  while ((m = re3.exec(texte))) {
    let d = dateValide(+m[1], +m[2], annee);
    if (d && d < dateLocale()) d = dateValide(+m[1], +m[2], annee + 1);
    if (d) trouvees.push({ d, pos: m.index });
  }
  return trouvees;
}
// Lecture de secours (texte brut du téléphone) : devine produit, lot, date
function lireTexteEtiquette(texte) {
  const t = String(texte || '').replace(/\r/g, '');
  const res = { produit: '', lot: '', dlc: '', type: 'DLC' };
  // Lot
  const ml = t.match(/(?:n[°o]?\s*(?:de\s*)?lot|lot|batch|l\s*:)\s*[:#.\-]?\s*([A-Z0-9][A-Z0-9\-\/.]{2,20})/i);
  if (ml) res.lot = ml[1].replace(/[.\-\/]+$/, '').toUpperCase();
  // DLC : de préférence la date juste après un mot-clé
  const dates = datesDuTexte(t);
  const cles = /(dlc|dluo|ddm|a\s*consommer|à\s*consommer|jusqu|avant\s*le|use\s*by|best\s*before|exp(?:iry|\.|\s)|p[ée]remption|dlv)/ig;
  let km, meilleure = null;
  while ((km = cles.exec(t))) {
    const apres = dates.filter(x => x.pos >= km.index && x.pos - km.index < 70).sort((a, b) => a.pos - b.pos)[0];
    if (apres) { meilleure = apres.d; break; }
  }
  if (!meilleure && dates.length) meilleure = dates.map(x => x.d).sort().pop();
  res.dlc = meilleure || '';
  res.type = /(ddm|dluo|de\s*pr[ée]f[ée]rence|best\s*before)/i.test(t) ? 'DDM' : 'DLC';
  // Produit : première ligne "propre" qui n'est pas une mention technique
  const exclure = /(lot|dlc|dluo|ddm|date|poids|net|kg|\bg\b|www|tel|t[ée]l|fabriqu|origine|conserv|ean|ingr[ée]dient|valeurs|nutri|adresse|france|produit de|consommer|tva|prix)/i;
  const lignes = t.split('\n').map(x => x.replace(/[^A-Za-zÀ-ÿ0-9' \-]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const cand = lignes.filter(x => x.length >= 4 && x.length <= 40 && !exclure.test(x) && (x.match(/[A-Za-zÀ-ÿ]/g) || []).length >= x.length * 0.5);
  if (cand.length) res.produit = cand[0].charAt(0).toUpperCase() + cand[0].slice(1).toLowerCase();
  return res;
}

function chargerScript(src) {
  return new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('chargement')); document.head.appendChild(s); });
}
// Photo en noir et blanc contrastée pour la lecture de secours
function preparerImage(fichier) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier); const img = new Image();
    img.onload = () => {
      const max = 1800, r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      const x = c.getContext('2d'); x.filter = 'grayscale(1) contrast(1.4)'; x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); c.toBlob(b => b ? ok(b) : ko(new Error('image')), 'image/png');
    };
    img.onerror = () => ko(new Error('image')); img.src = url;
  });
}
// Photo réduite (1280 px, JPEG) envoyée à l'IA
function imageEnBase64(fichier) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(fichier); const img = new Image();
    img.onload = () => {
      const max = 1280, r = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.72).split(',')[1]);
    };
    img.onerror = () => ko(new Error('image')); img.src = url;
  });
}
// Lecture par l'IA (fiable) ; renvoie null si indisponible
let erreurIA = '';
function avecDelai(p, ms) { return Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error('delai')), ms))]); }
async function lireParIA(fichier) {
  erreurIA = '';
  try {
    const image = await imageEnBase64(fichier);
    const { data, error } = await avecDelai(db().functions.invoke('lire-etiquette-ts', { body: { image, mime: 'image/jpeg' } }), 60000);
    if (error) {
      let detail = '';
      try { const j = await error.context.json(); detail = j.erreur || ''; } catch (e) {}
      erreurIA = detail || ((error.context && error.context.status) ? 'erreur ' + error.context.status : (error.message || 'erreur')); return null;
    }
    if (!data || data.erreur) { erreurIA = (data && data.erreur) || 'réponse vide'; return null; }
    return { produit: data.produit || '', lot: (data.lot || '').toUpperCase(), dlc: data.date || '', type: data.type === 'DDM' ? 'DDM' : 'DLC' };
  } catch (e) { erreurIA = e.message === 'delai' ? 'trop long' : (e.message || 'erreur'); return null; }
}

// ---------- Scan ----------
const modeScan = ref('utilisation');
const etatScan = reactive({ couleur: '', icone: '', texte: '' });
const alerteLot = ref(null);   // lot rescanné déjà en stock : { r, nb, enReception }
const photoEtiquette = ref(null);
const util = reactive({ produit: '', lot: '', date: '' });
const nouvelle = reactive({ produit: '', lot: '', type: 'DLC', dlc: '', dateReception: dateLocale() });

function ecrireEtat(icone, texte) { etatScan.icone = icone; etatScan.texte = texte; }

async function lireEtiquette(e) {
  const input = e.target;
  const f = input.files && input.files[0]; input.value = '';
  if (!f) return;
  alerteLot.value = null;
  etatScan.couleur = ''; ecrireEtat('⏳', 'Lecture de l\'étiquette...');
  try {
    let lu = await lireParIA(f);
    if (!lu) {
      // secours : lecture gratuite sur le téléphone (moins fiable)
      ecrireEtat('⏳', 'Lecture IA indisponible (' + erreurIA + '), lecture de secours...');
      if (!window.Tesseract) await avecDelai(chargerScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'), 20000);
      const image = await preparerImage(f);
      const r = await avecDelai(window.Tesseract.recognize(image, 'fra+eng', {}), 40000);
      lu = lireTexteEtiquette(r.data.text);
    }
    if (modeScan.value === 'utilisation') {
      // le lot déjà connu donne le bon nom de produit
      const connu = lu.lot && derniereListeReceptions.value.find(x => normLot(x.numero_lot) === normLot(lu.lot));
      util.produit = connu ? connu.produit : lu.produit;
      util.lot = lu.lot;
      util.date = lu.dlc || '';
      etatScan.couleur = lu.lot ? '#2E7D32' : '#B00020';
      if (lu.lot) ecrireEtat('✅', 'Lot lu : ' + lu.lot + '. Vérifie, puis note l\'utilisation.');
      else ecrireEtat('', 'Je n\'ai pas pu lire le lot' + (erreurIA ? ' (IA : ' + erreurIA + ')' : '') + '. Tape-le à la main ou reprends la photo.');
      return;
    }
    if (lu.produit) nouvelle.produit = lu.produit;
    if (lu.lot) nouvelle.lot = lu.lot;
    if (lu.dlc) nouvelle.dlc = lu.dlc;
    nouvelle.type = lu.type;
    const trouve = [lu.produit && 'produit', lu.lot && 'lot', lu.dlc && (lu.type === 'DDM' ? 'DDM' : 'DLC')].filter(Boolean);
    etatScan.couleur = trouve.length ? '#2E7D32' : '#B00020';
    if (trouve.length) ecrireEtat('✅', 'Lu : ' + trouve.join(', ') + '. Vérifie bien avant d\'enregistrer.');
    else ecrireEtat('', 'Je n\'ai rien pu lire' + (erreurIA ? ' (IA : ' + erreurIA + ')' : '') + '. Reprends la photo plus près, bien à plat, ou remplis à la main.');
    verifierDejaEnStock(lu.lot);
  } catch (err) {
    etatScan.couleur = '#B00020';
    ecrireEtat('', 'La lecture n\'a pas marché' + (erreurIA ? ' (IA : ' + erreurIA + ')' : '') + '. Remplis à la main ou réessaie.');
  }
}

// Rescan d'un lot déjà en stock = proposer « Utilisé »
function verifierDejaEnStock(lot) {
  alerteLot.value = null;
  const n = normLot(lot); if (!n) return;
  const trouve = enStock.value.filter(r => normLot(r.numero_lot) === n);
  if (!trouve.length) return;
  // en réception : un même lot peut arriver en plusieurs exemplaires, on ne propose pas « utilisé »
  alerteLot.value = { r: trouve[0], nb: trouve.length, enReception: modeScan.value === 'reception' };
}

// ---------- Mode « J'utilise un sac » ----------
function choisirMode(m) {
  modeScan.value = m;
  alerteLot.value = null; etatScan.texte = ''; etatScan.icone = '';
}
const enregistrerUtilisation = unSeulAppui(async function(produit, lot, dateLimite) {
  try {
    const { data: deja } = await db().from('utilisations_lot').select('produit').eq('numero_lot', lot).order('created_at', { ascending: false }).limit(1);
    if (deja && deja[0] && deja[0].produit) produit = deja[0].produit;
  } catch (e) {}
  const { error } = await db().from('utilisations_lot').insert([{ produit, numero_lot: lot, date_limite: dateLimite || null, date_utilisation: dateLocale(), utilise_par: props.profil ? props.profil.nom : null }]);
  if (error) { avertir('Erreur : ' + error.message); return false; }
  return true;
});
async function noterUtilisation() {
  const produit = util.produit.trim(), lot = util.lot.trim();
  if (!produit || !lot) { avertir('Il faut le produit et le numéro de lot.'); return; }
  if (await enregistrerUtilisation(produit, lot, util.date)) {
    util.produit = ''; util.lot = ''; util.date = '';
    etatScan.couleur = '#2E7D32'; ecrireEtat('✅', 'Noté : ' + produit + ' · lot ' + lot);
    jourUtil.value = dateLocale(); chargerUtilisations();
  }
}
async function noterUtilisationDe(id) {
  const r = derniereListeReceptions.value.find(x => x.id === id); if (!r) return;
  if (await enregistrerUtilisation(r.produit, r.numero_lot, r.dlc)) {
    alerteLot.value = null;
    etatScan.couleur = '#2E7D32'; ecrireEtat('✅', 'Noté : ' + r.produit + ' · lot ' + r.numero_lot);
    jourUtil.value = dateLocale(); chargerUtilisations();
  }
}

// ---------- Lots utilisés (un jour choisi) ----------
const jourUtil = ref(dateLocale());
const groupesUtil = ref([]);
const etatUtil = ref({ chargement: true, erreur: '' });

async function chargerUtilisations() {
  const jour = jourUtil.value || dateLocale();
  const { data, error } = await db().from('utilisations_lot').select('*').eq('date_utilisation', jour).order('created_at', { ascending: true });
  if (error) { etatUtil.value = { chargement: false, erreur: error.message }; return; }
  etatUtil.value = { chargement: false, erreur: '' };
  // même numéro de lot = même produit : on regroupe, quel que soit le nom lu
  const g = {};
  (data || []).forEach(u => {
    const k = normLot(u.numero_lot);
    g[k] = g[k] || { lot: u.numero_lot, lots: new Set(), noms: {}, n: 0 };
    g[k].n++; g[k].lots.add(u.numero_lot); g[k].noms[u.produit] = (g[k].noms[u.produit] || 0) + 1;
  });
  groupesUtil.value = Object.values(g).map(x => ({ ...x, lots: [...x.lots], produit: Object.keys(x.noms).sort((a, b) => x.noms[b] - x.noms[a])[0] }));
}
async function renommerLot(i) {
  const x = groupesUtil.value[i]; if (!x) return;
  const nom = prompt('Nom correct du produit (tous les sacs du lot ' + x.lot + ' seront renommés) :', x.produit);
  if (!nom || !nom.trim() || nom.trim() === x.produit && Object.keys(x.noms).length === 1) return;
  const { error } = await db().from('utilisations_lot').update({ produit: nom.trim() }).in('numero_lot', x.lots);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerUtilisations();
}
async function telechargerUtilisations() {
  const depuis = new Date(); depuis.setMonth(depuis.getMonth() - 3);
  const { data, error } = await db().from('utilisations_lot').select('*').gte('date_utilisation', dateLocale(depuis)).order('date_utilisation', { ascending: false });
  if (error) { avertir('Erreur : ' + error.message); return; }
  if (!data || !data.length) { avertir('Aucune utilisation à télécharger.'); return; }
  const lignes = data.map(u => [dateFr(u.date_utilisation), u.produit, u.numero_lot, dateFr(u.date_limite), u.utilise_par || '']);
  telechargerPDF('lots_utilises_' + dateLocale(), 'Traçabilité - lots utilisés (3 mois)', ['Date d\'utilisation', 'Produit', 'Numéro de lot', 'DLC / DDM', 'Noté par'], lignes);
}

// ---------- Réceptions des 3 derniers mois ----------
const derniereListeReceptions = ref([]);
const etatReceptions = ref({ chargement: true, erreur: '' });
// En stock avec une date : triés de la plus proche à la plus lointaine
const enStock = computed(() => derniereListeReceptions.value.filter(r => r.dlc && r.statut !== 'utilise').sort((a, b) => a.dlc < b.dlc ? -1 : 1));

async function chargerReceptions() {
  const troisMoisAvant = new Date(); troisMoisAvant.setMonth(troisMoisAvant.getMonth() - 3);
  const { data, error } = await db().from('receptions').select('*').gte('date_reception', dateLocale(troisMoisAvant)).order('date_reception', { ascending: false });
  if (error) { etatReceptions.value = { chargement: false, erreur: error.message }; return; }
  etatReceptions.value = { chargement: false, erreur: '' };
  derniereListeReceptions.value = data || [];
}

// « À surveiller » : un groupe par lot + date, avec le nombre d'exemplaires
const surveillance = computed(() => {
  const groupes = [];
  enStock.value.forEach(r => {
    const k = normLot(r.numero_lot) + '|' + r.dlc + '|' + (r.type_date || '');
    let g = groupes.find(x => x.k === k);
    if (!g) { g = { k, r, n: 0 }; groupes.push(g); }
    g.n++;
  });
  return groupes.map(({ k, r, n }) => {
    const j = joursEntre(r.dlc);
    return {
      k, r, n,
      cls: j <= 0 ? 'rouge' : j <= 3 ? 'orange' : 'vert',
      txt: j < 0 ? 'Périmé' : j === 0 ? 'Aujourd\'hui' : 'J-' + j,
      bouton: r.type_date === 'DDM' ? 'Terminé' : (n > 1 ? 'Utilisé 1' : 'Utilisé')
    };
  });
});

async function marquerUtilise(id) {
  const { error } = await db().from('receptions').update({ statut: 'utilise', utilise_le: new Date().toISOString(), utilise_par: props.profil ? props.profil.nom : null }).eq('id', id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  alerteLot.value = null;
  etatScan.texte = ''; etatScan.icone = '';
  chargerReceptions();
}

function telechargerCSV() {
  if (!derniereListeReceptions.value.length) { avertir('Aucune réception à télécharger.'); return; }
  const lignes = derniereListeReceptions.value.map(r => [r.produit, r.numero_lot, dateFr(r.dlc), dateFr(r.date_reception), r.statut === 'utilise' ? 'Utilisé' : 'En stock', r.enregistre_par || '']);
  telechargerPDF('receptions_matieres_premieres_' + dateLocale(), 'Traçabilité - réceptions (3 mois)', ['Produit', 'Numéro de lot', 'DLC / DDM', 'Date de réception', 'Statut', 'Enregistré par'], lignes);
}

const enregistrement = ref(false);
const ajouterReception = unSeulAppui(async function() {
  const produit = nouvelle.produit.trim();
  const numero_lot = nouvelle.lot.trim();
  const dlc = nouvelle.dlc || null;
  const date_reception = nouvelle.dateReception || dateLocale();
  const enregistre_par = props.profil ? props.profil.nom : null;
  if (!produit || !numero_lot) { avertir('Merci de renseigner au moins le produit et le numéro de lot.'); return; }
  enregistrement.value = true;
  const { error } = await db().from('receptions').insert([{ produit, numero_lot, date_reception, dlc, type_date: nouvelle.type, statut: 'en_stock', enregistre_par }]);
  enregistrement.value = false;
  if (error) { avertir('Erreur : ' + error.message); return; }
  nouvelle.produit = ''; nouvelle.lot = ''; nouvelle.dlc = '';
  nouvelle.dateReception = dateLocale();
  ecrireEtat('✅', 'Réception enregistrée'); etatScan.couleur = '#2E7D32';
  alerteLot.value = null;
  chargerReceptions();
});

onMounted(() => {
  if (!autorise) return;
  chargerReceptions();
  chargerUtilisations();
});
</script>

<template>
  <div v-if="!autorise" class="card"><p class="empty">Cette page est réservée au chef et à Mathieu.</p></div>

  <template v-else>
    <div class="card">
      <h2>Scanner une étiquette</h2>
      <div class="modes">
        <button :class="{ sel: modeScan === 'utilisation' }" @click="choisirMode('utilisation')"><Icone e="🔧" /> J'utilise un produit<br><small style="font-weight:500;opacity:.75;font-size:12px;">suivi des lots</small></button>
        <button :class="{ sel: modeScan === 'reception' }" @click="choisirMode('reception')"><Icone e="📥" /> Je reçois<br><small style="font-weight:500;opacity:.75;font-size:12px;">alerte DLC</small></button>
      </div>
      <button class="scan-btn" @click="photoEtiquette.click()"><Icone e="📷" /> Prendre l'étiquette en photo</button>
      <input ref="photoEtiquette" type="file" accept="image/*" capture="environment" style="display:none;" @change="lireEtiquette">
      <p class="etat-scan" :style="{ color: etatScan.couleur }"><Icone v-if="etatScan.icone && etatScan.texte" :e="etatScan.icone" />{{ etatScan.icone && etatScan.texte ? ' ' : '' }}{{ etatScan.texte }}</p>
      <div>
        <div v-if="alerteLot && alerteLot.enReception" class="alerte-lot">Ce lot est déjà en stock (×{{ alerteLot.nb }}) : {{ alerteLot.r.produit }}.<br>Appuie sur « Enregistrer la réception » pour en ajouter un de plus.</div>
        <div v-else-if="alerteLot" class="alerte-lot">Ce lot est en stock{{ alerteLot.nb > 1 ? ` (×${alerteLot.nb} en stock)` : '' }} : {{ alerteLot.r.produit }} (lot {{ alerteLot.r.numero_lot }}).<br>
          <template v-if="alerteLot.r.type_date === 'DDM'">
            <button style="background:#D81B7B;color:#fff" @click="noterUtilisationDe(alerteLot.r.id)"><Icone e="📝" /> J'utilise un sac</button>
            <button style="background:var(--surface-2, #eee)" @click="marquerUtilise(alerteLot.r.id)">Plus de sac de ce lot</button>
          </template>
          <button v-else style="background:#D81B7B;color:#fff" @click="marquerUtilise(alerteLot.r.id)"><Icone e="✅" /> J'en ai utilisé 1</button>
          <button style="background:var(--surface-2, #eee)" @click="alerteLot = null">Annuler</button>
        </div>
      </div>
      <div v-show="modeScan === 'utilisation'" style="margin-top:12px;">
        <label>Produit</label><input v-model="util.produit" placeholder="ex: Farine T65">
        <label>Numéro de lot</label><input v-model="util.lot" placeholder="ex: L2456A">
        <label>DLC / DDM (facultatif)</label><input v-model="util.date" type="date">
        <button class="primary" @click="noterUtilisation"><Icone e="📝" /> Noter l'utilisation</button>
      </div>
    </div>

    <div class="card">
      <h2>Nouvelle réception</h2>
      <label>Produit</label>
      <input v-model="nouvelle.produit" placeholder="ex: Farine T65">
      <label>Numéro de lot</label>
      <input v-model="nouvelle.lot" placeholder="ex: L2456A">
      <label>Type de date</label>
      <select v-model="nouvelle.type"><option value="DLC">DLC (date limite de consommation)</option><option value="DDM">DDM (à consommer de préférence avant, ex. farine)</option></select>
      <label>Date indiquée sur l'étiquette</label>
      <input v-model="nouvelle.dlc" type="date">
      <label>Date de réception</label>
      <input v-model="nouvelle.dateReception" type="date">
      <button class="primary" :disabled="enregistrement" @click="ajouterReception">{{ enregistrement ? 'Enregistrement...' : 'Enregistrer la réception' }}</button>
    </div>

    <div class="card">
      <h2>À surveiller</h2>
      <p style="margin:0 0 6px;font-size:13px;opacity:.65;">Les produits en stock, triés par DLC. Appuie sur « Utilisé » quand il n'y en a plus (ou rescanne l'étiquette).</p>
      <div>
        <p v-if="etatReceptions.chargement || etatReceptions.erreur" class="empty">Chargement...</p>
        <p v-else-if="!surveillance.length" class="empty">Rien à surveiller pour l'instant.</p>
        <div v-for="g in surveillance" v-else :key="g.k" class="surv"><span class="jours" :class="g.cls">{{ g.txt }}</span>
          <div style="flex:1;"><strong>{{ g.r.produit }}</strong>{{ g.n > 1 ? ' ' : '' }}<span v-if="g.n > 1" class="puce">×{{ g.n }}</span><span class="puce">{{ g.r.type_date === 'DDM' ? 'DDM' : 'DLC' }}</span><br><small style="opacity:.6;">Lot {{ g.r.numero_lot }} · {{ dateFr(g.r.dlc) }}</small></div>
          <button @click="marquerUtilise(g.r.id)">{{ g.bouton }}</button></div>
      </div>
    </div>

    <div class="card">
      <h2>Lots utilisés</h2>
      <p style="margin:0 0 6px;font-size:13px;opacity:.65;">Chaque produit scanné en « J'utilise » est noté ici : tu sais quel lot a servi quel jour (pratique en cas de contrôle).</p>
      <input v-model="jourUtil" type="date" @change="chargerUtilisations">
      <div style="margin-top:8px;">
        <p v-if="etatUtil.chargement" class="empty">Chargement...</p>
        <p v-else-if="etatUtil.erreur" class="empty">Erreur : {{ etatUtil.erreur }}</p>
        <p v-else-if="!groupesUtil.length" class="empty">Aucun sac noté ce jour-là.</p>
        <div v-for="(x, i) in groupesUtil" v-else :key="i" class="surv"><span class="jours vert">{{ x.n }} sac{{ x.n > 1 ? 's' : '' }}</span><div style="flex:1;"><strong>{{ x.produit }}</strong><br><small style="opacity:.6;">Lot {{ x.lot }}</small></div><button style="background:var(--rose-clair, #FBE4F0);color:var(--accent-texte, #A8135E);border:none;border-radius:10px;padding:8px 12px;font-weight:700;" @click="renommerLot(i)"><Icone e="✏" /></button></div>
      </div>
      <button class="primary" @click="telechargerUtilisations"><Icone e="⬇" /> Télécharger les lots utilisés (3 mois)</button>
    </div>

    <div class="card">
      <h2>Réceptions des 3 derniers mois</h2>
      <div>
        <p v-if="etatReceptions.chargement" class="empty">Chargement...</p>
        <p v-else-if="etatReceptions.erreur" class="empty">Erreur : {{ etatReceptions.erreur }}</p>
        <p v-else-if="!derniereListeReceptions.length" class="empty">Aucune réception enregistrée sur les 3 derniers mois.</p>
        <div v-for="r in derniereListeReceptions" v-else :key="r.id" class="reception" :class="{ 'tag-utilise': r.statut === 'utilise' }">
          <div style="width:64px;height:64px;border-radius:10px;background:var(--surface-2, #eee);display:flex;align-items:center;justify-content:center;font-size:22px;flex-shrink:0;"><Icone e="🏷" /></div>
          <div style="flex:1;">
            <strong>{{ r.produit }}</strong><br>
            <small>Lot {{ r.numero_lot }} · reçu le {{ dateFr(r.date_reception) }}{{ r.dlc ? ' · ' + (r.type_date === 'DDM' ? 'DDM ' : 'DLC ') + dateFr(r.dlc) : '' }}<template v-if="r.statut === 'utilise'"> · <Icone e="✅" /> utilisé</template>{{ r.enregistre_par ? ' · ' + r.enregistre_par : '' }}</small>
          </div>
        </div>
      </div>
      <button class="primary" @click="telechargerCSV"><Icone e="⬇" /> Télécharger la liste (PDF)</button>
    </div>
  </template>
</template>

<style>
header { display: flex; align-items: center; justify-content: space-between; }
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
input[type="date"] { max-width: 100%; min-width: 0; box-sizing: border-box; }
button.primary { margin-top: 16px; width: 100%; border: none; background: var(--accent); color: #fff; padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.primary:active { transform: scale(0.98); }
button.primary:disabled { opacity: .5; }
.reception { display: flex; gap: 14px; align-items: center; padding: 14px 0; border-bottom: 1px solid var(--bordure, #eee); }
.reception:last-child { border-bottom: none; }
.reception small { opacity: .6; }
.scan-btn { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; border: none; background: var(--accent); color: #fff; padding: 18px; border-radius: 14px; font-size: 18px; font-weight: 700; cursor: pointer; box-shadow: 0 6px 16px rgba(216,27,123,.25); }
.etat-scan { margin: 12px 0 0; font-size: 14px; font-weight: 600; }
.alerte-lot { background: var(--jaune-clair, #FFF6DD); border-radius: 12px; padding: 12px 14px; margin-top: 12px; font-weight: 600; }
.alerte-lot button { margin-top: 8px; margin-right: 6px; border: none; border-radius: 10px; padding: 10px 14px; font-weight: 700; font-size: 14px; cursor: pointer; }
/* Lignes « À surveiller » et « Lots utilisés » : pastille de jours restants en couleur */
.surv { display: flex; gap: 10px; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--bordure, #eee); }
.surv:last-child { border-bottom: none; }
.surv .jours { min-width: 64px; text-align: center; border-radius: 10px; padding: 8px 4px; font-weight: 700; font-size: 13px; background: var(--surface-2, #eee); }
.surv .jours.rouge { background: var(--rouge-clair, #FDE3E3); color: var(--rouge-texte, #9B1C1C); }
.surv .jours.orange { background: var(--jaune-clair, #FFE9CC); color: var(--orange-texte, #8A4B00); }
.surv .jours.vert { background: var(--vert-clair, #DFF3E4); color: var(--vert-texte, #14602F); }
.surv button { border: none; background: var(--surface-2, #eee); border-radius: 10px; padding: 10px 12px; font-weight: 700; cursor: pointer; }
.tag-utilise { opacity: .55; }
.modes { display: flex; gap: 8px; margin-bottom: 12px; }
.modes button { flex: 1; border: 2px solid var(--bordure, #ddd); background: var(--surface, #fff); border-radius: 12px; padding: 12px 6px; font-size: 14px; font-weight: 700; cursor: pointer; }
.modes button.sel { border-color: var(--accent); background: var(--rose-clair, #FBE4F0); }
.puce { display: inline-block; font-size: 12px; font-weight: 700; border-radius: 6px; padding: 1px 6px; background: var(--surface-2, #eee); margin-left: 4px; vertical-align: middle; }
select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; background: var(--surface, #fff); }
</style>
