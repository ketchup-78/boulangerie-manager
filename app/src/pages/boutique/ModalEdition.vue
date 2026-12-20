<!-- Fenêtre « Modifier la commande » : une ligne (un produit) d'une commande client -->
<script setup>
import { demanderConfirmation, avertir } from '@/lib/notif.js';
import { ref } from 'vue';
import { db } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import { quantiteSaisie } from './recurrences.js';

const props = defineProps({ commande: Object });
const emit = defineEmits(['fermer', 'enregistre']);

const c = props.commande;
const client = ref(c.client);
const telephone = ref(c.telephone || '');
const produit = ref(c.produit);
const quantite = ref(String(c.quantite));
const date = ref(c.date_retrait);
const heure = ref(c.heure_retrait ? c.heure_retrait.slice(0, 5) : '');
const notes = ref(c.notes || '');

async function enregistrerEdition() {
  const nouveau = {
    client: client.value.trim(),
    telephone: telephone.value.trim() || null,
    produit: produit.value.trim(),
    quantite: quantiteSaisie(quantite.value),
    date_retrait: date.value,
    heure_retrait: heure.value || null,
    notes: notes.value.trim() || null
  };
  if (!nouveau.client || !nouveau.produit) { avertir('Merci de renseigner au moins le client et le produit.'); return; }

  const { error } = await db().from('commandes').update(nouveau).eq('id', c.id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  emit('enregistre');
}

async function supprimerLigneCommande() {
  if (!(await demanderConfirmation('Supprimer définitivement ce produit de la commande ?'))) return;
  const { error } = await db().from('commandes').delete().eq('id', c.id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  emit('enregistre');
}
</script>

<template>
  <Teleport to="body">
    <div id="overlay-edition" style="position:fixed;inset:0;background:rgba(36,26,20,.6);display:flex;align-items:center;justify-content:center;z-index:9998;padding:20px;">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:24px;max-width:380px;width:100%;max-height:85vh;overflow-y:auto;">
        <h2 style="font-family:'Fraunces',serif;margin-top:0;"><Icone e="✏️" /> Modifier la commande</h2>

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Client</label>
        <input id="edit-client" v-model="client" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Téléphone</label>
        <input id="edit-telephone" v-model="telephone" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Produit</label>
        <input id="edit-produit" v-model="produit" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Quantité</label>
        <input id="edit-quantite" v-model="quantite" type="text" inputmode="decimal" autocomplete="off" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Date de retrait</label>
        <input id="edit-date" v-model="date" type="date" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Heure de retrait</label>
        <input id="edit-heure" v-model="heure" type="time" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Notes</label>
        <input id="edit-notes" v-model="notes" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <button class="primary" @click="enregistrerEdition">Enregistrer les modifications</button>
        <button style="width:100%;border:none;background:none;color:var(--danger, #B00020);padding:10px;margin-top:6px;font-size:14px;" @click="supprimerLigneCommande"><Icone e="🗑️" /> Supprimer ce produit</button>
        <button style="width:100%;border:none;background:none;color:var(--texte-2, #999);padding:10px;font-size:14px;" @click="emit('fermer')">Annuler</button>
      </div>
    </div>
  </Teleport>
</template>
