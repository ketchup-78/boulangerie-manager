<!-- Fenêtre « Quel produit modifier ? » : choisir une ligne de la commande, ou en ajouter une -->
<script setup>
import { avertir } from '@/lib/notif.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref } from 'vue';
import { db } from '@/lib/base.js';
import { quantiteSaisie } from './recurrences.js';

const props = defineProps({ lignes: Array });
const emit = defineEmits(['fermer', 'modifier', 'ajoute']);

const produit = ref('');
const quantite = ref('1');
const atelier = ref('patisserie');

const ajouterProduitACommande = unSeulAppui(async function() {
  const premiere = props.lignes[0];
  const nom = produit.value.trim();
  if (!nom) { avertir('Merci d\'indiquer un produit.'); return; }

  // Le nouveau produit reprend le client, la date, l'heure… de la commande
  const { error } = await db().from('commandes').insert([{
    client: premiere.client, telephone: premiere.telephone, produit: nom, atelier: atelier.value, quantite: quantiteSaisie(quantite.value),
    date_retrait: premiere.date_retrait, heure_retrait: premiere.heure_retrait,
    notes: premiere.notes, prise_par: premiere.prise_par
  }]);
  if (error) { avertir('Erreur : ' + error.message); return; }
  emit('ajoute');
});
</script>

<template>
  <Teleport to="body">
    <div id="overlay-selection-produit" style="position:fixed;inset:0;background:rgba(36,26,20,.6);display:flex;align-items:center;justify-content:center;z-index:9998;padding:20px;overflow-y:auto;">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:24px;max-width:380px;width:100%;max-height:85vh;overflow-y:auto;">
        <h2 style="font-family:'Fraunces',serif;margin-top:0;">Quel produit modifier ?</h2>
        <template v-for="c in lignes" :key="c.id">
          <!-- Une ligne déjà prête au labo ne se modifie plus -->
          <div v-if="c.statut !== 'pret'" style="cursor:pointer; padding:12px 0; border-bottom:1px solid var(--bordure, #eee); display:flex; justify-content:space-between; align-items:center;" @click="emit('modifier', c)">
            <span>{{ c.produit }} (x{{ c.quantite }})</span>
            <span style="opacity:.4;">▸</span>
          </div>
          <div v-else style="padding:12px 0; border-bottom:1px solid var(--bordure, #eee); display:flex; justify-content:space-between; align-items:center; opacity:.4;">
            <span>{{ c.produit }} (x{{ c.quantite }})</span>
            <span style="font-size:13px;">Prêt — non modifiable</span>
          </div>
        </template>

        <div style="margin-top:16px; padding-top:16px; border-top:1px solid var(--bordure, #eee);">
          <label style="display:block;font-size:13px;opacity:.7;margin:0 0 4px;">+ Ajouter un produit à cette commande</label>
          <input id="ajout-produit-edition" v-model="produit" placeholder="Produit" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;margin-bottom:8px;">
          <div style="display:flex; gap:8px;">
            <input id="ajout-quantite-edition" v-model="quantite" type="text" inputmode="decimal" autocomplete="off" style="width:70px;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">
            <select id="ajout-atelier-edition" v-model="atelier" style="flex:1;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">
              <option value="patisserie">Pâtisserie</option>
              <option value="boulangerie">Boulangerie</option>
            </select>
          </div>
          <button style="width:100%;border:none;background:var(--accent);color:var(--texte, #241A14);padding:12px;border-radius:10px;font-size:15px;font-weight:600;margin-top:10px;" @click="ajouterProduitACommande">+ Ajouter</button>
        </div>

        <button style="width:100%;border:none;background:none;color:var(--texte-2, #999);padding:10px;margin-top:10px;font-size:14px;" @click="emit('fermer')">Fermer</button>
      </div>
    </div>
  </Teleport>
</template>
