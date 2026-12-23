<!-- Depuis le calculateur : créer une tâche avec la quantité tapée (le chef seulement).
     Le texte de la tâche garde la quantité (« Pain surprise 5 kg de pâte ») :
     depuis la tâche, la recette s'ouvre à la même quantité. -->
<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { db } from '../../lib/supabase.js';
import { toastErreur, toastOk } from '../../lib/notif.js';
import { unSeulAppui } from '../../lib/unSeulAppui.js';

const props = defineProps({
  r: Object,        // la recette
  qte: String,      // quantité de la case principale, ex. « 5 » ou « 2,5 » (vide = rien de valable)
  quoi: String,     // « kg de farine », « kg de pâte », « bacs »
  pieces: String    // ex. « 20 pains » ou ''
});

const employes = ref([]);
const assigne = ref('');
const creee = ref(false);

const texte = computed(() => {
  if (!props.qte) return '';
  return props.r.nom + ' ' + props.qte + ' ' + props.quoi + (props.pieces ? ' (' + props.pieces + ')' : '');
});
// Une nouvelle quantité = on peut recréer une tâche
watch(texte, () => { creee.value = false; });

onMounted(async () => {
  const { data } = await db().from('employes').select('nom').eq('service', props.r.atelier || 'boulangerie').order('nom');
  employes.value = data || [];
});

const creer = unSeulAppui(async function() {
  if (!texte.value) return;
  const { error } = await db().from('taches').insert([{ description: texte.value, atelier: props.r.atelier || 'boulangerie', assigne_a: assigne.value || null, recette_id: props.r.id }]);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  creee.value = true;
  toastOk('Tâche créée' + (assigne.value ? ' pour ' + assigne.value : '') + '.');
});
</script>

<template>
  <div class="card mettre-tache">
    <h2>Mettre en tâche</h2>
    <p v-if="!texte" class="empty" style="margin:0;">Tape une quantité au-dessus.</p>
    <template v-else>
      <p class="apercu">{{ texte }}</p>
      <label for="tache-pour">Pour qui ?</label>
      <select id="tache-pour" v-model="assigne">
        <option value="">Tout le monde</option>
        <option v-for="e in employes" :key="e.nom" :value="e.nom">{{ e.nom }}</option>
      </select>
      <button class="primary" :disabled="creee" @click="creer">{{ creee ? 'Tâche créée' : 'Créer la tâche' }}</button>
    </template>
  </div>
</template>

<style scoped>
.mettre-tache { padding: 8px 22px 18px; }
.mettre-tache h2 { margin: 14px 0 8px; }
.apercu { margin: 0 0 12px; padding: 10px 14px; border-radius: 10px; background: var(--surface-2, #F6F1EC); font-weight: 600; }
.mettre-tache select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 16px; margin: 4px 0 12px; background: var(--surface, #fff); color: var(--texte, inherit); }
.mettre-tache button { width: 100%; }
.mettre-tache button:disabled { opacity: .6; }
</style>
