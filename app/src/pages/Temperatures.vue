<!-- Relevé des températures : 3 relevés par jour (matin, midi, soir) pour chaque équipement froid -->
<script setup>
import { toastErreur } from '@/lib/notif.js';
import { telechargerPDF } from '@/lib/pdf.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, onMounted } from 'vue';
import { db, dateLocale, dateFr, jourLong, nombre } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object, atelier: String });

const EQUIPEMENTS = {
  patisserie: ['Chambre négatif -18°C', 'Tour laminoirs', 'Tour chefcut', 'Tour Guillaume', 'Congélateur Guillaume', 'Congélateur laminoir', 'Frigo (devant les fours)'],
  boulangerie: ['Chambre froide', 'Chambre de pousse 1', 'Chambre de pousse 2']
};
const MOMENTS = [{ cle: 'matin', nom: 'Matin' }, { cle: 'midi', nom: 'Midi' }, { cle: 'soir', nom: 'Soir' }];
const equipements = EQUIPEMENTS[props.atelier];

// valeurs[équipement][moment] = texte tapé
const valeurs = ref(Object.fromEntries(equipements.map(eq => [eq, { matin: '', midi: '', soir: '' }])));
const historique = ref([]);
const chargementHisto = ref(true);
const enCours = ref(false);
const message = ref({ texte: '', bon: true });

const remplis = (eq) => MOMENTS.filter(m => String(valeurs.value[eq][m.cle]).trim() !== '').length;
const saisis = computed(() => equipements.reduce((s, eq) => s + remplis(eq), 0));
const total = equipements.length * MOMENTS.length;
const complets = computed(() => equipements.filter(eq => remplis(eq) === MOMENTS.length).length);

// Historique regroupé par jour : [{ date, par, lignes: [{ eq, texte }] }]
const historiqueParJour = computed(() => {
  const jours = {};
  historique.value.forEach(r => { ((jours[r.date_releve] ??= {})[r.equipement] ??= []).push(r); });
  return Object.keys(jours).sort().reverse().map(date => ({
    date,
    par: [...new Set(Object.values(jours[date]).flat().map(r => r.enregistre_par).filter(Boolean))].join(', '),
    lignes: Object.entries(jours[date]).map(([eq, rs]) => ({
      eq,
      texte: rs.slice().sort((a, b) => MOMENTS.findIndex(m => m.cle === a.moment) - MOMENTS.findIndex(m => m.cle === b.moment))
        .map(r => `${r.moment} ${r.temperature}°`).join(' · ')
    }))
  }));
});

function afficherMessage(texte, bon) {
  message.value = { texte, bon };
  clearTimeout(afficherMessage.t);
  afficherMessage.t = setTimeout(() => { message.value.texte = ''; }, bon ? 4000 : 8000);
}

async function chargerDuJour() {
  const { data } = await db().from('temperatures').select('*').eq('atelier', props.atelier).eq('date_releve', dateLocale());
  (data || []).forEach(r => { if (valeurs.value[r.equipement]) valeurs.value[r.equipement][r.moment] = String(r.temperature); });
}

async function chargerHistorique() {
  const limite = new Date(); limite.setMonth(limite.getMonth() - 3);
  const { data, error } = await db().from('temperatures').select('*').eq('atelier', props.atelier)
    .gte('date_releve', dateLocale(limite)).order('date_releve', { ascending: false });
  chargementHisto.value = false;
  if (error) { toastErreur(error.message); return; }
  historique.value = data || [];
}

const enregistrer = unSeulAppui(async function() {
  const lignes = [];
  equipements.forEach(eq => MOMENTS.forEach(m => {
    const t = nombre(valeurs.value[eq][m.cle]);
    if (t !== null) lignes.push({ equipement: eq, moment: m.cle, temperature: t, atelier: props.atelier, date_releve: dateLocale(), enregistre_par: props.profil?.nom || null });
  }));
  if (!lignes.length) { afficherMessage('Merci de renseigner au moins une température.', false); return; }
  enCours.value = true;
  const { error } = await db().from('temperatures').upsert(lignes, { onConflict: 'equipement,moment,atelier,date_releve' });
  enCours.value = false;
  if (error) { afficherMessage('Erreur : ' + error.message, false); return; }
  afficherMessage('Relevé enregistré.', true);
  chargerHistorique();
});

function telechargerPdf() {
  if (!historique.value.length) { afficherMessage('Aucun relevé à télécharger.', false); return; }
  const lignes = historique.value.map(r => [r.equipement, MOMENTS.find(m => m.cle === r.moment)?.nom || '', r.temperature, dateFr(r.date_releve), r.enregistre_par || '']);
  telechargerPDF('temperatures_' + props.atelier + '_' + dateLocale(), 'Relevés de température', ['Équipement', 'Moment', 'Température (°C)', 'Date', 'Enregistré par'], lignes);
}

onMounted(() => {
  chargerDuJour();
  chargerHistorique();
  db().channel('temperatures-' + props.atelier)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'temperatures' }, chargerHistorique)
    .subscribe();
});
</script>

<template>
  <div class="jour-nav"><span class="date">{{ jourLong() }}</span></div>

  <div class="kpis">
    <div class="kpi sombre">
      <div class="t">Relevés saisis</div>
      <div class="v">{{ saisis }}<small> / {{ total }}</small></div>
      <div class="barre" style="background:rgba(255,255,255,.2);"><i :style="{ width: Math.round(saisis / total * 100) + '%' }"></i></div>
    </div>
    <div class="kpi">
      <div class="t">Équipements complets</div>
      <div class="v">{{ complets }}<small> / {{ equipements.length }}</small></div>
    </div>
  </div>

  <div v-for="eq in equipements" :key="eq" class="equip">
    <div class="nom"><span class="point" :class="{ ok: remplis(eq) === MOMENTS.length }"></span>{{ eq }}</div>
    <div class="moments">
      <div v-for="m in MOMENTS" :key="m.cle">
        <label :for="eq + m.cle">{{ m.nom }}</label>
        <input :id="eq + m.cle" v-model="valeurs[eq][m.cle]" type="text" inputmode="decimal" placeholder="°C">
      </div>
    </div>
  </div>

  <details class="repli">
    <summary>Historique <small>&nbsp;· 3 derniers mois</small></summary>
    <div class="corps">
      <p v-if="chargementHisto" class="empty">Chargement...</p>
      <p v-else-if="!historique.length" class="empty">Aucun relevé sur les 3 derniers mois.</p>
      <div v-for="j in historiqueParJour" :key="j.date" class="jour-histo">
        <b>{{ dateFr(j.date) }}<span v-if="j.par" class="par"> · {{ j.par }}</span></b>
        <div v-for="l in j.lignes" :key="l.eq" class="l"><span>{{ l.eq }}</span><span>{{ l.texte }}</span></div>
      </div>
      <button class="secondaire" @click="telechargerPdf"><Icone e="⬇" /> Télécharger la liste (PDF)</button>
    </div>
  </details>

  <Teleport to="body">
    <div v-if="message.texte" class="message-temp" :style="{ color: message.bon ? 'var(--vert-texte, #2E7D32)' : 'var(--rouge-texte, #B00020)' }">{{ message.texte }}</div>
    <div class="barre-bas"><button :disabled="enCours" @click="enregistrer">{{ enCours ? 'Enregistrement...' : 'Enregistrer' }}</button></div>
  </Teleport>
</template>

<style>
main { padding-bottom: 130px; }
.jour-nav { display: flex; align-items: center; justify-content: space-between; margin: 4px 0 16px; gap: 10px; }
.jour-nav .date { font-family: 'Fraunces', serif; font-size: 24px; font-weight: 600; }
.kpis { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; }
.kpi { border-radius: 20px; padding: 16px 18px; background: var(--surface, #fff); box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.kpi .t { font-size: 13px; font-weight: 600; color: var(--texte-2, #6B5B52); }
.kpi .v { font-family: 'Fraunces', serif; font-size: 42px; font-weight: 600; line-height: 1.05; margin-top: 4px; }
.kpi .v small { font-size: 20px; color: var(--texte-2, #6B5B52); font-weight: 600; }
.kpi .barre { height: 8px; border-radius: 99px; background: var(--surface-2, #EBE3D9); margin-top: 10px; }
.kpi .barre i { display: block; height: 8px; border-radius: 99px; background: var(--accent); }
.kpi.sombre { background: var(--sombre, #2A1D18); color: #F7F2EC; }
.kpi.sombre .v small { color: #F7F2EC; opacity: .75; }
.kpi.sombre .t { color: #F7F2EC; opacity: .85; }
.equip { background: var(--surface, #fff); border-radius: 18px; padding: 14px 18px 16px; margin-bottom: 12px; box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.equip .nom { display: flex; align-items: center; gap: 10px; font-size: 17px; font-weight: 600; margin-bottom: 10px; }
.point { width: 10px; height: 10px; border-radius: 50%; background: var(--bordure, #CFC4B8); flex: none; }
.point.ok { background: #2E7D32; }
.moments { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.moments label { display: block; font-size: 12px; font-weight: 600; color: var(--texte-2, #6B5B52); text-transform: uppercase; letter-spacing: .04em; margin-bottom: 4px; text-align: center; }
.moments input { width: 100%; height: 52px; text-align: center; font-size: 20px; font-weight: 700; border: 1px solid var(--bordure, #E2D8CD); background: var(--fond, #F7F2EC); border-radius: 12px; padding: 0 4px; font-family: inherit; }
.moments input:focus { background: var(--surface, #fff); border-color: var(--accent); outline: none; }
.repli { background: var(--surface, #fff); border-radius: 18px; margin-bottom: 12px; box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.repli > summary { list-style: none; min-height: 60px; padding: 0 22px; display: flex; align-items: center; justify-content: space-between; font-size: 17px; font-weight: 600; cursor: pointer; }
.repli > summary small { font-weight: 500; color: var(--texte-2, #6B5B52); font-size: 13px; }
.repli > summary::-webkit-details-marker { display: none; }
.repli > summary::after { content: '⌄'; font-size: 22px; color: var(--texte-2, #6B5B52); transition: transform .2s; }
.repli[open] > summary::after { transform: rotate(180deg); }
.repli > .corps { padding: 0 22px 20px; }
.jour-histo { padding: 10px 0; border-top: 1px solid var(--bordure, #F0E9E0); font-size: 14px; }
.jour-histo b { display: block; margin-bottom: 4px; font-size: 15px; }
.jour-histo .par { font-weight: 400; color: var(--texte-2, #6B5B52); }
.jour-histo .l { display: flex; justify-content: space-between; gap: 10px; padding: 2px 0; }
.jour-histo .l span:last-child { color: var(--texte-2, #6B5B52); text-align: right; }
.barre-bas { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; padding: 14px 20px calc(18px + env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--fond, #FAF7F2) 70%, rgba(250,247,242,0)); max-width: 700px; margin: 0 auto; }
.barre-bas button { width: 100%; height: 56px; margin: 0; border: none; border-radius: 18px; background: var(--accent); color: #fff !important; font-weight: 700; font-size: 18px; box-shadow: 0 8px 20px rgba(216,27,123,.28); }
.barre-bas button:disabled { opacity: .5; }
.message-temp { position: fixed; left: 20px; right: 20px; bottom: 92px; z-index: 31; max-width: 660px; margin: 0 auto; text-align: center; font-weight: 600; border-radius: 14px; padding: 12px; background: var(--surface, #fff); box-shadow: 0 6px 20px rgba(0,0,0,.15); }
</style>
