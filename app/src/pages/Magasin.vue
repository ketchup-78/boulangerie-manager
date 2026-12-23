<!-- Commande magasin : les vendeuses demandent des produits au labo pâtissier -->
<script setup>
import { toastErreur, toastOk, champManquant } from '@/lib/notif.js';
import { getProfil } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref } from 'vue';
import { db, dateLocale, nombre } from '@/lib/base.js';

const props = defineProps({ profil: Object });

const PRODUITS_MAGASIN = [
  'Flan', 'Flan choco', 'Flan coco', 'Flan pistache',
  'Quiche legumes', 'Quiche lorraine', 'Pizza',
  'Éclair choco', 'Éclair café', 'Éclair spécialité',
  'Paris Brest', 'Religieuses choco', 'Religieuses café', 'Salambo',
  'Tartelette framboise', 'Tartelette framboise / passion', 'Tartelette citron',
  'Tartelette chocolat', 'Tartelette pistache fleur d\'oranger', 'Tartelette fraises',
  'Tarte fruits frais', 'Tarte fruits cuit',
  'Millefeuille', 'Millefeuille caramel', 'Millefeuille poudre',
  'Baba aux rhums'
];
// Seule la tarte aux fruits cuits a une case de précision (pomme, poire…)
const AVEC_NOTE = 'Tarte fruits cuit';

const viderSaisie = () => Object.fromEntries(PRODUITS_MAGASIN.map(p => [p, '']));
const quantites = ref(viderSaisie());
const note = ref('');
const enCours = ref(false);

const envoyerDemande = unSeulAppui(async function() {
  const demande_par = getProfil() ? getProfil().nom : null;
  const aujourdhui = dateLocale();

  const lignes = [];
  PRODUITS_MAGASIN.forEach(p => {
    const quantite = nombre(quantites.value[p]) || 0;
    if (quantite > 0) {
      lignes.push({
        produit: p, quantite,
        notes: p === AVEC_NOTE ? (note.value.trim() || null) : null,
        date_demande: aujourdhui, demande_par
      });
    }
  });

  if (lignes.length === 0) { champManquant('Renseigner au moins une quantité.'); return; }

  enCours.value = true;
  const { error } = await db().from('demandes_magasin').insert(lignes);
  enCours.value = false;

  if (error) { toastErreur('Erreur : ' + error.message); return; }

  toastOk('Demande envoyée au labo pâtissier (' + lignes.length + ' produit(s)).');
  quantites.value = viderSaisie();
  note.value = '';
});
</script>

<template>
  <div class="card">
    <h2>Produits demandés au labo pâtissier</h2>
    <div>
      <template v-for="p in PRODUITS_MAGASIN" :key="p">
        <div class="ligne-produit">
          <span>{{ p }}</span>
          <input v-model="quantites[p]" type="text" inputmode="decimal" autocomplete="off" placeholder="0">
        </div>
        <div v-if="p === AVEC_NOTE" class="ligne-note">
          <input v-model="note" type="text" placeholder="Précision (ex: pomme, poire...)">
        </div>
      </template>
    </div>
    <button class="primary" :disabled="enCours" @click="envoyerDemande">{{ enCours ? 'Envoi...' : 'Envoyer au labo pâtissier' }}</button>
  </div>
</template>

<style>
/* Cases dans la police par défaut du navigateur, comme avant (base.css leur donne la police du site) */
.ligne-produit input, .ligne-note input { font-family: revert; }
.ligne-produit { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.ligne-produit span { flex: 1; font-size: 15px; }
.ligne-produit input { width: 70px; min-height: 44px; text-align: center; padding: 10px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 16px; }
.ligne-note { margin: -4px 0 10px 0; }
.ligne-note input { width: 100%; min-height: 44px; padding: 10px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 16px; }
button.primary:disabled { opacity: .5; }
</style>
