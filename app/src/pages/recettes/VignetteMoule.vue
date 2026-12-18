<!-- Petite vignette du moule (photo + nom), touchée → photo agrandie -->
<script setup>
defineProps({ moule: Object });
const emit = defineEmits(['agrandir']);
</script>

<template>
  <div class="vig-moule" @click="moule.photo_url && emit('agrandir', moule.photo_url)">
    <img v-if="moule.photo_url" :src="moule.photo_url" alt="">
    <span v-else style="padding:0 8px;color:var(--texte-2, #8a7d74);display:flex;"><svg class="ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="2"/><path d="M7 9V7h10v2"/></svg></span>
    <span>{{ moule.nom }}</span>
  </div>
</template>
