<!-- Page d'Adel : les pains de mie des fêtes (objectif au congélateur), jusqu'au 31 décembre.
     Mêmes données que la section « Fêtes de fin d'année » du congélateur (objectifs_fetes + congelateur_mouvements). -->
<script setup>
import { ref, onMounted } from 'vue';
import { db } from '@/lib/base.js';
import { toastErreur, toastOk } from '@/lib/notif.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';

const props = defineProps({ t: Object, nom: String });
const fetes = ref([]);
const charge = ref(false);
const erreur = ref('');
const qte = ref({});

async function charger() {
  const { data: obj, error } = await db().from('objectifs_fetes').select('*').order('ordre');
  if (error) { erreur.value = error.message; charge.value = true; return; }
  const noms = (obj || []).map(o => o.produit);
  const { data: mv } = noms.length ? await db().from('congelateur_mouvements').select('produit, type, quantite').in('produit', noms) : { data: [] };
  fetes.value = (obj || []).map(o => ({ ...o, stock: (mv || []).filter(m => m.produit === o.produit).reduce((s, m) => s + (m.type === 'entree' ? m.quantite : -m.quantite), 0) }));
  erreur.value = ''; qte.value = {}; charge.value = true;
}
onMounted(charger);

const pourcent = (f) => (f.objectif > 0 ? Math.min(100, Math.round(f.stock / f.objectif * 100)) : 0);
const reste = (f) => Math.max(0, (f.objectif || 0) - f.stock);

const bouger = unSeulAppui(async function(i, type) {
  const f = fetes.value[i];
  const n = parseInt(String(qte.value[i] || '').replace(/\D/g, ''), 10);
  if (!n) { toastErreur(props.t.mieTape); return; }
  if (type === 'sortie' && n > f.stock) { toastErreur(props.t.mieTrop + ' ' + f.stock); return; }
  const { error } = await db().from('congelateur_mouvements').insert([{ produit: f.produit, type, quantite: n, cree_par: props.nom, pour_le: null, note: 'page Adel' }]);
  if (error) { toastErreur(props.t.erreur + error.message); return; }
  toastOk((type === 'entree' ? '+' : '−') + n + ' ' + f.produit);
  charger();
});
</script>

<template>
  <div class="card pains-de-mie">
    <h2>{{ t.mieTitre }}</h2>
    <p class="explication">{{ t.mieMessage }}</p>
    <p v-if="!charge" class="vide">{{ t.chargement }}</p>
    <p v-else-if="erreur" class="vide">{{ t.erreur }}{{ erreur }}</p>
    <div v-for="(f, i) in fetes" v-else :key="f.produit" class="fete" :class="{ atteint: reste(f) === 0 && f.objectif }">
      <div class="fond" :style="{ width: pourcent(f) + '%' }"></div>
      <div class="l1"><b><bdi>{{ f.produit }}</bdi></b><span><b><bdi>{{ f.stock }}</bdi></b> / <bdi>{{ f.objectif || '—' }}</bdi></span></div>
      <div class="sous">{{ reste(f) > 0 ? t.mieReste + ' ' + reste(f) : t.mieAtteint }}</div>
      <div class="actions">
        <input v-model="qte[i]" type="text" inputmode="numeric" placeholder="0" :aria-label="f.produit">
        <button class="moins" @click="bouger(i, 'sortie')">− {{ t.mieRetirer }}</button>
        <button class="plus" @click="bouger(i, 'entree')">+ {{ t.mieAjouter }}</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pains-de-mie { border: 2px solid var(--accent, #D81B78); }
.explication { background: var(--rose-clair, #FCE4EF); border-radius: 12px; padding: 12px 14px; margin: 0 0 14px; font-size: 16px; line-height: 1.4; }
.fete { position: relative; overflow: hidden; border-radius: 14px; border: 1px solid var(--bordure, #eadfd6); padding: 14px; margin-bottom: 12px; background: var(--surface, #fff); }
.fete .fond { position: absolute; left: 0; top: 0; bottom: 0; background: var(--vert-clair, #E6F4E7); transition: width .4s cubic-bezier(.2,.8,.2,1); }
.fete > *:not(.fond) { position: relative; }
.l1 { display: flex; justify-content: space-between; font-size: 18px; }
.sous { font-size: 14px; opacity: .75; margin: 4px 0 10px; }
.atteint .sous { color: var(--vert-texte, #2E7D32); opacity: 1; font-weight: 600; }
.actions { display: flex; gap: 8px; }
.actions input { width: 76px; min-height: 48px; font-size: 18px; text-align: center; border-radius: 12px; border: 1px solid var(--bordure, #ddd); background: var(--surface, #fff); color: var(--texte, inherit); }
.actions button { flex: 1; min-height: 48px; border: none; border-radius: 12px; font-size: 16px; font-weight: 700; }
.actions .plus { background: #2E7D32; color: #fff; }
.actions .moins { background: var(--surface-2, #F6F1EC); color: var(--texte, #241A14); }
@media (prefers-reduced-motion: reduce) { .fete .fond { transition: none; } }
</style>
