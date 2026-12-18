<!-- Facture client : choix du client fidèle (Casino Shop, L'Escale) pour voir ses commandes et sa facture du mois.
     Fermée à l'apprentie. -->
<script setup>
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object });
const bloque = (props.profil.nom || '').trim().toLowerCase() === 'lola apprentie';
</script>

<template>
  <div v-if="bloque" id="verrou"><p>Cette page n'est pas accessible avec ce profil.</p></div>
  <template v-else>
    <a class="tuile" href="client-fidele.html?atelier=boulangerie"><span class="ico"><Icone e="📒" /></span><span><b>Casino Shop</b><small>Commandes et facture du mois</small></span></a>
    <a class="tuile" href="client-fidele.html?atelier=boulangerie&client=escale"><span class="ico"><Icone e="📒" /></span><span><b>L'Escale</b><small>Commandes et facture du mois</small></span></a>
  </template>
</template>

<style>
header { padding: 18px 20px; display: flex; align-items: center; gap: 14px; }
@media (min-width: 768px) { header { padding-left: 32px; padding-right: 32px; } } /* comme responsive.css */
header h1 { font-size: 21px; }
header a.home { display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border-radius: 50%; background: var(--accent); color: var(--texte, #241A14); text-decoration: none; font-size: 24px; }
.tuile { display: flex; align-items: center; gap: 16px; background: var(--surface); border-radius: var(--radius); padding: 22px; margin-bottom: 14px; box-shadow: 0 2px 8px rgba(0,0,0,.06); text-decoration: none; color: var(--ink); }
.tuile .ico { font-size: 36px; }
.tuile b { display: block; font-family: 'Fraunces', serif; font-size: 19px; }
.tuile small { opacity: .65; font-size: 13px; }
/* Profil non autorisé : message seul (main sans marge, comme l'ancien bloc hors de main) */
main:has(> #verrou) { padding: 0 !important; }
#verrou { max-width: 380px; margin: 60px auto; text-align: center; padding: 0 24px; }
</style>
