<!-- Pendant qu'on écrit une tâche : propose la recette dont le nom est dans le texte (v-model = id de la recette) -->
<script setup>
import { ref, watch } from 'vue';
import { recettesDansTexte, quantiteDansTexte } from '@/lib/taches.js';

const props = defineProps({ texte: String, modelValue: String });
const emit = defineEmits(['update:modelValue']);

const trouvees = ref([]);
let refusee = false;   // « Aucune » touché : on ne repropose pas automatiquement

function maj() {
  trouvees.value = recettesDansTexte(props.texte || '');
  let choisie = props.modelValue;
  if (choisie && !trouvees.value.some(r => r.id === choisie)) choisie = null;
  if (!trouvees.value.length) { choisie = null; refusee = false; }
  else if (!choisie && !refusee && trouvees.value.length === 1) choisie = trouvees.value[0].id;
  if (choisie !== props.modelValue) emit('update:modelValue', choisie || null);
}
function choisir(id) { refusee = !id; emit('update:modelValue', id); }
// texte vidé (tâche ajoutée) : on repart de zéro
watch(() => props.texte, (t) => { if (!t) refusee = false; maj(); });
defineExpose({ maj });

const qte = () => quantiteDansTexte(props.texte || '');
</script>

<template>
  <div id="suggestion-recette" class="suggestion-recette">
    <template v-if="trouvees.length">
      Recette liée :
      <button v-for="r in trouvees" :key="r.id" type="button" :class="{ on: r.id === modelValue }" @click="choisir(r.id)">{{ r.nom }}</button>
      <button type="button" :class="{ on: !modelValue }" @click="choisir(null)">Aucune</button>
      <span v-if="qte() && modelValue">· s'ouvrira pour {{ qte().q.replace('.', ',') }} {{ qte().u }}</span>
    </template>
  </div>
</template>

<style>
.suggestion-recette { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin: 8px 0 0; font-size: 14px; color: var(--texte-2, #6B5B52); }
.suggestion-recette button { min-height: 40px; border-radius: 99px; border: 1.5px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); padding: 0 14px; font-size: 14px; font-weight: 600; color: var(--texte, #241A14); font-family: inherit; }
.suggestion-recette button.on { border-color: #D81B7B; background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #A8135E); }
</style>
