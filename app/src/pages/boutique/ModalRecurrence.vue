<!-- Fenêtre « Nouvelle récurrence » : commandes qui reviennent chaque semaine, et la liste des récurrences existantes -->
<script setup>
import { demanderConfirmation, avertir } from '@/lib/notif.js';
import { getProfil } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import { NOMS_JOURS, genererCommandesRecurrentes, annulerCommandesDeLaRecurrence, quantiteSaisie } from './recurrences.js';

const emit = defineEmits(['fermer', 'changement']); // changement : la liste des commandes est à recharger

const client = ref('');
const produit = ref('');
const atelier = ref('boulangerie');
const quantite = ref('1');
const heure = ref('');
const joursCoches = ref([]);

const recurrences = ref(null); // null = chargement
const erreur = ref('');

async function chargerRecurrences() {
  const { data, error } = await db().from('commandes_recurrentes').select('*').order('client');
  if (error) { erreur.value = error.message; return; }
  erreur.value = '';
  recurrences.value = data || [];
}

const creerRecurrence = unSeulAppui(async function() {
  const jours_semaine = Object.keys(NOMS_JOURS).filter(j => joursCoches.value.includes(j)).map(j => parseInt(j));
  const ligne = {
    client: client.value.trim(), produit: produit.value.trim(), atelier: atelier.value,
    quantite: quantiteSaisie(quantite.value), heure_retrait: heure.value || null, jours_semaine,
    cree_par: getProfil() ? getProfil().nom : null
  };
  if (!ligne.client || !ligne.produit || jours_semaine.length === 0) {
    avertir('Merci de renseigner le client, le produit et au moins un jour.');
    return;
  }

  const { error } = await db().from('commandes_recurrentes').insert([ligne]);
  if (error) { avertir('Erreur : ' + error.message); return; }

  client.value = '';
  produit.value = '';
  quantite.value = '1';
  heure.value = '';
  joursCoches.value = [];

  chargerRecurrences();
  await genererCommandesRecurrentes();
  emit('changement');
});

async function basculerActifRecurrence(id, nouvelEtat) {
  const { data: recurrence } = await db().from('commandes_recurrentes').select('*').eq('id', id).single();
  const { error } = await db().from('commandes_recurrentes').update({ active: nouvelEtat }).eq('id', id);
  if (error) { avertir('Erreur : ' + error.message); return; }

  if (!nouvelEtat && recurrence) await annulerCommandesDeLaRecurrence(recurrence);

  chargerRecurrences();
  if (nouvelEtat) await genererCommandesRecurrentes();
  emit('changement');
}

async function supprimerRecurrence(id) {
  if (!(await demanderConfirmation('Supprimer définitivement cette récurrence ? Les commandes à venir qu\'elle a créées seront aussi annulées.'))) return;
  const { data: recurrence } = await db().from('commandes_recurrentes').select('*').eq('id', id).single();
  const { error } = await db().from('commandes_recurrentes').delete().eq('id', id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  // Même chose qu'une mise en pause : on annule les commandes à venir créées par cette récurrence
  if (recurrence) await annulerCommandesDeLaRecurrence(recurrence);
  chargerRecurrences();
  emit('changement');
}

onMounted(chargerRecurrences);
</script>

<template>
  <Teleport to="body">
    <div id="overlay-recurrence" style="position:fixed;inset:0;background:rgba(36,26,20,.6);display:flex;align-items:center;justify-content:center;z-index:9998;padding:20px;overflow-y:auto;" @click.self="emit('fermer')">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:24px;max-width:420px;width:100%;max-height:90vh;overflow-y:auto;">
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:10px;">
          <h2 style="font-family:'Fraunces',serif;margin-top:0;"><Icone e="🔁" /> Nouvelle récurrence</h2>
          <button type="button" aria-label="Fermer" style="flex-shrink:0;width:44px;height:44px;border-radius:50%;border:none;background:var(--surface-2, #F1EBE4);color:var(--texte, #241A14);font-size:22px;line-height:1;padding:0;margin:-6px -6px 0 0;cursor:pointer;" @click="emit('fermer')">✕</button>
        </div>

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Client</label>
        <input id="recur-client" v-model="client" placeholder="ex: Mme Dupont" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Produit</label>
        <input id="recur-produit" v-model="produit" placeholder="ex: Pain de campagne" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Atelier</label>
        <select id="recur-atelier" v-model="atelier" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">
          <option value="boulangerie">Boulangerie</option>
          <option value="patisserie">Pâtisserie</option>
        </select>

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Quantité</label>
        <input id="recur-quantite" v-model="quantite" type="text" inputmode="decimal" autocomplete="off" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Heure de retrait (optionnel)</label>
        <input id="recur-heure" v-model="heure" type="time" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">

        <label style="display:block;font-size:13px;opacity:.7;margin:12px 0 6px;">Jours de la semaine</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">
          <label v-for="(nom, j) in NOMS_JOURS" :key="j" style="display:flex;flex-direction:column;align-items:center;font-size:13px;gap:4px;">
            <input v-model="joursCoches" type="checkbox" :value="j" class="recur-jour" style="width:auto;">
            {{ nom }}
          </label>
        </div>

        <button class="primary" @click="creerRecurrence">Créer la récurrence</button>
        <button style="width:100%;border:none;background:none;color:var(--texte-2, #999);padding:10px;margin-top:6px;font-size:14px;" @click="emit('fermer')">Annuler</button>

        <h3 style="font-family:'Fraunces',serif;margin:20px 0 10px;font-size:16px;">Récurrences existantes</h3>
        <div id="liste-recurrences">
          <p v-if="erreur" style="opacity:.5;font-size:14px;">Erreur : {{ erreur }}</p>
          <p v-else-if="!recurrences" style="opacity:.5;font-size:14px;">Chargement...</p>
          <p v-else-if="!recurrences.length" style="opacity:.5;font-size:14px;">Aucune récurrence pour l'instant.</p>
          <div v-for="r in (erreur ? [] : recurrences || [])" :key="r.id" :style="'border:1px solid var(--bordure, #eee);border-radius:12px;padding:12px;margin-bottom:8px;' + (r.active ? '' : 'opacity:.5;')">
            <strong>{{ r.client }}</strong> — {{ r.produit }} (x{{ r.quantite }})<br>
            <small style="opacity:.6;">{{ r.jours_semaine.map(j => NOMS_JOURS[j]).join(', ') }}{{ r.heure_retrait ? ' · ' + r.heure_retrait.slice(0, 5) : '' }}</small>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button :style="'flex:1;border:none;background:' + (r.active ? 'var(--rose-clair, #FBE4F0)' : 'var(--vert-clair, #dcf3e3)') + ';color:var(--texte, #241A14);padding:8px;border-radius:8px;font-size:13px;'" @click="basculerActifRecurrence(r.id, !r.active)">
                <template v-if="r.active"><Icone e="⏸️" /> Mettre en pause</template>
                <template v-else><Icone e="▶️" /> Réactiver</template>
              </button>
              <button style="border:none;background:none;font-size:16px;opacity:.5;" @click="supprimerRecurrence(r.id)"><Icone e="🗑️" /></button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
