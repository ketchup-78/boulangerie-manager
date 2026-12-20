<!-- Congélateur : stock de Maxence (viennoiseries), objectifs des fêtes, bilan des restes, historique -->
<script setup>
import { demanderConfirmation } from '@/lib/notif.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object });

// Droits : Maxence modifie tout ; le chef seulement les pains briochés et les fêtes ; Mathieu regarde
const nomProfil = (props.profil.nom || '').trim().toLowerCase();
const maxence = nomProfil === 'maxence';
const mathieu = nomProfil === 'mathieu'; // Mathieu : consultation seulement
const autorise = maxence || mathieu || props.profil.role === 'chef';
if (!autorise) location.href = 'index.html';
const peutModifier = maxence;
const estChef = !maxence && props.profil.role === 'chef';
const profilNom = props.profil.nom;
// Le chef peut seulement modifier les pains briochés (c'est lui qui les produit)
const peutProduit = (nom) => peutModifier || (estChef && /pain/i.test(nom || '') && /brioch/i.test(nom || ''));

// Nombre tapé → entier positif (0 si vide ou faux) ; la virgule est acceptée comme avant
const entier = (v) => parseInt(String(v ?? '').replace(/\s/g, '').replace(',', '.'), 10);
const num = (v) => { const n = entier(v); return n > 0 ? n : 0; };
const fmt = (n) => Number(n).toLocaleString('fr-FR');
function formatJour(d) { const [a, m, j] = d.split('-').map(Number); return new Date(a, m - 1, j).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); }
function jourPlus(d, n) { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return dateLocale(x); }

// ---------- Message en haut de l'écran ----------
const toastMsg = ref({ texte: '', err: false, visible: false });
let minuteurToast;
function toast(t, err) {
  toastMsg.value = { texte: t, err: !!err, visible: true };
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { toastMsg.value.visible = false; }, 3500);
}

// ---------- Fenêtre du bas (sortie, correction, objectif) ----------
const modale = ref(null); // { type: 'sortie'|'correction'|'objectif', i, n }
const saisieModale = ref('');
const fermer = () => { modale.value = null; };

// ---------- Stock ----------
const produits = ref([]);
const erreurStock = ref('');
const stockCharge = ref(false);
const qteStock = ref({}); // case tapée sous chaque produit
async function chargerStock() {
  const { data, error } = await db().from('congelateur_stock').select('*').order('ordre', { ascending: true });
  if (error) { erreurStock.value = error.message; stockCharge.value = true; return; }
  erreurStock.value = '';
  produits.value = data || [];
  qteStock.value = {};
  stockCharge.value = true;
}
const totalStock = () => fmt(produits.value.reduce((s, p) => s + p.stock, 0));

const enregistrer = unSeulAppui(async function(ligne) {
  ligne.cree_par = profilNom;
  const { error } = await db().from('congelateur_mouvements').insert([ligne]);
  if (error) { toast('Erreur : ' + error.message, true); return false; }
  return true;
});
async function ajouter(i) {
  const n = num(qteStock.value[i]);
  if (!n) { toast('Tape d\'abord un nombre', true); return; }
  if (await enregistrer({ produit: produits.value[i].produit, type: 'entree', quantite: n })) { toast('✅ +' + n + ' ' + produits.value[i].produit); toutRecharger(); }
}
function retirer(i) {
  const p = produits.value[i], n = num(qteStock.value[i]);
  if (!n) { toast('Tape d\'abord un nombre', true); return; }
  if (n > p.stock) { toast('Il n\'y en a que ' + p.stock + ' en stock', true); return; }
  modale.value = { type: 'sortie', i, n };
}
async function validerSortie(i, n, decalage) {
  fermer();
  const jour = jourPlus(dateLocale(), decalage);
  if (await enregistrer({ produit: produits.value[i].produit, type: 'sortie', quantite: n, pour_le: jour })) {
    toast('✅ −' + n + ' ' + produits.value[i].produit + (decalage ? ' (pour demain)' : ' (pour aujourd\'hui)')); toutRecharger();
  }
}
function corriger(i) { saisieModale.value = ''; modale.value = { type: 'correction', i }; }
async function validerCorrection(i) {
  const v = String(saisieModale.value).replace(/\s/g, '').replace(',', '.'); if (v === '') return;
  const diff = parseInt(v, 10) - produits.value[i].stock; fermer();
  if (!diff) return;
  if (await enregistrer({ produit: produits.value[i].produit, type: diff > 0 ? 'entree' : 'sortie', quantite: Math.abs(diff), pour_le: null, note: 'correction' })) { toast('✅ Stock corrigé'); toutRecharger(); }
}

// ---------- Fêtes de fin d'année : objectif + fond qui se remplit en vert ----------
const fetes = ref([]);
const erreurFetes = ref('');
const fetesChargees = ref(false);
const qteFete = ref({});
const peutFete = estChef; // seul le chef modifie les pains de mie des fêtes
async function chargerFetes() {
  const { data: obj, error } = await db().from('objectifs_fetes').select('*').order('ordre');
  if (error) { erreurFetes.value = error.message; fetesChargees.value = true; return; }
  const noms = (obj || []).map(o => o.produit);
  const { data: mv } = noms.length ? await db().from('congelateur_mouvements').select('produit, type, quantite').in('produit', noms) : { data: [] };
  erreurFetes.value = '';
  // Stock de chaque produit des fêtes = entrées − sorties
  fetes.value = (obj || []).map(o => ({ ...o, stock: (mv || []).filter(m => m.produit === o.produit).reduce((s, m) => s + (m.type === 'entree' ? m.quantite : -m.quantite), 0) }));
  qteFete.value = {};
  fetesChargees.value = true;
}
const pourcent = (f) => (f.objectif > 0 ? Math.min(100, Math.round(f.stock / f.objectif * 100)) : 0);
const atteint = (f) => !!(f.objectif && f.objectif - f.stock <= 0);
function texteReste(f) {
  const reste = f.objectif - f.stock;
  return !f.objectif ? 'Pas encore d\'objectif' : reste > 0 ? 'Encore ' + fmt(reste) + ' à faire' : 'Objectif atteint';
}
async function mouvementFete(i, type) {
  if (!estChef) return;
  const f = fetes.value[i], n = num(qteFete.value[i]);
  if (!n) { toast('Tape d\'abord un nombre', true); return; }
  if (type === 'sortie' && n > f.stock) { toast('Il n\'y en a que ' + f.stock + ' en stock', true); return; }
  const ligne = { produit: f.produit, type, quantite: n };
  if (type === 'sortie') ligne.pour_le = dateLocale();
  if (await enregistrer(ligne)) { toast((type === 'entree' ? '✅ +' : '✅ −') + n + ' ' + f.produit); toutRecharger(); }
}
function changerObjectif(i) { saisieModale.value = String(fetes.value[i].objectif || ''); modale.value = { type: 'objectif', i }; }
async function validerObjectif(i) {
  const v = entier(saisieModale.value);
  if (!(v >= 0)) { toast('Tape un nombre', true); return; }
  fermer();
  const { error } = await db().from('objectifs_fetes').update({ objectif: v }).eq('produit', fetes.value[i].produit);
  if (error) { toast('Erreur : ' + error.message, true); return; }
  toast('✅ Objectif enregistré'); chargerFetes();
}

// ---------- Bilan du jour : ce qui a été sorti, ce qui est resté ----------
const jour = ref(dateLocale());
const bilan = ref(null); // { erreur } ou { jour, sem, noms, sorti, reste }
const restesSaisis = ref({});
function changerJour(n) { jour.value = jourPlus(jour.value || dateLocale(), n); chargerBilan(); }
async function chargerBilan() {
  const j = jour.value || dateLocale();
  const [s, r] = await Promise.all([
    db().from('congelateur_mouvements').select('produit, quantite').eq('type', 'sortie').eq('pour_le', j),
    db().from('congelateur_restes').select('produit, quantite').eq('date_jour', j)
  ]);
  if (s.error) { bilan.value = { erreur: s.error.message }; return; }
  const sorti = {}; (s.data || []).forEach(l => { sorti[l.produit] = (sorti[l.produit] || 0) + l.quantite; });
  const reste = {}; (r.data || []).forEach(l => { reste[l.produit] = l.quantite; });
  const noms = Object.keys(sorti);
  const sem = new Date(j + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long' });
  const ordre = produits.value.map(p => p.produit);
  noms.sort((a, b) => ordre.indexOf(a) - ordre.indexOf(b));
  restesSaisis.value = Object.fromEntries(noms.map(n => [n, String(reste[n] ?? '')]));
  bilan.value = { jour: j, sem, noms, sorti, reste, total: noms.reduce((t, n) => t + sorti[n], 0) };
}
const enregistrerBilan = unSeulAppui(async function() {
  const j = jour.value || dateLocale();
  const lignes = bilan.value.noms.filter(n => restesSaisis.value[n] !== '')
    .map(n => ({ date_jour: j, produit: n, quantite: num(restesSaisis.value[n]), cree_par: profilNom }));
  if (!lignes.length) { toast('Note ce qui est resté (0 si rien)', true); return; }
  const { error } = await db().from('congelateur_restes').upsert(lignes, { onConflict: 'date_jour,produit' });
  if (error) { toast('Erreur : ' + error.message, true); return; }
  toast('✅ Bilan enregistré'); chargerBilan(); chargerParJour();
});

// ---------- Sorties par jour (14 derniers jours) ----------
const parJour = ref(null); // { erreur } ou { jours: [{ d, tot, detail }] }
async function chargerParJour() {
  const depuis = jourPlus(dateLocale(), -14);
  const [s, r] = await Promise.all([
    db().from('congelateur_mouvements').select('produit, quantite, pour_le').eq('type', 'sortie').gte('pour_le', depuis).order('pour_le', { ascending: false }),
    db().from('congelateur_restes').select('date_jour, produit, quantite').gte('date_jour', depuis)
  ]);
  if (s.error) { parJour.value = { erreur: s.error.message }; return; }
  const j = {};
  (s.data || []).forEach(l => { const d = j[l.pour_le] = j[l.pour_le] || { sorti: {}, reste: {} }; d.sorti[l.produit] = (d.sorti[l.produit] || 0) + l.quantite; });
  (r.data || []).forEach(l => { if (j[l.date_jour]) j[l.date_jour].reste[l.produit] = l.quantite; });
  parJour.value = {
    jours: Object.keys(j).sort().reverse().map(d => ({
      d,
      tot: Object.values(j[d].sorti).reduce((a, b) => a + b, 0),
      detail: Object.keys(j[d].sorti).map(n => n + ' ' + j[d].sorti[n] + (j[d].reste[n] !== undefined ? ' (resté ' + j[d].reste[n] + ')' : '')).join(' · ')
    }))
  };
}

// ---------- Historique (40 derniers mouvements) ----------
const historique = ref(null); // { erreur } ou { lignes }
async function chargerHistorique() {
  const { data, error } = await db().from('congelateur_mouvements').select('*').order('created_at', { ascending: false }).limit(40);
  if (error) { historique.value = { erreur: error.message }; return; }
  historique.value = { lignes: data || [] };
}
function texteQuand(m) {
  const auj = dateLocale();
  const quand = new Date(m.created_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const pour = m.type === 'sortie' && m.pour_le ? ' · pour ' + (m.pour_le === auj ? 'aujourd\'hui' : m.pour_le === jourPlus(auj, 1) ? 'demain' : 'le ' + m.pour_le.split('-').reverse().join('/')) : '';
  return quand + pour + (m.cree_par ? ' · ' + m.cree_par : '');
}
async function annuler(id) {
  if (!(await demanderConfirmation('Annuler ce mouvement ? Le stock sera remis comme avant.'))) return;
  const { error } = await db().from('congelateur_mouvements').delete().eq('id', id);
  if (error) { toast('Erreur : ' + error.message, true); return; }
  toast('Mouvement annulé'); toutRecharger();
}

function toutRecharger() { chargerFetes(); chargerStock(); chargerBilan(); chargerParJour(); chargerHistorique(); }

onMounted(async () => {
  if (!autorise) return;
  await chargerStock();
  chargerFetes();
  chargerBilan(); chargerParJour(); chargerHistorique();
  // Un autre appareil a bougé le stock : on recharge, sauf si une fenêtre est ouverte
  db().channel('congelateur').on('postgres_changes', { event: '*', schema: 'public', table: 'congelateur_mouvements' }, () => {
    if (!modale.value) toutRecharger();
  }).subscribe();
});
</script>

<template>
  <template v-if="autorise">
    <div v-if="!peutModifier" id="consult" class="consult"><Icone e="👀" /> Mode consultation : seul Maxence modifie le stock (sauf les pains briochés et les pains de mie des fêtes, modifiables par le chef).</div>
    <h2 style="margin-top:6px;">Fêtes de fin d'année</h2>
    <div class="carte" id="fetes">
      <p v-if="!fetesChargees" class="vide">Chargement...</p>
      <p v-else-if="erreurFetes" class="vide">Erreur : {{ erreurFetes }}</p>
      <p v-else-if="!fetes.length" class="vide">Aucun produit.</p>
      <template v-else><div v-for="(f, i) in fetes" :key="f.produit" class="fete" :class="{ atteint: atteint(f) }" role="progressbar" :aria-label="f.produit" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="pourcent(f)">
        <div class="fond" :style="{ width: pourcent(f) + '%' }"></div>
        <div class="l1"><span class="nom">{{ f.produit }}</span><span class="compte"><b>{{ fmt(f.stock) }}</b> / {{ f.objectif ? fmt(f.objectif) : '—' }}{{ f.objectif ? ' · ' + pourcent(f) + ' %' : '' }}</span></div>
        <div class="reste" :class="{ ok: atteint(f) }">{{ texteReste(f) }}</div>
        <div v-if="peutFete" class="actions" style="margin-top:10px;">
          <input :id="'f' + i" v-model="qteFete[i]" type="text" inputmode="decimal" placeholder="0">
          <button class="moins" @click="mouvementFete(i, 'sortie')">− Retirer</button><button class="plus" @click="mouvementFete(i, 'entree')">+ Ajouter</button>
        </div>
        <button v-if="estChef" class="lien" @click="changerObjectif(i)">Changer l'objectif</button>
      </div></template>
    </div>

    <h2>Mon stock</h2>
    <p id="total" class="tot">{{ stockCharge && !erreurStock ? 'Total : ' + totalStock() + ' pièces' : '' }}</p>
    <div id="stock">
      <p v-if="!stockCharge" class="vide">Chargement...</p>
      <p v-else-if="erreurStock" class="vide">Erreur : {{ erreurStock }}</p>
      <p v-else-if="!produits.length" class="vide">Aucun produit.</p>
      <template v-else><div v-for="(p, i) in produits" :key="p.produit" class="carte">
        <div class="haut">
          <span class="nom">{{ p.produit }}<span v-if="p.stock <= p.seuil" class="badge">{{ p.stock <= 0 ? 'Vide' : 'Bientôt vide' }}</span></span>
          <span class="stock" :class="{ bas: p.stock <= p.seuil }">{{ fmt(p.stock) }} <small>pièces</small></span>
        </div>
        <template v-if="peutProduit(p.produit)">
          <div class="actions">
            <input :id="'p' + i" v-model="qteStock[i]" type="text" inputmode="decimal" placeholder="0">
            <button class="moins" @click="retirer(i)">− Retirer</button><button class="plus" @click="ajouter(i)">+ Ajouter</button>
          </div>
          <button class="lien" @click="corriger(i)">Le stock est faux ? Corriger</button>
        </template>
      </div></template>
    </div>

    <h2>Bilan du jour</h2>
    <div class="carte">
      <div class="sel-jour"><button @click="changerJour(-1)">◀</button><input id="jour" v-model="jour" type="date" @change="chargerBilan"><button @click="changerJour(1)">▶</button></div>
      <div id="bilan">
        <p v-if="!bilan" class="vide">Chargement...</p>
        <p v-else-if="bilan.erreur" class="vide">Erreur : {{ bilan.erreur }}</p>
        <p v-else-if="!bilan.noms.length" class="vide">Rien n'a été sorti pour ce jour.</p>
        <template v-else>
          <p style="margin:0 0 6px;opacity:.7;font-size:14px;">Sorti pour le {{ formatJour(bilan.jour) }} — {{ fmt(bilan.total) }} pièces</p>
          <div v-for="n in bilan.noms" :key="n">
            <div class="ligne-bilan">
              <span class="nom">{{ n }}<small>Sorti : {{ fmt(bilan.sorti[n]) }}</small></span>
              <input v-if="peutModifier" v-model="restesSaisis[n]" type="text" inputmode="decimal" placeholder="Resté">
              <b v-else-if="bilan.reste[n] !== undefined">Resté {{ bilan.reste[n] }}</b>
            </div>
            <!-- Conseil : s'il en est resté, en sortir moins le même jour la semaine prochaine -->
            <p v-if="bilan.reste[n] > 0" class="conseil">➜ Il en est resté {{ bilan.reste[n] }} : sors-en {{ bilan.reste[n] }} de moins le {{ bilan.sem }} prochain.</p>
            <p v-else-if="bilan.reste[n] === 0" class="conseil" style="color:var(--vert-texte, #2E7D32);">Tout est parti <Icone e="✅" /></p>
          </div>
          <button v-if="peutModifier" class="primaire" @click="enregistrerBilan">Enregistrer ce qui est resté</button>
        </template>
      </div>
    </div>

    <h2>Sorties par jour</h2>
    <div class="carte" id="par-jour">
      <p v-if="!parJour" class="vide">Chargement...</p>
      <p v-else-if="parJour.erreur" class="vide">Erreur : {{ parJour.erreur }}</p>
      <p v-else-if="!parJour.jours.length" class="vide">Pas encore de sorties.</p>
      <template v-else><div v-for="j in parJour.jours" :key="j.d" class="jour"><b>{{ formatJour(j.d) }} : {{ fmt(j.tot) }} sorties</b>{{ j.detail }}</div></template>
    </div>

    <h2>Historique</h2>
    <div class="carte" id="historique">
      <p v-if="!historique" class="vide">Chargement...</p>
      <p v-else-if="historique.erreur" class="vide">Erreur : {{ historique.erreur }}</p>
      <p v-else-if="!historique.lignes.length" class="vide">Rien pour l'instant.</p>
      <template v-else><div v-for="m in historique.lignes" :key="m.id" class="histo">
        <div>{{ m.produit }}{{ m.note ? ' (' + m.note + ')' : '' }}<small>{{ texteQuand(m) }}</small></div>
        <div><b :class="m.type === 'entree' ? 'p' : 'm'">{{ m.type === 'entree' ? '+' : '−' }} {{ m.quantite }}</b><button v-if="peutProduit(m.produit)" title="Annuler" @click="annuler(m.id)"><Icone e="✖" /></button></div>
      </div></template>
    </div>
  </template>

  <Teleport to="body">
    <div id="voile" :style="{ display: modale ? 'flex' : 'none' }" @click.self="fermer">
      <div id="boite">
        <template v-if="modale?.type === 'sortie'">
          <h3>{{ modale.n }} {{ produits[modale.i].produit }}</h3><p>Tu les sors pour quand ?</p>
          <button style="background:#D81B7B;color:#fff" @click="validerSortie(modale.i, modale.n, 0)"><Icone e="☀️" /> Aujourd'hui</button>
          <button style="background:var(--sombre, #2C1F1A);color:#fff" @click="validerSortie(modale.i, modale.n, 1)"><Icone e="🌙" /> Demain</button>
          <button style="background:var(--surface-2, #eee)" @click="fermer">Annuler</button>
        </template>
        <template v-else-if="modale?.type === 'correction'">
          <h3>Corriger {{ produits[modale.i].produit }}</h3><p>Combien y en a-t-il vraiment dans le congélateur ?</p>
          <input id="reel" v-model="saisieModale" type="text" inputmode="decimal" :placeholder="produits[modale.i].stock">
          <button style="background:#D81B7B;color:#fff" @click="validerCorrection(modale.i)">Valider</button>
          <button style="background:var(--surface-2, #eee)" @click="fermer">Annuler</button>
        </template>
        <template v-else-if="modale?.type === 'objectif'">
          <h3>Objectif {{ fetes[modale.i].produit }}</h3><p>Combien en veux-tu au congélateur pour les fêtes ?</p>
          <input id="objectif" v-model="saisieModale" type="text" inputmode="decimal" placeholder="ex : 200">
          <button style="background:#D81B7B;color:#fff" @click="validerObjectif(modale.i)">Valider</button>
          <button style="background:var(--surface-2, #eee)" @click="fermer">Annuler</button>
        </template>
      </div>
    </div>
    <div id="toast" :class="{ err: toastMsg.err }" :style="{ display: toastMsg.visible ? 'block' : 'none' }"><template v-if="toastMsg.texte.startsWith('✅')"><Icone e="✅" />{{ toastMsg.texte.replace(/^✅/, '') }}</template><template v-else>{{ toastMsg.texte }}</template></div>
  </Teleport>
</template>

<style>
:root { --rouge: #B00020; --vert: #2E7D32; }
* { box-sizing: border-box; touch-action: manipulation; }
main { padding: 16px; max-width: 520px; margin: auto; padding-bottom: 60px; }
h2 { font-family: 'Fraunces', serif; font-size: 21px; margin: 22px 0 8px; }
.tot { opacity: .65; font-size: 14px; margin: 0 0 8px; }
.carte { background: var(--surface, #fff); border-radius: 16px; padding: 12px 14px; margin-bottom: 10px; box-shadow: 0 1px 4px rgba(0,0,0,.07); }
.haut { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.nom { font-weight: 600; font-size: 17px; }
.stock { font-family: 'Fraunces', serif; font-weight: 700; font-size: 34px; }
.stock small { font: 400 13px 'Inter'; opacity: .55; }
.bas { color: var(--rouge); }
.badge { background: var(--rouge-clair, #FDE7EA); color: var(--rouge); font-size: 13px; font-weight: 700; border-radius: 8px; padding: 2px 8px; margin-left: 6px; white-space: nowrap; }
/* Cases à remplir : police d'origine du navigateur, comme avant */
input { font-family: revert; }
.actions { display: flex; gap: 8px; margin-top: 8px; }
.actions input { width: 80px; border: 1px solid var(--bordure, #ddd); border-radius: 10px; font-size: 20px; text-align: center; padding: 8px 0; }
.actions button { flex: 1; border: 0; border-radius: 10px; font-weight: 700; font-size: 16px; padding: 12px; }
.moins { background: var(--rouge-clair, #F6DDE0); color: var(--rouge); }
.plus { background: var(--accent); color: #fff; }
.lien { border: none; background: none; color: var(--texte-2, #7a6a5c); font-size: 13px; text-decoration: underline; padding: 6px 0 0; }
.ligne-bilan { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-top: 1px solid var(--bordure, #f0ebe3); }
.ligne-bilan:first-of-type { border-top: none; }
.ligne-bilan .nom { flex: 1; font-size: 16px; }
.ligne-bilan small { display: block; font-weight: 400; opacity: .6; font-size: 13px; }
.ligne-bilan input { width: 76px; border: 1px solid var(--bordure, #ddd); border-radius: 10px; font-size: 18px; text-align: center; padding: 8px 0; }
.conseil { color: var(--orange-texte, #8a4b00); font-weight: 600; font-size: 14px; margin: 0 0 6px; }
.sel-jour { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.sel-jour button { border: none; background: var(--rose-clair, #FBE4F0); border-radius: 8px; padding: 10px 16px; font-size: 18px; }
.sel-jour input { flex: 1; padding: 10px; font-size: 16px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); }
.primaire { width: 100%; border: none; background: var(--accent); color: var(--ink); padding: 16px; border-radius: 14px; font-size: 18px; font-weight: 600; margin-top: 10px; }
.histo { display: flex; justify-content: space-between; align-items: center; padding: 9px 0; border-top: 1px solid var(--bordure, #f0ebe3); font-size: 15px; }
.histo:first-child { border-top: none; }
.histo small { display: block; opacity: .6; }
.histo b.p { color: var(--vert); font-size: 20px; }
.histo b.m { color: var(--rouge); font-size: 20px; }
.histo button { border: none; background: var(--surface-2, #eee); border-radius: 8px; padding: 4px 9px; margin-left: 8px; }
.jour { padding: 9px 0; border-top: 1px solid var(--bordure, #f0ebe3); font-size: 14px; }
.jour:first-child { border-top: none; }
.jour b { display: block; font-size: 15px; }
.vide { opacity: .5; margin: 0; }
#voile { position: fixed; inset: 0; background: rgba(0,0,0,.5); display: none; align-items: flex-end; justify-content: center; z-index: 50; }
#boite { background: var(--surface, #fff); width: 100%; max-width: 520px; border-radius: 22px 22px 0 0; padding: 22px 18px 30px; }
#boite h3 { margin: 0 0 6px; font-family: 'Fraunces', serif; font-size: 22px; }
#boite p { margin: 0 0 14px; opacity: .7; }
#boite button { display: block; width: 100%; border: none; border-radius: 14px; padding: 18px; font-size: 19px; font-weight: 700; margin-top: 10px; }
#boite input { width: 100%; font-size: 24px; text-align: center; padding: 12px; border-radius: 12px; border: 1px solid var(--bordure, #ddd); }
#toast { position: fixed; left: 16px; right: 16px; top: 14px; background: var(--vert); color: #fff; border-radius: 14px; padding: 14px; text-align: center; font-weight: 600; z-index: 60; display: none; }
#toast.err { background: var(--rouge); }
.consult { background: var(--jaune-clair, #FFF6DD); border-radius: 12px; padding: 10px 14px; margin-bottom: 10px; font-size: 14px; }
/* Fêtes : chaque case se remplit en vert selon l'avancement de l'objectif */
#fetes { background: none; box-shadow: none; padding: 0; }
.fete { position: relative; overflow: hidden; background: var(--surface, #fff); border-radius: 16px; padding: 14px 14px 12px; margin-bottom: 10px; box-shadow: 0 1px 4px rgba(0,0,0,.07); }
.fete .fond { position: absolute; left: 0; top: 0; bottom: 0; background: var(--vert-clair, #CDEBCF); transition: width .6s cubic-bezier(.2,.8,.2,1); z-index: 0; }
.fete.atteint .fond { background: var(--vert-clair, #A9DCAD); }
.fete > *:not(.fond) { position: relative; z-index: 1; }
.fete .l1 { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
.fete .nom { font-size: 17px; font-weight: 700; }
.fete .compte { font-size: 15px; color: var(--texte-2, #4E4038); white-space: nowrap; }
.fete .compte b { font-size: 22px; color: var(--texte, #241A14); }
.fete .reste { font-size: 13px; color: var(--texte-2, #4E4038); }
.fete .reste.ok { color: var(--vert-texte, #1B5E20); font-weight: 700; }
.fete .actions input { background: rgba(255,255,255,.9); }
@media (prefers-reduced-motion: reduce) { .fete .fond { transition: none; } }
</style>
