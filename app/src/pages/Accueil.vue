<!-- Accueil : chaque tablette choisit son poste (boutique, labo boulangerie, labo pâtisserie…) -->
<script setup>
import Icone from '@/components/Icone.vue';

const POSTES = [
  { lien: 'boutique.html', e: '🛎️', titre: 'Boutique', sous: 'Prendre les commandes du jour' },
  { lien: 'labo.html?atelier=boulangerie', e: '🍞', titre: 'Labo — Boulangerie', sous: 'Tâches, commandes à préparer, DLC' },
  { lien: 'labo.html?atelier=patisserie', e: '🧁', titre: 'Labo — Pâtisserie', sous: 'Tâches, commandes à préparer, DLC' },
  { lien: 'courses.html', e: '🛒', titre: 'Commandes fournisseurs', sous: 'Commandes fournisseurs (Métro, Moulin, Esnault, Le Fort)' },
  { lien: 'couts.html', e: '💰', titre: 'Prix de revient', sous: 'Coût de production, marges et prix de vente conseillé' }
];
</script>

<template>
  <a v-for="p in POSTES" :key="p.lien" class="choice" :href="p.lien">
    <span class="emoji"><Icone :e="p.e" /></span>
    <span>
      <div class="label">{{ p.titre }}</div>
      <div class="sub">{{ p.sous }}</div>
    </span>
  </a>
</template>

<style>
/* (transition et effet d'appui des tuiles : donnés par theme.css, comme avant) */
body { min-height: 100vh; display: flex; flex-direction: column; }
header { padding: 32px 24px 28px; }
header p { margin: 8px 0 0; opacity: .75; }
main { flex: 1; padding: 24px; max-width: 640px; margin: 0 auto; width: 100%; display: flex; flex-direction: column; gap: 16px; }
a.choice {
  background: var(--surface); border-radius: var(--radius); padding: 24px;
  box-shadow: 0 2px 10px rgba(0,0,0,.06); text-decoration: none; color: var(--ink);
  display: flex; align-items: center; gap: 18px;
}
a.choice .emoji { font-size: 34px; }
a.choice .label { font-family: 'Fraunces', serif; font-size: 20px; font-weight: 600; }
a.choice .sub { font-size: 14px; opacity: .65; margin-top: 2px; }
footer { text-align: center; padding: 16px; font-size: 12px; opacity: .4; }
</style>
