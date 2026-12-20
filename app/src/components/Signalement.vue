<!-- Petit bloc facultatif « Un produit a manqué ou été en trop ? » (même chose que signalement.js, en Vue).
     Il écrit dans la fiche de production du jour (colonnes manque, manque_heure, trop) sans toucher aux quantités. -->
<script setup>
import { getProfil } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const PRODUITS_SIGNALEMENT = [
  ['Baguettes', 'kg'], ['Tradition', 'pièce'], ['Graines', 'pièce'], ['Héritage', 'pièce'],
  ['Bûcheron', 'kg'], ['Viennoise', 'kg'], ['Complet', 'kg'], ['Viking', 'kg'], ['Seigle', 'kg'],
  ['Triple alliance', 'kg'], ["Pavé d'avoine", 'kg'], ['Pain marin', 'kg'], ["Brique d'épeautre", 'kg'], ['Pains au maïs', 'kg'],
  ['Pain de mie', 'pièce'], ['Pain de mie rond', 'pièce'], ['Seigle figue', 'kg'], ['Seigle noix', 'kg'],
  ['Seigle raisin', 'kg'], ['Châtaigne figue', 'kg'], ['Punchy', 'kg']
];

const produit = ref(PRODUITS_SIGNALEMENT[0][0]);
const type = ref(null);          // 'manque' | 'trop'
const heure = ref('');
const retour = ref({ texte: '', bon: true, icone: '' });
const liste = ref([]);

const dire = (texte, bon, icone) => { retour.value = { texte, bon, icone }; };

async function lister() {
  const { data } = await db().from('production_jour').select('id, produit, manque, manque_heure, trop')
    .eq('atelier', 'boulangerie').eq('date_production', dateLocale()).or('manque.eq.true,trop.eq.true');
  liste.value = (data || []).map(l => {
    const morceaux = [];
    if (l.manque) morceaux.push('manqué' + (l.manque_heure ? ' vers ' + l.manque_heure.replace(':', 'h') : ''));
    if (l.trop) morceaux.push('trop');
    return { id: l.id, texte: l.produit + ' : ' + morceaux.join(' · ') };
  });
}

async function retirer(l) {
  const { error } = await db().from('production_jour').update({ manque: false, manque_heure: null, trop: false }).eq('id', l.id);
  if (error) dire(' Pas retiré : ' + error.message, false, '⚠'); else lister();
}

const noter = unSeulAppui(async function() {
  if (!type.value) { dire(' Choisis « Ça a manqué » ou « Il y en a eu trop ».', false, '⚠'); return; }
  const p = produit.value;
  const unite = (PRODUITS_SIGNALEMENT.find(x => x[0] === p) || [, 'pièce'])[1];
  const date = dateLocale();
  const champs = type.value === 'manque' ? { manque: true, manque_heure: heure.value || null } : { trop: true };
  const nom = getProfil() ? getProfil().nom : '';
  const { data: ex, error: e1 } = await db().from('production_jour').select('id')
    .eq('produit', p).eq('atelier', 'boulangerie').eq('date_production', date).maybeSingle();
  if (e1) { dire(' Pas noté : ' + e1.message, false, '⚠'); return; }
  const { error } = ex
    ? await db().from('production_jour').update(champs).eq('id', ex.id)
    : await db().from('production_jour').insert([{ produit: p, unite, quantite: 0, date_production: date, atelier: 'boulangerie', enregistre_par: nom + ' (signalement)', ...champs }]);
  if (error) { dire(' Pas noté : ' + error.message, false, '⚠'); return; }
  dire(' Noté : ' + p + (type.value === 'manque' ? ' a manqué' : ' en trop'), true, '✅');
  lister();
});

onMounted(lister);
</script>

<template>
  <div id="card-signalement" class="card">
    <h2>Un produit a manqué ou été en trop ?</h2>
    <p style="margin:0 0 12px;font-size:14px;opacity:.7;">Facultatif. Ça sert à mieux prévoir les prochaines fois.</p>
    <select v-model="produit" style="width:100%;padding:14px;border-radius:12px;border:1px solid var(--bordure, #ddd);font-size:17px;margin-bottom:10px;">
      <option v-for="[nom] in PRODUITS_SIGNALEMENT" :key="nom" :value="nom">{{ nom }}</option>
    </select>
    <div style="display:flex;gap:8px;margin-bottom:10px;">
      <button type="button" style="flex:1;padding:14px 8px;border-radius:12px;border:2px solid var(--bordure, #ddd);background:var(--surface, #fff);font-size:16px;font-weight:600;" :style="{ borderColor: type === 'manque' ? '#D81B7B' : '#ddd' }" @click="type = 'manque'">Ça a manqué</button>
      <button type="button" style="flex:1;padding:14px 8px;border-radius:12px;border:2px solid var(--bordure, #ddd);background:var(--surface, #fff);font-size:16px;font-weight:600;" :style="{ borderColor: type === 'trop' ? '#D81B7B' : '#ddd' }" @click="type = 'trop'">Il y en a eu trop</button>
    </div>
    <label v-show="type === 'manque'" style="display:flex;align-items:center;gap:10px;margin-bottom:10px;font-size:16px;">Vers quelle heure ?
      <input v-model="heure" type="time" style="width:auto;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:17px;"></label>
    <button type="button" class="primary" @click="noter">Noter</button>
    <p style="text-align:center;font-weight:600;min-height:22px;margin:10px 0 0;" :style="{ color: retour.texte ? (retour.bon ? 'var(--vert-texte, #2E7D32)' : 'var(--rouge-texte, #B00020)') : '' }"><Icone v-if="retour.icone" :e="retour.icone" />{{ retour.texte }}</p>
    <div>
      <div v-for="l in liste" :key="l.id" style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--bordure, #eee);font-size:15px;">
        <span>{{ l.texte }}</span>
        <button type="button" style="border:1px solid var(--bordure, #ddd);background:var(--surface, #fff);border-radius:10px;padding:10px 14px;font-size:14px;min-height:44px;flex-shrink:0;" @click="retirer(l)">Retirer</button>
      </div>
    </div>
  </div>
</template>
