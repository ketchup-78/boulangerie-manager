<!-- Icône sobre à partir d'un emoji : <Icone e="🛒" /> (mêmes dessins que le reste du site) -->
<script setup>
import { iconeSvg } from '@/lib/icones.js';
defineProps({ e: String });
</script>

<template>
  <span class="ico-txt" aria-hidden="true" v-html="iconeSvg(e)"></span>
</template>
