<!-- Une ligne de la fiche de production : quantité, pièces estimées, « Manqué ? Trop ? » -->
<script setup>
import { computed } from 'vue';
import { nombre } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

// ligne = { valeur, manque, heure, trop, ouvert } (objet de la page, modifié directement ici)
const props = defineProps({ p: Object, i: Number, ligne: Object, pieces: String });

const alertes = computed(() => {
  const m = [];
  if (props.ligne.manque) m.push('manqué' + (props.ligne.heure ? ' vers ' + props.ligne.heure.replace(':', 'h') : ''));
  if (props.ligne.trop) m.push('trop');
  return m;
});
</script>

<template>
  <div class="bloc-produit">
    <div class="ligne-produit">
      <div class="nom">
        <span class="point" :class="{ ok: (nombre(ligne.valeur) || 0) > 0 }"></span>
        <span style="flex:none;">{{ p.nom }}{{ p.nom === 'Tradition' ? ' (matin)' : '' }}</span>
        <small>{{ p.unite === 'pièce' ? 'pièces' : 'kg de farine' }}</small>
      </div>
      <input :id="'prod-' + i" v-model="ligne.valeur" type="text" inputmode="decimal" autocomplete="off" placeholder="—" :aria-label="p.nom">
    </div>
    <div class="nb-pieces" v-text="pieces"></div>
    <button type="button" class="btn-alertes" :class="{ actif: alertes.length }" @click="ligne.ouvert = !ligne.ouvert">
      <Icone e="⚠" /> {{ alertes.length ? alertes.join(' · ') : 'Manqué ? Trop ?' }}
    </button>
    <div v-show="ligne.ouvert" class="zone-alertes">
      <label><input v-model="ligne.manque" type="checkbox"> Ça a manqué</label>
      <label v-show="ligne.manque" style="display:flex;">Vers quelle heure ? <input v-model="ligne.heure" type="time"></label>
      <label><input v-model="ligne.trop" type="checkbox"> Il y en a eu trop</label>
    </div>
  </div>
</template>
