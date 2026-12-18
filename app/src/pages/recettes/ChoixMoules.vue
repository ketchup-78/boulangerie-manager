<!-- Choix d'un moule (vignettes qui défilent) : « Aucun » + les moules enregistrés -->
<script setup>
defineProps({ moules: Array, choisi: String });
const emit = defineEmits(['choisir']);
</script>

<template>
  <p v-if="!moules.length" class="empty" style="padding:4px 0;">Aucun moule enregistré. Ajoute-les dans « Nos moules ».</p>
  <div v-else class="choix-moules">
    <button type="button" :class="{ on: !choisi }" @click="emit('choisir', null)"><div class="vig">—</div>Aucun</button>
    <button v-for="m in moules" :key="m.id" type="button" :class="{ on: choisi === m.id }" @click="emit('choisir', m.id)">
      <div class="vig" :style="m.photo_url ? { backgroundImage: `url('${m.photo_url}')` } : {}">
        <svg v-if="!m.photo_url" class="ico" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="2"/><path d="M7 9V7h10v2"/></svg>
      </div>{{ m.nom }}
    </button>
  </div>
</template>
