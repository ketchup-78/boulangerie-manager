<!-- Page d'Adel : production de l'après-midi (en bacs), message de Hugo, commandes 14h–20h, lien Recettes -->
<script setup>
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object });
const autorise = props.profil.nom.trim().toLowerCase() === 'adel' || props.profil.role === 'chef';
if (!autorise) location.href = 'index.html';

const PRODUITS = ['Tradition', 'Graines', 'Héritage'];
const PAS_CUITE = 'Tradition pas cuite après-midi';
const CLE = { 'Tradition': 'Tradition après-midi', 'Graines': 'Graines', 'Héritage': 'Héritage' };
const BAG_MANQUE = 'Baguettes manquantes après-midi';
const TOUTES_CLES = Object.values(CLE).concat([PAS_CUITE, BAG_MANQUE]);
const PIECES_PAR_BAC = 20;
const LIBELLES = { 'Tradition': 'Tradition refaçonnée', 'Graines': 'Graines', 'Héritage': 'Héritage' };

// Texte tapé → nombre (la virgule marche) ; parseFloat / parseInt comme avant
const enPoint = (v) => String(v ?? '').replace(/\s/g, '').replace(',', '.');
const bacsDe = (nom) => parseFloat(enPoint(saisie.value[nom])) || 0;

// ---------- Saisie du jour ----------
const jour = ref(dateLocale());
const jourChoisi = () => jour.value || dateLocale();
const saisie = ref({ Tradition: '', Graines: '', Héritage: '' }); // en bacs
const pasCuite = ref(''); // en bacs (ex : 0,5)
const manqueChoix = ref('non');
const manqueNb = ref('');
const verrouille = ref(false);
const bandeauRappel = ref(false);
const ok = ref({ texte: '', couleur: '' });
const champManque = ref(null);

// Les pas cuites se tapent en bacs (ex : 0,5) et sont enregistrées en pièces
function pasCuitePieces() { const b = parseFloat(String(pasCuite.value).replace(',', '.')) || 0; return Math.round(b * PIECES_PAR_BAC); }

// « = 60 pièces − 10 pas cuites = 50 cuites » sous chaque produit
function textePieces(nom) {
  const bacs = bacsDe(nom);
  let txt = bacs > 0 ? '= ' + (bacs * PIECES_PAR_BAC) + ' pièces' : '';
  if (nom === 'Tradition' && bacs > 0) {
    const pc = pasCuitePieces();
    if (pc > 0) txt += ' − ' + pc + ' pas cuites = ' + (bacs * PIECES_PAR_BAC - pc) + ' cuites';
  }
  return txt;
}

function remplirManqueBag(n) { manqueChoix.value = n > 0 ? 'oui' : 'non'; manqueNb.value = n > 0 ? String(n) : ''; }

function deverrouiller() { verrouille.value = false; ok.value.texte = ''; }

let enregistrementEnCours = false;
async function enregistrer() {
  if (enregistrementEnCours) return;
  enregistrementEnCours = true;
  try { await enregistrerReel(); } finally { enregistrementEnCours = false; }
}

const enregistrerReel = unSeulAppui(async function() {
  const date = jourChoisi();
  const par = window.profilActuel ? window.profilActuel.nom : null;
  const pc = pasCuitePieces();
  const lignes = PRODUITS.map(nom => ({
    produit: CLE[nom], unite: 'pièce',
    quantite: bacsDe(nom) * PIECES_PAR_BAC,
    date_production: date, atelier: 'boulangerie', enregistre_par: par
  }));
  lignes.push({ produit: PAS_CUITE, unite: 'pièce', quantite: pc, date_production: date, atelier: 'boulangerie', enregistre_par: par });
  const oui = manqueChoix.value === 'oui';
  const manqueBag = oui ? (parseInt(enPoint(manqueNb.value), 10) || 0) : 0;
  if (oui && !manqueBag) {
    ok.value = { couleur: '#B00020', texte: '⚠️ Pas enregistré : dis combien de baguettes il aurait fallu en plus (ex : 10).' };
    champManque.value.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  lignes.push({ produit: BAG_MANQUE, unite: 'pièce', quantite: manqueBag, date_production: date, atelier: 'boulangerie', enregistre_par: par });
  const { error } = await db().from('production_jour').upsert(lignes, { onConflict: 'produit,atelier,date_production' });
  if (error) { ok.value = { couleur: '#B00020', texte: '⚠️ Pas enregistré, réessaie : ' + error.message }; return; }
  ok.value = { couleur: '#2E7D32', texte: '✅ Enregistré' };
  setTimeout(() => { if (ok.value.texte === '✅ Enregistré') ok.value.texte = ''; }, 4000);
  majBandeauRappel(date, lignes.length);
  verrouille.value = true;
});

// Bandeau rouge pour Adel : rien de noté aujourd'hui
function majBandeauRappel(date, nbLignes) {
  const pourAdel = window.profilActuel && window.profilActuel.nom.trim().toLowerCase() === 'adel';
  bandeauRappel.value = pourAdel && date === dateLocale() && nbLignes === 0;
}

// ---------- Message de Hugo ----------
const messages = ref([]);
const bac = (n) => String(n).replace('.', ',') + ' bac' + (n > 1 ? 's' : '');
async function chargerMessage() {
  const { data } = await db().from('messages_adel').select('*')
    .eq('date_pour', jourChoisi()).eq('envoye', true).order('created_at', { ascending: false });
  messages.value = data || [];
}

// ---------- Il y a 7 jours ----------
const date7j = ref('');
const sept = ref(null); // { erreur } | { vide } | { lignes }
async function charger7Jours() {
  const [an, mo, jo] = jourChoisi().split('-').map(Number);
  const d = new Date(an, mo - 1, jo - 7);
  date7j.value = '(' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ')';
  const { data, error } = await db().from('production_jour').select('*')
    .eq('date_production', dateLocale(d)).eq('atelier', 'boulangerie').in('produit', TOUTES_CLES);
  if (error) { sept.value = { erreur: error.message }; return; }
  const lu = {};
  (data || []).forEach(l => { lu[l.produit] = parseFloat(l.quantite) || 0; });
  if (PRODUITS.every(n => !lu[CLE[n]]) && !lu[PAS_CUITE]) { sept.value = { vide: true }; return; }
  const pc = lu[PAS_CUITE] || 0;
  sept.value = {
    lignes: PRODUITS.map(nom => {
      const total = lu[CLE[nom]] || 0;
      return { nom, bacs: Math.round(total / PIECES_PAR_BAC * 10) / 10, detail: total + ' pièces' + (nom === 'Tradition' && pc ? ', dont ' + String(Math.round(pc / PIECES_PAR_BAC * 10) / 10).replace('.', ',') + ' bac pas cuit' : '') };
    })
  };
}

// ---------- Commandes de 14h à 20h ----------
const commandes = ref(null); // { erreur } | { groupes }
async function chargerCommandes() {
  const { data, error } = await db().from('commandes').select('*')
    .eq('date_retrait', dateLocale()).neq('statut', 'annule')
    .gte('heure_retrait', '14:00').lte('heure_retrait', '20:00')
    .or('atelier.eq.boulangerie,atelier.is.null')
    .order('heure_retrait', { ascending: true });
  if (error) { commandes.value = { erreur: error.message }; return; }
  // Une carte par client et par heure (sans les commandes déjà récupérées)
  const groupes = {};
  (data || []).forEach(c => {
    if (c.recupere) return;
    const cle = c.client + '|' + (c.heure_retrait || '');
    (groupes[cle] = groupes[cle] || { cle, client: c.client, heure: c.heure_retrait, lignes: [] }).lignes.push(c);
  });
  commandes.value = { groupes: Object.values(groupes) };
}

// ---------- Changement de jour ----------
async function chargerJour() {
  chargerMessage();
  const date = jourChoisi();
  PRODUITS.forEach(n => { saisie.value[n] = ''; });
  pasCuite.value = '';
  remplirManqueBag(0);
  ok.value.texte = '';
  const { data } = await db().from('production_jour').select('*')
    .eq('date_production', date).eq('atelier', 'boulangerie').in('produit', TOUTES_CLES);
  const lu = {};
  (data || []).forEach(l => { lu[l.produit] = parseFloat(l.quantite) || 0; });
  majBandeauRappel(date, (data || []).filter(l => !/signalement/i.test(l.enregistre_par || '')).length);
  const pc = lu[PAS_CUITE] || 0;
  if (pc > 0) pasCuite.value = String(Math.round(pc / PIECES_PAR_BAC * 100) / 100).replace('.', ',');
  remplirManqueBag(lu[BAG_MANQUE] || 0);
  PRODUITS.forEach(nom => {
    const pieces = lu[CLE[nom]] || 0;
    if (pieces > 0) saisie.value[nom] = String(Math.round(pieces / PIECES_PAR_BAC * 10) / 10);
  });
  // Déjà quelque chose de noté ce jour-là : on verrouille (bouton « Modifier » pour changer)
  verrouille.value = Object.values(lu).some(v => v > 0);
  charger7Jours();
}

onMounted(() => {
  if (!autorise) return;
  chargerJour();
  chargerCommandes();
  db().channel('commandes-adel')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, chargerCommandes)
    .subscribe();
});
</script>

<template>
  <a v-if="bandeauRappel" id="bandeau-rappel" href="#date-choisie" style="display:block;background:#C62828;color:#fff;border-radius:14px;padding:16px 18px;margin-bottom:16px;font-size:18px;font-weight:700;text-decoration:none;text-align:center;"><Icone e="⚠️" /> Tes quantités d'aujourd'hui ne sont pas encore notées<br><small style="font-weight:500;opacity:.9;">Touche ici pour les remplir</small></a>
  <div v-if="messages.length" id="card-message" class="card" style="background:var(--jaune-clair, #FFF6DD);">
    <h2>Message de Hugo <small id="date-message" style="font-weight:400;opacity:.6;font-size:14px;"></small></h2>
    <div id="contenu-message">
      <div v-for="m in messages" :key="m.id" class="cmd">
        <div v-if="m.tradition"><b>Tradition</b> : {{ bac(m.tradition) }}</div>
        <div v-if="m.graines"><b>Graines</b> : {{ bac(m.graines) }}</div>
        <div v-if="m.heritage"><b>Héritage</b> : {{ bac(m.heritage) }}</div>
        <div v-if="m.note" style="margin-top:6px;">{{ m.note }}</div>
      </div>
    </div>
  </div>
  <div class="card">
    <h2>Il y a 7 jours <small id="date-7j" style="font-weight:400;opacity:.6;font-size:14px;">{{ date7j }}</small></h2>
    <div id="produit-7j">
      <p v-if="!sept" class="vide">Chargement...</p>
      <p v-else-if="sept.erreur" class="vide">Erreur : {{ sept.erreur }}</p>
      <p v-else-if="sept.vide" class="vide">Rien d'enregistré ce jour-là.</p>
      <template v-else><div v-for="l in sept.lignes" :key="l.nom" class="cmd"><b>{{ l.nom }}</b> : {{ l.bacs }} bacs <span style="opacity:.6;">({{ l.detail }})</span></div></template>
    </div>
  </div>
  <div class="card">
    <h2>Commandes de la journée <small style="font-weight:400;opacity:.6;font-size:14px;">(14h – 20h)</small></h2>
    <div id="commandes-jour">
      <p v-if="!commandes" class="vide">Chargement...</p>
      <p v-else-if="commandes.erreur" class="vide">Erreur : {{ commandes.erreur }}</p>
      <p v-else-if="!commandes.groupes.length" class="vide">Aucune commande entre 14h et 20h.</p>
      <template v-else>
        <div v-for="g in commandes.groupes" :key="g.cle" class="cmd">
          <b>{{ g.client }}</b><span class="heure">{{ g.heure ? g.heure.slice(0, 5) : '' }}</span>
          <div v-for="l in g.lignes" :key="l.id">{{ l.quantite }} × {{ l.produit }}<template v-if="l.notes">{{ ' ' }}<small style="opacity:.6;">({{ l.notes }})</small></template></div>
        </div>
      </template>
    </div>
  </div>
  <div class="card">
    <div v-if="verrouille" id="bandeau-verrou" style="background:var(--vert-clair, #E8F5E9);color:var(--vert-texte, #1B5E20);border-radius:12px;padding:12px 14px;margin-bottom:16px;font-weight:600;">
      <Icone e="✅" /> Déjà enregistré pour ce jour
      <button type="button" style="float:right;border:none;background:var(--surface, #fff);border-radius:8px;padding:6px 12px;font-weight:700;" @click="deverrouiller">Modifier</button>
    </div>
    <label style="display:block;font-size:14px;opacity:.7;margin-bottom:6px;">Jour</label>
    <input id="date-choisie" v-model="jour" type="date" style="width:100%;padding:14px;font-size:18px;border-radius:12px;border:1px solid var(--bordure, #ddd);margin-bottom:20px;" @change="chargerJour">
    <template v-for="nom in PRODUITS" :key="nom">
      <div class="ligne">
        <span>{{ LIBELLES[nom] }}<template v-if="nom === 'Tradition'">{{ ' ' }}<b>(aprem)</b></template> <small style="font-weight:400;opacity:.6;">(bacs)</small></span>
        <input :id="'prod-' + nom" v-model="saisie[nom]" type="text" inputmode="decimal" placeholder="0" :disabled="verrouille">
      </div>
      <div :id="'pieces-' + nom" class="pieces">{{ textePieces(nom) }}</div>
      <!-- Pas cuites : tapées en bacs, enregistrées en pièces (×20) -->
      <div v-if="nom === 'Tradition'" class="ligne"><span>Tradition pas cuite <b>(aprem)</b> <small style="font-weight:400;opacity:.6;">(bacs)</small></span><input id="prod-pas-cuite" v-model="pasCuite" type="text" inputmode="decimal" placeholder="0" :disabled="verrouille"></div>
    </template>
    <div class="ligne"><span>Il aurait fallu plus de baguettes ?</span><select id="manque-bag-choix" v-model="manqueChoix" style="padding:10px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;" :disabled="verrouille"><option value="non">Non</option><option value="oui">Oui</option></select></div>
    <div v-show="manqueChoix === 'oui'" id="ligne-manque-bag" class="ligne"><span>Combien de baguettes en plus ? <small style="font-weight:400;opacity:.6;">(en pièces)</small></span><input id="manque-bag-nb" ref="champManque" v-model="manqueNb" type="text" inputmode="decimal" placeholder="ex : 10" :disabled="verrouille"></div>
  </div>
  <a href="recettes.html?atelier=boulangerie" class="card" style="display:flex; align-items:center; gap:14px; min-height:64px; text-decoration:none; color:inherit; font-size:18px; font-weight:600;">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--accent-dark,#A8135E);"><path d="M4 5h11a4 4 0 0 1 4 4v10H8a4 4 0 0 1-4-4z" /><path d="M8 9h7" /></svg><span style="flex:1;">Recettes</span><span style="font-size:22px; color:var(--texte-2, #6B5B52);">›</span>
  </a>

  <Teleport to="body">
    <button v-show="!verrouille" class="primary bouton-enregistrer" @click="enregistrer">Enregistrer</button>
    <div id="ok" :style="{ color: ok.couleur }"><template v-if="ok.texte"><template v-if="/^(✅|⚠️)/.test(ok.texte)"><Icone :e="ok.texte.startsWith('✅') ? '✅' : '⚠️'" />{{ ok.texte.replace(/^(✅|⚠️)/, '') }}</template><template v-else>{{ ok.texte }}</template></template></div>
  </Teleport>
</template>

<style>
main { padding: 20px 20px 120px; max-width: 500px; margin: auto; }
.card { background: var(--surface, #fff); border-radius: 18px; padding: 24px; box-shadow: 0 2px 8px rgba(0,0,0,.06); margin-bottom: 16px; }
.date { opacity: .6; margin: 0 0 20px; }
/* Cases et liste : police et largeur d'origine du navigateur (pas celles de base.css) */
input, select { font-family: revert; }
select { width: revert; }
.ligne { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; font-size: 20px; }
.ligne span { flex: 1; font-weight: 600; }
.ligne input { width: 120px; padding: 16px; font-size: 24px; text-align: center; border-radius: 12px; border: 1px solid var(--bordure, #ddd); }
button.primary { width: 100%; border: none; background: var(--accent); color: var(--ink); padding: 18px; border-radius: 14px; font-size: 20px; font-weight: 600; }
.pieces { margin: -8px 0 18px; text-align: right; font-size: 18px; opacity: .7; }
.card h2 { margin: 0 0 12px; font-family: 'Fraunces', serif; font-size: 20px; }
.cmd { border-top: 1px solid var(--bordure, #eee); padding: 10px 0; }
.cmd:first-of-type { border-top: none; }
.cmd b { font-size: 17px; }
.cmd .heure { opacity: .6; font-size: 14px; float: right; }
.cmd div { font-size: 16px; margin-top: 4px; }
.vide { opacity: .5; margin: 0; }
/* Message « Enregistré » et bouton fixés en bas de l'écran */
#ok { position: fixed; left: 20px; right: 20px; bottom: calc(88px + env(safe-area-inset-bottom)); margin: 0 auto; max-width: 460px; text-align: center; font-weight: 700; font-size: 17px; background: var(--surface, #fff); border-radius: 14px; padding: 14px; box-shadow: 0 4px 18px rgba(0,0,0,.2); z-index: 21; }
#ok:empty { display: none; }
button.primary.bouton-enregistrer { position: fixed; left: 20px; right: 20px; bottom: calc(14px + env(safe-area-inset-bottom)); width: auto; max-width: 460px; margin: 0 auto; z-index: 20; box-shadow: 0 4px 18px rgba(0,0,0,.25); }
</style>
