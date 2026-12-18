<!-- Icône sobre à partir d'un emoji : <Icone e="🛒" /> (mêmes dessins que le reste du site) -->
<script setup>
defineProps({ e: String });
</script>

<template>
  <span class="ico-txt" aria-hidden="true" v-html="window.iconeSvg ? window.iconeSvg(e) : ''"></span>
</template>
