<!-- Boutique client : accès aux boutiques en ligne des clients (Casino, L'Escale) et à leur bandeau d'info.
     Réservé aux chefs et à Mathieu. -->
<script setup>
import Icone from '@/components/Icone.vue';
import BandeauInfoClients from '@/components/BandeauInfoClients.vue';

const props = defineProps({ profil: Object });
const nom = (props.profil.nom || '').trim().toLowerCase();
const autorise = props.profil.role === 'chef' || nom === 'mathieu';
</script>

<template>
  <div v-if="!autorise" id="verrou"><p>Cette page n'est pas accessible avec ce profil.</p></div>
  <template v-else>
    <a class="tuile" href="casino-admin.html"><span class="ico"><Icone e="🛍️" /></span><span><b>Boutique Casino</b><small>Produits, photos, demandes de retrait</small></span></a>
    <a class="tuile" href="escale-admin.html"><span class="ico"><Icone e="🛍️" /></span><span><b>Boutique L'Escale</b><small>Produits et photos</small></span></a>
    <BandeauInfoClients />
  </template>
</template>

<style>
header { padding: 18px 20px; display: flex; align-items: center; gap: 14px; }
@media (min-width: 768px) { header { padding-left: 32px; padding-right: 32px; } } /* comme responsive.css */
header h1 { font-size: 21px; }
header a.home { display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border-radius: 50%; background: var(--accent); color: var(--texte, #241A14); text-decoration: none; font-size: 24px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input[type=text], textarea { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
textarea { min-height: 70px; resize: vertical; }
.tuile { display: flex; align-items: center; gap: 16px; background: var(--surface); border-radius: var(--radius); padding: 22px; margin-bottom: 14px; box-shadow: 0 2px 8px rgba(0,0,0,.06); text-decoration: none; color: var(--ink); }
.tuile .ico { font-size: 36px; }
.tuile b { display: block; font-family: 'Fraunces', serif; font-size: 19px; }
.tuile small { opacity: .65; font-size: 13px; }
/* Profil non autorisé : message seul (main sans marge, comme l'ancien bloc hors de main) */
main:has(> #verrou) { padding: 0 !important; }
#verrou { max-width: 380px; margin: 60px auto; text-align: center; padding: 0 24px; }
</style>
