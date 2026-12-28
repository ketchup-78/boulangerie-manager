<!-- Accueil : chaque tablette choisit son poste (boutique, labo boulangerie, labo pâtisserie…) -->
<script setup>
import { apparence as apparenceActuelle, changerApparence } from '@/lib/apparence.js';
import { ref } from 'vue';
import { getProfil } from '@/lib/profil.js';
import Icone from '@/components/Icone.vue';

const POSTES = [
  { lien: 'boutique.html', e: '🛎️', titre: 'Boutique', sous: 'Prendre les commandes du jour' },
  { lien: 'labo.html?atelier=boulangerie', e: '🍞', titre: 'Labo — Boulangerie', sous: 'Tâches, commandes à préparer, DLC' },
  { lien: 'labo.html?atelier=patisserie', e: '🧁', titre: 'Labo — Pâtisserie', sous: 'Tâches, commandes à préparer, DLC' },
  { lien: 'courses.html', e: '🛒', titre: 'Commandes fournisseurs', sous: 'Commandes fournisseurs (Métro, Moulin, Esnault, Le Fort)' },
  { lien: 'depannage.html', e: '🔧', titre: 'Dépannage', sous: 'Panifour, Rav Froid, électricien : appeler et références des machines' },
  { lien: 'couts.html', e: '💰', titre: 'Prix de revient', sous: 'Coût de production, marges et prix de vente conseillé', hugo: true }
].filter(p => !p.hugo || (getProfil()?.nom || '').trim().toLowerCase() === 'hugo');   // « Prix de revient » : visible seulement pour Hugo

// Mode clair / sombre de cet appareil (apparence.js)
const apparence = ref(apparenceActuelle());
function choisir(mode) { changerApparence(mode); apparence.value = mode; }
</script>

<template>
  <a v-for="p in POSTES" :key="p.lien" class="choice" :href="p.lien">
    <span class="emoji"><Icone :e="p.e" /></span>
    <span>
      <div class="label">{{ p.titre }}</div>
      <div class="sub">{{ p.sous }}</div>
    </span>
  </a>

  <div class="apparence">
    <span class="titre-apparence">Apparence de cet appareil</span>
    <div class="segments" role="radiogroup" aria-label="Apparence">
      <button role="radio" :aria-checked="apparence === 'clair'" :class="{ on: apparence === 'clair' }" @click="choisir('clair')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>
        Clair
      </button>
      <button role="radio" :aria-checked="apparence === 'sombre'" :class="{ on: apparence === 'sombre' }" @click="choisir('sombre')">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>
        Sombre
      </button>
    </div>
  </div>
</template>

<style>
/* (transition et effet d'appui des tuiles : donnés par theme.css, comme avant) */
body { min-height: 100vh; display: flex; flex-direction: column; }
header { padding: 32px 24px 28px; }
header p { margin: 8px 0 0; opacity: .75; }
main { flex: 1; padding: 20px; max-width: 640px; margin: 0 auto; width: 100%; display: flex; flex-direction: column; gap: 16px; }
a.choice {
  background: var(--surface); border-radius: var(--radius); padding: 24px;
  box-shadow: 0 2px 10px rgba(0,0,0,.06); text-decoration: none; color: var(--ink);
  display: flex; align-items: center; gap: 18px;
}
a.choice .emoji { font-size: 34px; }
a.choice .label { font-family: 'Fraunces', serif; font-size: 20px; font-weight: 600; }
a.choice .sub { font-size: 14px; opacity: .65; margin-top: 2px; }
.apparence { margin-top: 8px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.titre-apparence { font-size: 14px; font-weight: 600; color: var(--texte-2, #6B5B52); }
.segments { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: var(--surface-2, #EFE7D9); }
.segments button { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 16px; border: none; border-radius: 11px; background: none; color: var(--texte-2, #6B5B52); font: 600 15px 'Inter', sans-serif; cursor: pointer; }
.segments button.on { background: var(--surface, #fff); color: var(--texte, #241A14); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
footer { text-align: center; padding: 16px; font-size: 12px; opacity: .4; }
</style>
