<!-- Page d'Adel : production de l'après-midi (en bacs), message de Hugo, commandes de toute la journée, lien Recettes -->
<script setup>
import { getProfil } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, watch, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import PainsDeMie from './adel/PainsDeMie.vue';
// Pains de mie des fêtes : affichés jusqu'au 31 décembre 2026 inclus, plus à partir du 1er janvier
const painsDeMieVisibles = dateLocale() <= '2026-12-31';

const props = defineProps({ profil: Object });
// Page réservée à Adel : si on change de profil ici (ex. Hugo), on part sur l'accueil de son profil
const autorise = props.profil.nom.trim().toLowerCase() === 'adel';
if (!autorise) location.href = 'index.html';

// ---------- Langue : français, italien ou tunisien (lettres arabes), choisie sur l'appareil ----------
const langue = ref((() => { try { return localStorage.getItem('adel_langue') || 'fr'; } catch (e) { return 'fr'; } })());
const TEXTES = {
  fr: {
    titre: 'Production', rappel: "Tes quantités d'aujourd'hui ne sont pas encore notées", rappelSous: 'Touche ici pour les remplir',
    messageHugo: 'Message de Hugo', sept: 'Il y a 7 jours', chargement: 'Chargement...', erreur: 'Erreur : ',
    rienSept: "Rien d'enregistré ce jour-là.", bacs: 'bacs', pieces: 'pièces', dontPasCuit: (b) => ', dont ' + b + ' bac pas cuit',
    commandes: 'Commandes de la journée', aucuneCommande: 'Aucune commande aujourd’hui.',
    dejaEnregistre: 'Déjà enregistré pour ce jour', modifier: 'Modifier', jour: 'Jour',
    libelles: { Tradition: 'Tradition refaçonnée', Graines: 'Graines', 'Héritage': 'Héritage' },
    aprem: '(aprem)', enBacs: '(bacs)', pasCuite: 'Tradition pas cuite',
    calcul: (p, pc, c) => '= ' + p + ' pièces' + (pc ? ' − ' + pc + ' pas cuites = ' + c + ' cuites' : ''),
    manque: 'Il aurait fallu plus de baguettes ?', non: 'Non', oui: 'Oui',
    combien: 'Combien de baguettes en plus ?', enPieces: '(en pièces)', exemple: 'ex : 10',
    recettes: 'Recettes', enregistrer: 'Enregistrer', enregistre: 'Enregistré',
    manqueNb: 'Pas enregistré : dis combien de baguettes il aurait fallu en plus (ex : 10).', reessaie: 'Pas enregistré, réessaie : ',
    bac: (n) => n + ' bac' + (parseFloat(n) > 1 ? 's' : ''), locale: 'fr-FR',
    mieTitre: 'Pains de mie pour le 31 décembre', mieAjouter: 'Ajouter', mieRetirer: 'Retirer', mieReste: 'Encore à faire :', mieAtteint: 'Objectif atteint, bravo !',
    mieMessage: "Adel, c'est toi qui t'occupes des pains de mie et des pains de mie ronds pour le 31 décembre. Chaque fois que tu en mets au congélateur, tape le nombre et appuie sur « + Ajouter ». La barre verte montre où tu en es. Si tu t'es trompé, utilise « − Retirer ». — Hugo",
    mieOk: "D'accord, j'ai compris", mieVoir: 'Voir les pains de mie', mieTape: "Tape d'abord un nombre.", mieTrop: 'Il y en a seulement'
  },
  it: {
    titre: 'Produzione', rappel: 'Le quantità di oggi non sono ancora segnate', rappelSous: 'Tocca qui per compilarle',
    messageHugo: 'Messaggio di Hugo', sept: '7 giorni fa', chargement: 'Caricamento...', erreur: 'Errore: ',
    rienSept: 'Niente registrato quel giorno.', bacs: 'vasche', pieces: 'pezzi', dontPasCuit: (b) => ', di cui ' + b + ' vasca non cotta',
    commandes: 'Ordini della giornata', aucuneCommande: 'Nessun ordine oggi.',
    dejaEnregistre: 'Già registrato per questo giorno', modifier: 'Modifica', jour: 'Giorno',
    libelles: { Tradition: 'Tradition riformata', Graines: 'Graines', 'Héritage': 'Héritage' },
    aprem: '(pomeriggio)', enBacs: '(vasche)', pasCuite: 'Tradition non cotta',
    calcul: (p, pc, c) => '= ' + p + ' pezzi' + (pc ? ' − ' + pc + ' non cotti = ' + c + ' cotti' : ''),
    manque: 'Servivano più baguette?', non: 'No', oui: 'Sì',
    combien: 'Quante baguette in più?', enPieces: '(in pezzi)', exemple: 'es.: 10',
    recettes: 'Ricette (Recettes)', enregistrer: 'Salva', enregistre: 'Salvato',
    manqueNb: 'Non salvato: scrivi quante baguette servivano in più (es.: 10).', reessaie: 'Non salvato, riprova: ',
    bac: (n) => n + (parseFloat(String(n).replace(',', '.')) === 1 ? ' vasca' : ' vasche'), locale: 'it-IT',
    mieTitre: 'Pane in cassetta per il 31 dicembre', mieAjouter: 'Aggiungi', mieRetirer: 'Togli', mieReste: 'Ancora da fare:', mieAtteint: 'Obiettivo raggiunto, bravo!',
    mieMessage: "Adel, sei tu che ti occupi dei pain de mie e dei pain de mie rond per il 31 dicembre. Ogni volta che ne metti nel congelatore, scrivi il numero e tocca « + Aggiungi ». La barra verde mostra a che punto sei. Se hai sbagliato, usa « − Togli ». — Hugo",
    mieOk: 'Ok, ho capito', mieVoir: 'Vedi i pain de mie', mieTape: 'Scrivi prima un numero.', mieTrop: 'Ce ne sono solo'
  },
  tn: {
    titre: 'الإنتاج', rappel: 'ما كتبتش الكميات متاع اليوم', rappelSous: 'انزل هوني باش تعمّرهم',
    messageHugo: 'ميساج من Hugo', sept: 'نفس النهار الجمعة اللي فاتت', chargement: 'قاعد يتحمّل...', erreur: 'مشكل: ',
    rienSept: 'ما تسجّل شي النهار هاذاكا.', bacs: 'باك', pieces: 'حبّة', dontPasCuit: (b) => '، منهم ' + b + ' باك ما طابش',
    commandes: 'كوموندات اليوم', aucuneCommande: 'ما فماش كوموندات اليوم.',
    dejaEnregistre: 'تسجّل من قبل للنهار هاذا', modifier: 'بدّل', jour: 'النهار',
    libelles: { Tradition: 'Tradition اللي عاودت شكّلتها', Graines: 'Graines', 'Héritage': 'Héritage' },
    aprem: '(العشية)', enBacs: '(باك)', pasCuite: 'Tradition ما طابتش',
    calcul: (p, pc, c) => '= ' + p + ' حبّة' + (pc ? ' − ' + pc + ' ما طابوش = ' + c + ' طابوا' : ''),
    manque: 'كان لازم baguettes أكثر؟', non: 'لا', oui: 'إيه',
    combien: 'قدّاش من baguette زايدة؟', enPieces: '(بالحبّة)', exemple: 'مثلاً 10',
    recettes: 'الوصفات (Recettes)', enregistrer: 'سجّل', enregistre: 'تسجّل',
    manqueNb: 'ما تسجّلش: قول قدّاش من baguette كان لازم زايدة (مثلاً 10).', reessaie: 'ما تسجّلش، عاود جرّب: ',
    bac: (n) => n + ' باك', locale: 'ar-TN',
    mieTitre: 'Pain de mie لنهار 31 ديسمبر', mieAjouter: 'زيد', mieRetirer: 'نقّص', mieReste: 'مازال باش تعمل:', mieAtteint: 'وصلت للهدف، برافو!',
    mieMessage: 'Adel، إنتي اللي تتكفّل بالـ pain de mie والـ pain de mie rond لنهار 31 ديسمبر. كل مرّة تحطّ منهم في الكونجيلاتور، اكتب العدد وانزل على « + زيد ». الخط الأخضر يوريك وين وصلت. كان غلطت، استعمل « − نقّص ». — Hugo',
    mieOk: 'باهي، فهمت', mieVoir: 'شوف الـ pain de mie', mieTape: 'اكتب عدد قبل.', mieTrop: 'فمّا كان'
  }
};
const t = computed(() => TEXTES[langue.value] || TEXTES.fr);
function choisirLangue(l) {
  langue.value = l;
  try { localStorage.setItem('adel_langue', l); } catch (e) { /* pas grave */ }
}
// Le titre du haut de page est en dehors de Vue : on le met à jour ici
function majTitre() {
  const h1 = document.querySelector('.barre-titre h1, header h1');
  if (h1) { h1.textContent = t.value.titre; h1.dir = langue.value === 'tn' ? 'rtl' : 'ltr'; }
}
watch(langue, () => { majTitre(); charger7Jours(); });

const PRODUITS = ['Tradition', 'Graines', 'Héritage'];
const PAS_CUITE = 'Tradition pas cuite après-midi';
const CLE = { 'Tradition': 'Tradition après-midi', 'Graines': 'Graines après-midi', 'Héritage': 'Héritage après-midi' };
// Avant le 27/12/2026, les graines et héritage d'Adel allaient dans la ligne de toute la journée (« Graines »),
// partagée avec la fiche du matin : on ne la reprend que si c'est Adel qui l'a enregistrée.
const ANCIENNE_CLE = { 'Graines après-midi': 'Graines', 'Héritage après-midi': 'Héritage' };
function lireAdel(data) {
  const lu = {};
  (data || []).forEach(l => { if (!Object.values(ANCIENNE_CLE).includes(l.produit)) lu[l.produit] = parseFloat(l.quantite) || 0; });
  for (const [neuve, ancienne] of Object.entries(ANCIENNE_CLE)) {
    const vieille = (data || []).find(l => l.produit === ancienne && (l.enregistre_par || '').trim().toLowerCase() === 'adel');
    if (lu[neuve] === undefined && vieille) lu[neuve] = parseFloat(vieille.quantite) || 0;
  }
  return lu;
}
const BAG_MANQUE = 'Baguettes manquantes après-midi';
const TOUTES_CLES = Object.values(CLE).concat([PAS_CUITE, BAG_MANQUE], Object.values(ANCIENNE_CLE));
const PIECES_PAR_BAC = 20;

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
  if (bacs <= 0) return '';
  const p = bacs * PIECES_PAR_BAC;
  const pc = nom === 'Tradition' ? pasCuitePieces() : 0;
  return t.value.calcul(p, pc, p - pc);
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
  const par = getProfil() ? getProfil().nom : null;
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
    ok.value = { couleur: '#B00020', texte: '⚠️ ' + t.value.manqueNb };
    champManque.value.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return;
  }
  lignes.push({ produit: BAG_MANQUE, unite: 'pièce', quantite: manqueBag, date_production: date, atelier: 'boulangerie', enregistre_par: par });
  const { error } = await db().from('production_jour').upsert(lignes, { onConflict: 'produit,atelier,date_production' });
  if (error) { ok.value = { couleur: '#B00020', texte: '⚠️ ' + t.value.reessaie + error.message }; return; }
  const fait = '✅ ' + t.value.enregistre;
  ok.value = { couleur: '#2E7D32', texte: fait };
  setTimeout(() => { if (ok.value.texte === fait) ok.value.texte = ''; }, 4000);
  majBandeauRappel(date, lignes.length);
  verrouille.value = true;
});

// Bandeau rouge pour Adel : rien de noté aujourd'hui
function majBandeauRappel(date, nbLignes) {
  const pourAdel = getProfil() && getProfil().nom.trim().toLowerCase() === 'adel';
  bandeauRappel.value = pourAdel && date === dateLocale() && nbLignes === 0;
}

// ---------- Message de Hugo ----------
const messages = ref([]);
const bac = (n) => t.value.bac(String(n).replace('.', ','));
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
  date7j.value = '(' + d.toLocaleDateString(t.value.locale, { weekday: 'long', day: 'numeric', month: 'long' }) + ')';
  const { data, error } = await db().from('production_jour').select('*')
    .eq('date_production', dateLocale(d)).eq('atelier', 'boulangerie').in('produit', TOUTES_CLES);
  if (error) { sept.value = { erreur: error.message }; return; }
  const lu = lireAdel(data);
  if (PRODUITS.every(n => !lu[CLE[n]]) && !lu[PAS_CUITE]) { sept.value = { vide: true }; return; }
  const pc = lu[PAS_CUITE] || 0;
  sept.value = {
    lignes: PRODUITS.map(nom => {
      const total = lu[CLE[nom]] || 0;
      return { nom, bacs: Math.round(total / PIECES_PAR_BAC * 10) / 10, detail: total + ' ' + t.value.pieces + (nom === 'Tradition' && pc ? t.value.dontPasCuit(String(Math.round(pc / PIECES_PAR_BAC * 10) / 10).replace('.', ',')) : '') };
    })
  };
}

// ---------- Commandes de 14h à 20h ----------
const commandes = ref(null); // { erreur } | { groupes }
async function chargerCommandes() {
  const { data, error } = await db().from('commandes').select('*')
    .eq('date_retrait', dateLocale()).neq('statut', 'annule')
    .or('atelier.eq.boulangerie,atelier.is.null,aussi_atelier.eq.boulangerie')
    .order('heure_retrait', { ascending: true, nullsFirst: false });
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
  const lu = lireAdel((data || []).filter(l => !/signalement/i.test(l.enregistre_par || '')));
  majBandeauRappel(date, Object.keys(lu).length);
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
  if (langue.value !== 'fr') majTitre();
  chargerJour();
  chargerCommandes();
  db().channel('commandes-adel')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, chargerCommandes)
    .subscribe();
});
</script>

<template>
  <div :dir="langue === 'tn' ? 'rtl' : 'ltr'" :lang="{ fr: 'fr', it: 'it', tn: 'ar-TN' }[langue]" :class="{ tunisien: langue === 'tn' }">
  <a v-if="bandeauRappel" id="bandeau-rappel" href="#date-choisie" style="display:block;background:#C62828;color:#fff;border-radius:14px;padding:16px 18px;margin-bottom:16px;font-size:18px;font-weight:700;text-decoration:none;text-align:center;"><Icone e="⚠️" /> {{ t.rappel }}<br><small style="font-weight:500;opacity:.9;">{{ t.rappelSous }}</small></a>
  <PainsDeMie v-if="painsDeMieVisibles" :t="t" :nom="props.profil.nom" :rtl="langue === 'tn'" />
  <div v-if="messages.length" id="card-message" class="card" style="background:var(--jaune-clair, #FFF6DD);">
    <h2>{{ t.messageHugo }} <small id="date-message" style="font-weight:400;opacity:.6;font-size:14px;"></small></h2>
    <div id="contenu-message">
      <div v-for="m in messages" :key="m.id" class="cmd">
        <div v-if="m.tradition"><b><bdi>Tradition</bdi></b> : <bdi>{{ bac(m.tradition) }}</bdi></div>
        <div v-if="m.graines"><b><bdi>Graines</bdi></b> : <bdi>{{ bac(m.graines) }}</bdi></div>
        <div v-if="m.heritage"><b><bdi>Héritage</bdi></b> : <bdi>{{ bac(m.heritage) }}</bdi></div>
        <div v-if="m.note" style="margin-top:6px;">{{ m.note }}</div>
      </div>
    </div>
  </div>
  <div class="card">
    <h2>{{ t.sept }} <small id="date-7j" style="font-weight:400;opacity:.6;font-size:14px;">{{ date7j }}</small></h2>
    <div id="produit-7j">
      <p v-if="!sept" class="vide">{{ t.chargement }}</p>
      <p v-else-if="sept.erreur" class="vide">{{ t.erreur }}{{ sept.erreur }}</p>
      <p v-else-if="sept.vide" class="vide">{{ t.rienSept }}</p>
      <template v-else><div v-for="l in sept.lignes" :key="l.nom" class="cmd"><b><bdi>{{ l.nom }}</bdi></b> : <bdi>{{ bac(l.bacs) }}</bdi> <span style="opacity:.6;">(<bdi>{{ l.detail }}</bdi>)</span></div></template>
    </div>
  </div>
  <div class="card">
    <h2>{{ t.commandes }}</h2>
    <div id="commandes-jour">
      <p v-if="!commandes" class="vide">{{ t.chargement }}</p>
      <p v-else-if="commandes.erreur" class="vide">{{ t.erreur }}{{ commandes.erreur }}</p>
      <p v-else-if="!commandes.groupes.length" class="vide">{{ t.aucuneCommande }}</p>
      <template v-else>
        <div v-for="g in commandes.groupes" :key="g.cle" class="cmd">
          <b>{{ g.client }}</b><span class="heure">{{ g.heure ? g.heure.slice(0, 5) : '' }}</span>
          <div v-for="l in g.lignes" :key="l.id"><bdi>{{ l.quantite }} × {{ l.produit }}</bdi><template v-if="l.notes">{{ ' ' }}<small style="opacity:.6;">({{ l.notes }})</small></template></div>
        </div>
      </template>
    </div>
  </div>
  <div class="card">
    <div v-if="verrouille" id="bandeau-verrou" style="display:flex;align-items:center;gap:10px;background:var(--vert-clair, #E8F5E9);color:var(--vert-texte, #1B5E20);border-radius:12px;padding:12px 14px;margin-bottom:16px;font-weight:600;">
      <Icone e="✅" /> <span style="flex:1;">{{ t.dejaEnregistre }}</span>
      <button type="button" class="btn-modifier" style="border:none;background:var(--surface, #fff);border-radius:8px;padding:6px 12px;font-weight:700;" @click="deverrouiller">{{ t.modifier }}</button>
    </div>
    <label style="display:block;font-size:14px;opacity:.7;margin-bottom:6px;">{{ t.jour }}</label>
    <input id="date-choisie" v-model="jour" type="date" style="width:100%;padding:14px;font-size:18px;border-radius:12px;border:1px solid var(--bordure, #ddd);margin-bottom:20px;" @change="chargerJour">
    <template v-for="nom in PRODUITS" :key="nom">
      <div class="ligne">
        <span>{{ t.libelles[nom] }}<template v-if="nom === 'Tradition'">{{ ' ' }}<b>{{ t.aprem }}</b></template> <small style="font-weight:400;opacity:.6;">{{ t.enBacs }}</small></span>
        <input :id="'prod-' + nom" v-model="saisie[nom]" type="text" inputmode="decimal" placeholder="0" :disabled="verrouille">
      </div>
      <div :id="'pieces-' + nom" class="pieces">{{ textePieces(nom) }}</div>
      <!-- Pas cuites : tapées en bacs, enregistrées en pièces (×20) -->
      <div v-if="nom === 'Tradition'" class="ligne"><span>{{ t.pasCuite }} <b>{{ t.aprem }}</b> <small style="font-weight:400;opacity:.6;">{{ t.enBacs }}</small></span><input id="prod-pas-cuite" v-model="pasCuite" type="text" inputmode="decimal" placeholder="0" :disabled="verrouille"></div>
    </template>
    <div class="ligne"><span>{{ t.manque }}</span><select id="manque-bag-choix" v-model="manqueChoix" style="padding:10px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;" :disabled="verrouille"><option value="non">{{ t.non }}</option><option value="oui">{{ t.oui }}</option></select></div>
    <div v-show="manqueChoix === 'oui'" id="ligne-manque-bag" class="ligne"><span>{{ t.combien }} <small style="font-weight:400;opacity:.6;">{{ t.enPieces }}</small></span><input id="manque-bag-nb" ref="champManque" v-model="manqueNb" type="text" inputmode="decimal" :placeholder="t.exemple" :disabled="verrouille"></div>
  </div>
  <a href="recettes.html?atelier=boulangerie" class="card" style="display:flex; align-items:center; gap:14px; min-height:64px; text-decoration:none; color:inherit; font-size:18px; font-weight:600;">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--accent-dark,#A8135E);"><path d="M4 5h11a4 4 0 0 1 4 4v10H8a4 4 0 0 1-4-4z" /><path d="M8 9h7" /></svg><span style="flex:1;">{{ t.recettes }}</span><span class="fleche-lien" style="font-size:22px; color:var(--texte-2, #6B5B52);">›</span>
  </a>
  <!-- Choix de la langue : discret, en bas de page -->
  <nav class="choix-langue" aria-label="Langue">
    <button :aria-pressed="langue === 'fr'" :class="{ on: langue === 'fr' }" lang="fr" @click="choisirLangue('fr')">Français</button>
    <span aria-hidden="true">·</span>
    <button :aria-pressed="langue === 'it'" :class="{ on: langue === 'it' }" lang="it" @click="choisirLangue('it')">Italiano</button>
    <span aria-hidden="true">·</span>
    <button :aria-pressed="langue === 'tn'" :class="{ on: langue === 'tn' }" lang="ar-TN" @click="choisirLangue('tn')">تونسي</button>
  </nav>
  </div>
  <Teleport to="body">
    <button v-show="!verrouille" class="primary bouton-enregistrer" :dir="langue === 'tn' ? 'rtl' : 'ltr'" @click="enregistrer">{{ t.enregistrer }}</button>
    <div id="ok" :dir="langue === 'tn' ? 'rtl' : 'ltr'" :style="{ color: ok.couleur }"><template v-if="ok.texte"><template v-if="/^(✅|⚠️)/.test(ok.texte)"><Icone :e="ok.texte.startsWith('✅') ? '✅' : '⚠️'" />{{ ok.texte.replace(/^(✅|⚠️)/, '') }}</template><template v-else>{{ ok.texte }}</template></template></div>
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
/* Choix de la langue : petite ligne discrète en bas de page */
.choix-langue { display: flex; align-items: center; justify-content: center; gap: 4px; margin: 8px 0 0; color: var(--texte-2, #6B5B52); font-size: 14px; }
.choix-langue button { min-height: 44px; padding: 0 8px; border: none; background: none; color: inherit; font: 500 14px 'Inter', sans-serif; opacity: .7; cursor: pointer; }
.choix-langue button.on { opacity: 1; font-weight: 700; color: var(--texte, #241A14); }
/* Tunisien : écriture arabe, de droite à gauche ; les chiffres restent dans le bon sens */
.tunisien, #ok[dir="rtl"], .bouton-enregistrer[dir="rtl"] { font-family: 'Geeza Pro', 'Noto Sans Arabic', 'Segoe UI', Tahoma, 'Inter', sans-serif; }
.tunisien .card h2 { font-family: 'Geeza Pro', 'Noto Sans Arabic', 'Segoe UI', Tahoma, sans-serif; font-weight: 700; }
.tunisien .pieces { text-align: left; }
.tunisien input { direction: ltr; }
.tunisien .cmd .heure { float: left; }
.tunisien .fleche-lien { transform: scaleX(-1); }
</style>
