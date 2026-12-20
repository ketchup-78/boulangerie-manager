<!-- Commande magasin, côté labo pâtissier : demandes des vendeuses à faire + total du mois -->
<script setup>
import { toastErreur, infoSousBouton } from '@/lib/notif.js';
import { telechargerPDF } from '@/lib/pdf.js';
import { ref, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const demandes = ref(null);       // null = chargement
const erreurDemandes = ref('');
const totauxMois = ref(null);     // [{ produit, total }]
const erreurTotal = ref('');

// Demandes pas encore faites, de la plus ancienne à la plus récente
async function chargerDemandes() {
  const { data, error } = await db()
    .from('demandes_magasin')
    .select('*')
    .eq('fait', false)
    .order('created_at', { ascending: true });
  if (error) { erreurDemandes.value = error.message; return; }
  erreurDemandes.value = '';
  demandes.value = data || [];
}

// La ligne disparaît tout de suite, puis on enregistre « fait »
async function marquerFait(id) {
  demandes.value = demandes.value.filter(d => d.id !== id);
  const { error } = await db().from('demandes_magasin').update({ fait: true }).eq('id', id);
  if (error) toastErreur('Erreur : ' + error.message);
}

// Total par produit de tout ce qui a été demandé ce mois-ci (faits ou non)
async function chargerTotalMois() {
  const maintenant = new Date();
  const premierJour = dateLocale(new Date(maintenant.getFullYear(), maintenant.getMonth(), 1));
  const dernierJour = dateLocale(new Date(maintenant.getFullYear(), maintenant.getMonth() + 1, 0));

  const { data, error } = await db()
    .from('demandes_magasin')
    .select('*')
    .gte('date_demande', premierJour)
    .lte('date_demande', dernierJour);

  if (error) { erreurTotal.value = error.message; return; }
  erreurTotal.value = '';
  const totaux = {};
  (data || []).forEach(d => { totaux[d.produit] = (totaux[d.produit] || 0) + d.quantite; });
  totauxMois.value = Object.keys(totaux).sort().map(p => ({ produit: p, total: totaux[p] }));
}

function telechargerTotalMoisMagasin() {
  if (!totauxMois.value || !totauxMois.value.length) { infoSousBouton('Rien à télécharger pour ce mois.'); return; }
  const lignes = totauxMois.value.map(t => [t.produit, t.total]);
  telechargerPDF('total_magasin_' + dateLocale().slice(0, 7), 'Total du mois - Magasin', ['Produit', 'Quantité totale du mois'], lignes, ['Mois : ' + dateLocale().slice(0, 7).split('-').reverse().join('/')]);
}

onMounted(() => {
  chargerDemandes();
  chargerTotalMois();
  db()
    .channel('demandes-magasin')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'demandes_magasin' }, () => {
      chargerDemandes();
      chargerTotalMois();
    })
    .subscribe();
});
</script>

<template>
  <div class="card">
    <h2>Ce que les vendeuses demandent</h2>
    <div>
      <p v-if="erreurDemandes" class="empty">Erreur : {{ erreurDemandes }}</p>
      <p v-else-if="demandes === null" class="empty">Chargement...</p>
      <p v-else-if="!demandes.length" class="empty">Aucune demande en attente. <Icone e="✅" /></p>
      <div v-for="d in (erreurDemandes ? [] : demandes || [])" :key="d.id" class="demande">
        <span style="flex:1;">
          <strong>{{ d.produit }}</strong> — x{{ d.quantite }}{{ d.notes ? ' (' + d.notes + ')' : '' }}<br>
          <small>{{ d.demande_par ? 'Demandé par ' + d.demande_par : '' }}</small>
        </span>
        <button class="small" @click="marquerFait(d.id)">Fait</button>
      </div>
    </div>
  </div>

  <div class="card">
    <h2>Total du mois</h2>
    <div>
      <p v-if="erreurTotal" class="empty">Erreur : {{ erreurTotal }}</p>
      <p v-else-if="totauxMois === null" class="empty">Chargement...</p>
      <p v-else-if="!totauxMois.length" class="empty">Rien enregistré ce mois-ci.</p>
      <template v-else>
        <div v-for="t in totauxMois" :key="t.produit" style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid var(--bordure, #eee); font-size:14px;">
          <span>{{ t.produit }}</span><strong>{{ t.total }}</strong>
        </div>
      </template>
    </div>
    <button class="small" style="width:100%; margin-top:10px; padding:12px;" @click="telechargerTotalMoisMagasin"><Icone e="⬇️" /> Télécharger (PDF)</button>
  </div>
</template>

<style>
.demande { display: flex; align-items: center; gap: 14px; padding: 14px 0; border-bottom: 1px solid var(--bordure, #eee); }
.demande:last-child { border-bottom: none; }
.demande small { opacity: .6; }
button.small { border: none; background: var(--sombre, var(--sombre, var(--ink))); color: #fff; padding: 10px 16px; border-radius: 10px; font-size: 14px; flex-shrink: 0; }
</style>
