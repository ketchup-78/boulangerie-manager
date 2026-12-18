<!-- « Retrouver une commande client » : nom → dates de ses commandes → détail d'un jour -->
<script setup>
import { ref } from 'vue';
import { db, dateFr } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const recherche = ref('');
// Ce qui est affiché sous la case : rien, un message, la liste des noms, ou l'historique d'un client
const vue = ref({ type: 'rien' });
const jourOuvert = ref(null); // { nomClient, libelle, items } pour la fenêtre du jour

const libelleStatut = (s) => ({ a_faire: 'À faire', pret: 'Prêt', annule: 'Annulée' }[s] || s);

async function rechercherCommandesClient() {
  const texte = recherche.value.trim();
  if (!texte) { vue.value = { type: 'rien' }; return; }

  const { data, error } = await db().from('commandes').select('client').ilike('client', texte + '%').limit(300);
  if (error) { vue.value = { type: 'message', texte: 'Erreur : ' + error.message }; return; }

  const noms = [...new Set((data || []).map(c => c.client))].sort();
  vue.value = noms.length ? { type: 'noms', noms } : { type: 'message', texte: 'Aucun client trouvé.' };
}

async function afficherHistoriqueClient(nomClient) {
  vue.value = { type: 'message', texte: 'Chargement...' };
  const { data, error } = await db().from('commandes').select('*').eq('client', nomClient)
    .order('date_retrait', { ascending: false }).limit(300);

  if (error) { vue.value = { type: 'message', texte: 'Erreur : ' + error.message }; return; }
  if (!data || data.length === 0) { vue.value = { type: 'message', texte: 'Aucune commande trouvée.' }; return; }

  // Une ligne par date de retrait, la plus récente en premier
  const dates = [...new Set(data.map(c => c.date_retrait))].sort().reverse();
  vue.value = { type: 'historique', nomClient, commandes: data, dates: dates.map(date => ({ date, nb: data.filter(c => c.date_retrait === date).length })) };
}

function ouvrirJour(date) {
  const items = vue.value.commandes.filter(c => c.date_retrait === date);
  jourOuvert.value = { nomClient: items[0] ? items[0].client : '', libelle: dateFr(date), items };
}
</script>

<template>
  <div class="card">
    <h2>Retrouver une commande client</h2>
    <input id="recherche-client" v-model="recherche" placeholder="Nom du client..." @input="rechercherCommandesClient">
    <div id="resultats-recherche" style="margin-top:10px;">
      <p v-if="vue.type === 'message'" class="empty">{{ vue.texte }}</p>
      <template v-else-if="vue.type === 'noms'">
        <div v-for="nom in vue.noms" :key="nom" style="cursor:pointer; padding:12px 0; border-bottom:1px solid var(--bordure, #eee);" @click="afficherHistoriqueClient(nom)">
          <strong>{{ nom }}</strong>
        </div>
      </template>
      <template v-else-if="vue.type === 'historique'">
        <button style="border:none; background:none; color:var(--accent-dark); font-size:13px; text-decoration:underline; cursor:pointer; padding:0; margin-bottom:10px;" @click="rechercherCommandesClient">← Retour à la recherche</button>
        <h3 style="font-family:'Fraunces',serif; margin:0 0 8px;">{{ vue.nomClient }}</h3>
        <div v-for="d in vue.dates" :key="d.date" style="cursor:pointer; padding:12px 0; border-bottom:1px solid var(--bordure, #eee); display:flex; justify-content:space-between; align-items:center;" @click="ouvrirJour(d.date)">
          <strong>{{ dateFr(d.date) }}</strong>
          <span style="opacity:.5; font-size:13px;">{{ d.nb }} produit(s) ▸</span>
        </div>
      </template>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="jourOuvert" id="overlay-jour-recherche" style="position:fixed;inset:0;background:rgba(36,26,20,.6);display:flex;align-items:center;justify-content:center;z-index:9998;padding:20px;">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:24px;max-width:380px;width:100%;max-height:80vh;overflow-y:auto;">
        <h2 style="font-family:'Fraunces',serif;margin:0 0 2px;">{{ jourOuvert.nomClient }}</h2>
        <p style="opacity:.6; font-size:13px; margin:0 0 14px;">{{ jourOuvert.libelle }}</p>
        <div v-for="c in jourOuvert.items" :key="c.id" style="padding:10px 0; border-bottom:1px solid var(--bordure, #eee);">
          <strong>{{ c.produit }}</strong> (x{{ c.quantite }})<br>
          <small style="opacity:.6;">{{ c.heure_retrait ? c.heure_retrait.slice(0, 5) : 'Heure non précisée' }}<template v-if="c.telephone"> · <Icone e="📞" /> {{ c.telephone }}</template>{{ c.notes ? ' · ' + c.notes : '' }} · {{ libelleStatut(c.statut) }}</small>
        </div>
        <button style="width:100%; border:none; background:var(--sombre, var(--sombre, var(--ink))); color:#fff; padding:14px; border-radius:12px; font-size:16px; margin-top:14px;" @click="jourOuvert = null">Fermer</button>
      </div>
    </div>
  </Teleport>
</template>
