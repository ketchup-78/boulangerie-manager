<!-- Page d'Adel : les pains de mie des fêtes (objectif au congélateur), jusqu'au 31 décembre.
     Mêmes données que la section « Fêtes de fin d'année » du congélateur (objectifs_fetes + congelateur_mouvements). -->
<script setup>
import { ref, onMounted } from 'vue';
import { db } from '@/lib/base.js';
import { toastErreur, toastOk } from '@/lib/notif.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';

const props = defineProps({ t: Object, nom: String, rtl: Boolean });
const fetes = ref([]);
const charge = ref(false);
const erreur = ref('');
const qte = ref({});
// Le message de Hugo s'ouvre en fenêtre à chaque ouverture de la page (jusqu'au 31 décembre)
const popup = ref(true);
const carte = ref(null);
function voir() { popup.value = false; carte.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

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
  <Teleport to="body">
    <div v-if="popup" class="voile-mie" role="dialog" aria-modal="true" :aria-label="t.mieTitre" @click.self="popup = false">
      <div class="fenetre-mie" :dir="rtl ? 'rtl' : 'ltr'">
        <h3>{{ t.mieTitre }}</h3>
        <p>{{ t.mieMessage }}</p>
        <div v-if="charge && !erreur" class="mini">
          <div v-for="f in fetes" :key="f.produit"><bdi>{{ f.produit }}</bdi> : <b><bdi dir="ltr">{{ f.stock }} / {{ f.objectif || '—' }}</bdi></b></div>
        </div>
        <button class="ok" @click="voir">{{ t.mieOk }}</button>
      </div>
    </div>
  </Teleport>
  <div ref="carte" class="card pains-de-mie">
    <h2>{{ t.mieTitre }}</h2>
    <p class="explication">{{ t.mieMessage }}</p>
    <p v-if="!charge" class="vide">{{ t.chargement }}</p>
    <p v-else-if="erreur" class="vide">{{ t.erreur }}{{ erreur }}</p>
    <div v-for="(f, i) in fetes" v-else :key="f.produit" class="fete" :class="{ atteint: reste(f) === 0 && f.objectif }">
      <div class="fond" :style="{ width: pourcent(f) + '%' }"></div>
      <div class="l1"><b><bdi>{{ f.produit }}</bdi></b><span><bdi dir="ltr"><b>{{ f.stock }}</b> / {{ f.objectif || '—' }}</bdi></span></div>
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
@media (prefers-reduced-motion: reduce) { .fete .fond { transition: none; } .fenetre-mie { animation: none; } }
.voile-mie { position: fixed; inset: 0; top: 96px; z-index: 1000; background: rgba(20,12,8,.55); display: flex; align-items: flex-end; justify-content: center; padding: 16px; }
.fenetre-mie { width: 100%; max-width: 480px; background: var(--surface, #fff); color: var(--texte, #241A14); border-radius: 24px; padding: 22px 20px 18px; box-shadow: 0 20px 60px rgba(0,0,0,.35); animation: monte-mie .35s cubic-bezier(.2,.8,.2,1); margin-bottom: env(safe-area-inset-bottom); }
.fenetre-mie h3 { margin: 0 0 10px; font-size: 21px; }
.fenetre-mie p { margin: 0 0 14px; font-size: 17px; line-height: 1.45; }
.fenetre-mie .mini { background: var(--surface-2, #F6F1EC); border-radius: 12px; padding: 10px 14px; margin-bottom: 16px; font-size: 16px; line-height: 1.6; }
.fenetre-mie .ok { width: 100%; min-height: 52px; border: none; border-radius: 14px; background: var(--accent, #D81B78); color: #fff; font-size: 17px; font-weight: 700; }
@keyframes monte-mie { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
</style>
