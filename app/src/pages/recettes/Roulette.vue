<!-- Roulette (chef, boulangerie) : tire au sort une recette qu'on ne fait pas souvent.
     Les recettes cochées « dans la roulette » sont tirées en priorité si on ne les a pas faites depuis longtemps
     (date de la dernière tâche faite avec cette recette). -->
<script setup>
import { toastErreur, toastOk } from '@/lib/notif.js';
import { ref, computed, onMounted } from 'vue';
import { db } from '@/lib/base.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';

const props = defineProps({ recettes: Array });   // toutes les recettes de la boulangerie
const emit = defineEmits(['voir']);

const dansRoulette = computed(() => props.recettes.filter(r => r.roulette));
const derniereFois = ref({});     // id de recette → date de la dernière tâche faite
const tiree = ref(null);          // recette tirée
const nomAffiche = ref('');       // nom qui défile pendant le tirage
const tourne = ref(false);
const tacheCreee = ref(false);
const reglages = ref(false);

async function chargerDernieresFois() {
  const ids = dansRoulette.value.map(r => r.id);
  if (!ids.length) return;
  const { data } = await db().from('taches').select('recette_id, termine_a').eq('fait', true).in('recette_id', ids);
  const d = {};
  (data || []).forEach(t => { if (t.termine_a && (!d[t.recette_id] || t.termine_a > d[t.recette_id])) d[t.recette_id] = t.termine_a; });
  derniereFois.value = d;
}

const joursDepuis = (r) => {
  const d = derniereFois.value[r.id];
  return d ? Math.floor((Date.now() - new Date(d)) / 86400000) : null;
};
function depuisTexte(r) {
  const j = joursDepuis(r);
  if (j === null) return 'Jamais faite avec une tâche';
  if (j === 0) return 'Faite aujourd\'hui';
  if (j === 1) return 'Faite hier';
  return `Faite il y a ${j} jours`;
}

// Tirage pondéré : plus une recette n'a pas été faite depuis longtemps, plus elle a de chances (jamais faite = maximum)
function piocher() {
  const choix = dansRoulette.value.filter(r => dansRoulette.value.length < 2 || r.id !== tiree.value?.id);
  const poids = choix.map(r => { const j = joursDepuis(r); return j === null ? 90 : Math.min(j, 90) + 3; });
  let x = Math.random() * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < choix.length; i++) { x -= poids[i]; if (x <= 0) return choix[i]; }
  return choix[choix.length - 1];
}

// Les noms défilent de plus en plus lentement, puis s'arrêtent sur la recette tirée
function lancer() {
  if (tourne.value || !dansRoulette.value.length) return;
  const gagnante = piocher();
  tourne.value = true; tacheCreee.value = false; tiree.value = null;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const etapes = reduit ? 1 : 16;
  let i = 0;
  const suivant = () => {
    i++;
    if (i >= etapes) { nomAffiche.value = gagnante.nom; tiree.value = gagnante; tourne.value = false; navigator.vibrate?.(15); return; }
    const liste = dansRoulette.value;
    nomAffiche.value = liste[Math.floor(Math.random() * liste.length)].nom;
    setTimeout(suivant, 40 + i * i * 1.1);
  };
  suivant();
}

// Crée la tâche pour le labo boulangerie, avec la recette liée
const enFaireUneTache = unSeulAppui(async function () {
  const r = tiree.value;
  if (!r) return;
  const { error } = await db().from('taches').insert([{ description: r.nom, atelier: 'boulangerie', assigne_a: null, recette_id: r.id }]);
  if (error) { toastErreur('La tâche n\'a pas pu être créée : ' + error.message, enFaireUneTache); return; }
  tacheCreee.value = true;
  toastOk('Tâche ajoutée au labo boulangerie');
});

// Cocher / décocher une recette dans la roulette
async function basculer(r, voulu = !r.roulette) {
  r.roulette = voulu;
  const { error } = await db().from('recettes').update({ roulette: voulu }).eq('id', r.id);
  if (error) {
    // Avec un réseau faible, l'enregistrement peut avoir réussi même si la réponse s'est perdue :
    // on relit la vraie valeur avant d'annuler la coche
    await new Promise(ok => setTimeout(ok, 1500));
    const { data } = await db().from('recettes').select('roulette').eq('id', r.id).maybeSingle();
    if (data && data.roulette === voulu) { apresBascule(r); return; }
    r.roulette = data ? data.roulette : !voulu;
    toastErreur('Pas enregistré : ' + error.message, () => basculer(r, voulu));
    return;
  }
  apresBascule(r);
}
function apresBascule(r) {
  if (r.roulette) chargerDernieresFois();
  if (tiree.value && !r.roulette && tiree.value.id === r.id) tiree.value = null;
}

onMounted(chargerDernieresFois);
</script>

<template>
  <details class="repli" id="card-roulette">
    <summary>
      <span class="t-ico">
        <svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/></svg>
        Roulette des recettes
        <small class="sous-titre">{{ '\u00a0· ' + dansRoulette.length + ' recette' + (dansRoulette.length > 1 ? 's' : '') }}</small>
      </span>
    </summary>
    <div class="corps">
      <p class="explication">Quand tu as le temps, lance la roulette : elle choisit une recette qu'on ne fait pas souvent, en priorité celles faites il y a longtemps.</p>

      <div class="cadran" :class="{ tourne, fini: tiree }" aria-live="polite">
        <span v-if="nomAffiche" class="nom-tire">{{ nomAffiche }}</span>
        <span v-else class="vide">{{ dansRoulette.length ? 'Prêt ?' : 'Coche d\'abord des recettes ci-dessous' }}</span>
        <span v-if="tiree" class="depuis">{{ depuisTexte(tiree) }}</span>
      </div>

      <button class="primary" :disabled="tourne || !dansRoulette.length" @click="lancer">{{ tiree ? 'Relancer' : 'Lancer la roulette' }}</button>
      <div v-if="tiree" class="actions">
        <button class="btn-s" @click="emit('voir', tiree.id)">Voir la recette</button>
        <button class="btn-s" :disabled="tacheCreee" @click="enFaireUneTache">{{ tacheCreee ? 'Tâche créée' : 'Créer la tâche' }}</button>
      </div>

      <button class="lien-reglages" :aria-expanded="reglages" @click="reglages = !reglages">
        {{ reglages ? 'Fermer le choix des recettes' : 'Choisir les recettes de la roulette' }}
      </button>
      <div v-if="reglages" class="choix">
        <label v-for="r in recettes" :key="r.id" class="choix-ligne">
          <input type="checkbox" :checked="r.roulette" @change="basculer(r, $event.target.checked)">
          <span>{{ r.nom }}</span>
        </label>
      </div>
    </div>
  </details>
</template>

<style>
#card-roulette .sous-titre { font-weight: 500; color: var(--texte-2, #6B5B52); font-size: 13px; }
#card-roulette .explication { margin: 0 0 12px; font-size: 15px; color: var(--texte-2, #6B5B52); }
#card-roulette .cadran { min-height: 108px; border-radius: 16px; background: var(--surface-2, #F0E9E0); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 16px; text-align: center; transition: background .25s, box-shadow .25s; }
#card-roulette .cadran.fini { background: var(--rose-clair, #FBE4F0); box-shadow: inset 0 0 0 2px var(--accent); }
#card-roulette .nom-tire { font-family: 'Fraunces', serif; font-size: 26px; font-weight: 600; line-height: 1.15; color: var(--texte, #241A14); }
#card-roulette .cadran.tourne .nom-tire { opacity: .6; }
#card-roulette .vide { font-size: 15px; color: var(--texte-2, #6B5B52); }
#card-roulette .depuis { font-size: 13px; font-weight: 600; color: var(--accent-texte, #A8135E); }
#card-roulette .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 10px; }
#card-roulette .actions .btn-s { margin: 0; width: 100%; min-height: 48px; }
#card-roulette .lien-reglages { display: block; margin: 14px auto 0; min-height: 44px; border: none; background: none; color: var(--accent-texte, #A8135E); font: 600 15px 'Inter', sans-serif; cursor: pointer; }
#card-roulette .choix { margin-top: 6px; max-height: 320px; overflow-y: auto; border-top: 1px solid var(--bordure, #ebe3d9); }
#card-roulette .choix-ligne { display: flex; align-items: center; gap: 12px; min-height: 48px; margin: 0; border-bottom: 1px solid var(--bordure, #ebe3d9); font-size: 16px; cursor: pointer; }
#card-roulette .choix-ligne input { width: 22px; height: 22px; flex: none; accent-color: var(--accent); }
</style>
