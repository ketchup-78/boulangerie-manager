<!-- Clients réguliers (Casino Shop, L'Escale…) : saisie de la commande du jour, historique et total du mois.
     Deux sortes de clients : « libre » (lignes produit + quantité à taper) ou liste de produits fixes. -->
<script setup>
import { demanderConfirmation, avertir } from '@/lib/notif.js';
import { telechargerPDF } from '@/lib/pdf.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, reactive, onMounted } from 'vue';
import { db, dateLocale, parametre, nombre } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object });

const atelierFiltre = parametre('atelier');
// Casino Shop et L'Escale ont chacun leur page : leurs factures ne sont jamais mélangées
const pageEscale = parametre('client') === 'escale';

const clients = ref([]);
const erreur = ref('');

// « 2,5 » → 2.5 ; vide → 0. Les produits fixes se comptent en entiers (comme avant).
const quantite = (t) => nombre(t) || 0;
const entier = (t) => Math.trunc(nombre(t) || 0);
const dateFrancaise = (jour) => jour.slice(8, 10) + '/' + jour.slice(5, 7) + '/' + jour.slice(0, 4);
// « 3 pièces », « 1,5 kg »
const avecUnite = (n, unite) => n + (unite ? ' ' + unite + (unite === 'pièce' && n > 1 ? 's' : '') : '');
const ligneVide = (produit = '') => ({ produit, qte: '' });

async function chargerClientsReguliers() {
  let requete = db().from('clients_reguliers').select('*').order('nom');
  if (atelierFiltre) requete = requete.eq('atelier', atelierFiltre);
  const { data: tous, error } = await requete;
  const liste = (tous || []).filter(c => pageEscale ? c.nom === "L'Escale" : c.nom !== "L'Escale");
  if (error) { erreur.value = error.message; return; }

  // Les cartes apparaissent une à une, comme avant
  for (const client of liste) {
    const c = reactive({
      client,
      emoji: client.atelier === 'patisserie' ? '🧁' : (client.atelier === 'vente' ? '🛎️' : '🍞'),
      interdit: client.reserve_chef && (!props.profil || props.profil.role !== 'chef'),
      lignes: [], produits: [], qtes: {}, autres: [],
      date: dateLocale(), mois: dateLocale().slice(0, 7),
      histo: { ouvert: false, etat: '', parJour: {}, totaux: {}, jourOuvert: null, unites: {} },
      jour: { ouvert: false, etat: '', commandes: [] }
    });
    if (!c.interdit) {
      const { data: produits } = await db().from('clients_reguliers_produits').select('*')
        .eq('client_id', client.id).order('created_at', { ascending: true });
      if (client.mode === 'libre') {
        // produits habituels pré-remplis, sinon 3 lignes vides
        c.lignes = (produits && produits.length > 0) ? produits.map(p => ligneVide(p.produit)) : [ligneVide(), ligneVide(), ligneVide()];
      } else {
        c.produits = produits || [];
      }
    }
    clients.value.push(c);
  }
}

async function telechargerTotalMois(c) {
  const nomClient = c.client.nom;
  const moisChoisi = c.mois || dateLocale().slice(0, 7);
  const [an, mo] = moisChoisi.split('-').map(Number);
  const { data: commandes, error } = await db().from('commandes').select('*')
    .ilike('client', nomClient.trim())
    .eq('statut', 'pret')
    .gte('date_retrait', dateLocale(new Date(an, mo - 1, 1)))
    .lte('date_retrait', dateLocale(new Date(an, mo, 0)))
    .order('date_retrait', { ascending: true });
  if (error) { avertir('Erreur : ' + error.message); return; }
  if (!commandes || commandes.length === 0) { avertir('Aucune commande prête sur ce mois pour ' + nomClient + '.'); return; }

  const totaux = {};
  commandes.forEach(x => { totaux[x.produit] = (totaux[x.produit] || 0) + x.quantite; });
  const nomMois = new Date(an, mo - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  telechargerPDF('total_mois_' + nomClient.replace(/\s+/g, '_') + '_' + moisChoisi, 'Total du mois - ' + nomClient,
    ['Produit', 'Quantité totale'], Object.keys(totaux).map(p => [p, totaux[p]]), ['Mois : ' + nomMois]);
}

// Client « libre » : commande pour aujourd'hui
const enregistrerCommandeLibre = unSeulAppui(async function(c) {
  const auteur = props.profil ? props.profil.nom : null;
  const lignes = [];
  c.lignes.forEach(l => {
    const produit = l.produit.trim();
    const q = quantite(l.qte);
    if (produit && q > 0) lignes.push({ client: c.client.nom, produit, quantite: q, atelier: c.client.atelier, date_retrait: dateLocale(), prise_par: auteur, notes: 'Client régulier' });
  });
  if (lignes.length === 0) { avertir('Merci de renseigner au moins un produit et sa quantité.'); return; }

  const { error } = await db().from('commandes').insert(lignes);
  if (error) { avertir('Erreur : ' + error.message); return; }
  avertir('Commande enregistrée (' + lignes.length + ' produit(s)).');
  c.lignes.forEach(l => { l.qte = ''; });
});

// Client à produits fixes : commande livrée à 8h à la date choisie
const enregistrerCommandeDuMatin = unSeulAppui(async function(c) {
  const { client } = c;
  const { data: produits } = await db().from('clients_reguliers_produits').select('*').eq('client_id', client.id);
  const auteur = props.profil ? props.profil.nom : null;
  const dateChoisie = c.date || dateLocale();
  const ligne = (produit, q, notes) => ({ client: client.nom, produit, quantite: q, atelier: client.atelier, date_retrait: dateChoisie, heure_retrait: '08:00', prise_par: auteur, notes });

  const lignes = [];
  (produits || []).forEach(p => {
    const q = entier(c.qtes[p.id]);
    if (q > 0) lignes.push(ligne(p.produit, q, 'Client régulier'));
  });
  c.autres.forEach(l => {
    const produit = l.produit.trim();
    const q = quantite(l.qte);
    if (produit && q > 0) lignes.push(ligne(produit, q, 'Client régulier — produit ponctuel'));
  });
  if (lignes.length === 0) { avertir('Aucune quantité renseignée.'); return; }

  const { error } = await db().from('commandes').insert(lignes);
  if (error) { avertir('Erreur : ' + error.message); return; }
  avertir('Commande enregistrée pour le ' + dateChoisie.split('-').reverse().join('/') + ' (' + lignes.length + ' produit(s)) — elle apparaît maintenant dans les commandes.');

  (produits || []).forEach(p => { c.qtes[p.id] = ''; });
  c.autres = [];
  c.date = dateLocale();
});

// ---------- Commandes déjà enregistrées pour la date choisie ----------
async function basculerCommandesDuJour(c) {
  if (c.jour.ouvert) { c.jour.ouvert = false; return; }
  c.jour.ouvert = true;
  await chargerCommandesDuJour(c);
}

async function chargerCommandesDuJour(c) {
  c.jour.etat = 'chargement';
  const { data, error } = await db().from('commandes').select('*')
    .eq('client', c.client.nom)
    .eq('date_retrait', c.date || dateLocale())
    .order('created_at', { ascending: true });
  if (error) { c.jour.etat = 'Erreur : ' + error.message; return; }
  c.jour.commandes = data || [];
  c.jour.etat = 'ok';
}

async function supprimerCommandeDuJour(id, c) {
  if (!(await demanderConfirmation('Supprimer définitivement cette ligne de commande ?'))) return;
  const { error } = await db().from('commandes').delete().eq('id', id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerCommandesDuJour(c);
}

// ---------- Historique (commandes prêtes) ----------
async function basculerHistorique(c) {
  const h = c.histo;
  if (h.ouvert) { h.ouvert = false; return; }
  h.ouvert = true;
  h.etat = 'chargement';
  const { data: commandes, error } = await db().from('commandes').select('*')
    .ilike('client', c.client.nom.trim())
    .eq('statut', 'pret')
    .order('date_retrait', { ascending: false });
  if (error) { h.etat = 'Erreur : ' + error.message; return; }
  if (!commandes || commandes.length === 0) { h.etat = 'vide'; return; }

  const { data: produitsClient } = await db().from('clients_reguliers_produits').select('*').eq('client_id', c.client.id);
  const unites = {};
  (produitsClient || []).forEach(p => { unites[p.produit] = p.unite || ''; });
  const parJour = {}, totaux = {};
  commandes.forEach(x => {
    (parJour[x.date_retrait] ??= []).push(x);
    totaux[x.produit] = (totaux[x.produit] || 0) + x.quantite;
  });
  Object.assign(h, { parJour, totaux, unites, jourOuvert: null, etat: 'ok' });
}

function ouvrirJourHistorique(c, jour) {
  c.histo.jourOuvert = c.histo.jourOuvert === jour ? null : jour;
}

function telechargerHistorique(c) {
  const lignes = [];
  Object.keys(c.histo.parJour).sort().forEach(jour => {
    c.histo.parJour[jour].forEach(x => { lignes.push([dateFrancaise(jour), x.produit, x.quantite]); });
  });
  const nomClient = c.client.nom;
  telechargerPDF('historique_' + nomClient.replace(/\s+/g, '_') + '_' + dateLocale(), 'Historique - ' + nomClient, ['Date', 'Produit', 'Quantité'], lignes);
}

onMounted(chargerClientsReguliers);
</script>

<template>
  <div>
    <p v-if="erreur" class="empty">Erreur : {{ erreur }}</p>
    <div v-for="c in clients" :key="c.client.id" class="card">
      <h2><Icone :e="c.emoji" /> {{ c.client.nom }}</h2>

      <p v-if="c.interdit" class="empty">Réservé au chef.</p>

      <!-- Client « libre » -->
      <template v-else-if="c.client.mode === 'libre'">
        <div>
          <div v-for="(l, i) in c.lignes" :key="i" class="ligne-produit">
            <input v-model="l.produit" type="text" placeholder="Produit" class="produit-libre" style="flex:2;">
            <input v-model="l.qte" type="text" inputmode="decimal" autocomplete="off" placeholder="Qté" class="quantite-libre">
          </div>
        </div>
        <button class="lien-ajout" @click="c.lignes.push(ligneVide())">+ Ajouter une ligne</button>
        <button class="primary" @click="enregistrerCommandeLibre(c)">Enregistrer la commande</button>
        <button class="lien-historique" @click="basculerHistorique(c)"><Icone e="📊" /> Voir l'historique</button>
        <label>Mois de la facture (choisis un mois précédent si besoin)</label>
        <input v-model="c.mois" type="month" class="champ-mois">
        <button class="lien-historique" @click="telechargerTotalMois(c)"><Icone e="⬇️" /> Télécharger le total du mois</button>
      </template>

      <!-- Client à produits fixes -->
      <template v-else>
        <label style="margin:4px 0 8px;">Date de la commande</label>
        <input v-model="c.date" type="date" class="champ-date">
        <p v-if="c.produits.length === 0" class="empty">Aucun produit enregistré.</p>
        <div v-for="p in c.produits" :key="p.id" class="ligne-produit">
          <span>{{ p.produit }}<template v-if="p.unite">{{ ' ' }}<small style="opacity:.5;">({{ p.unite }})</small></template></span>
          <input v-model="c.qtes[p.id]" type="text" inputmode="decimal" autocomplete="off" placeholder="0">
        </div>
        <div>
          <div v-for="(l, i) in c.autres" :key="i" class="ligne-produit">
            <input v-model="l.produit" type="text" placeholder="Produit" class="autre-produit" style="flex:2;">
            <input v-model="l.qte" type="text" inputmode="decimal" autocomplete="off" placeholder="Qté" class="autre-quantite">
          </div>
        </div>
        <button class="lien-ajout" @click="c.autres.push(ligneVide())">+ Autre produit</button>
        <button class="primary" @click="enregistrerCommandeDuMatin(c)">Enregistrer la commande</button>
        <button class="lien-historique" @click="basculerHistorique(c)"><Icone e="📊" /> Voir l'historique</button>
        <label>Mois de la facture (choisis un mois précédent si besoin)</label>
        <input v-model="c.mois" type="month" class="champ-mois">
        <button class="lien-historique" @click="telechargerTotalMois(c)"><Icone e="⬇️" /> Télécharger le total du mois</button>
        <button class="lien-historique" @click="basculerCommandesDuJour(c)"><Icone e="📋" /> Voir les commandes déjà enregistrées aujourd'hui</button>
        <div v-show="c.jour.ouvert" style="margin-top:10px;">
          <p v-if="c.jour.etat === 'chargement'" class="empty">Chargement...</p>
          <p v-else-if="c.jour.etat.startsWith('Erreur')" class="empty">{{ c.jour.etat }}</p>
          <p v-else-if="!c.jour.commandes.length" class="empty">Aucune commande enregistrée ce jour pour l'instant.</p>
          <template v-else>
            <div v-for="x in c.jour.commandes" :key="x.id" class="commande-jour">
              <span>{{ x.produit }} × {{ x.quantite }}<template v-if="x.notes">{{ ' ' }}<small style="opacity:.5;">({{ x.notes }})</small></template></span>
              <button class="suppr" @click="supprimerCommandeDuJour(x.id, c)"><Icone e="🗑️" /></button>
            </div>
          </template>
        </div>
      </template>

      <!-- Historique -->
      <div v-if="!c.interdit" v-show="c.histo.ouvert" style="margin-top:14px;">
        <p v-if="c.histo.etat === 'chargement'" class="empty">Chargement...</p>
        <p v-else-if="c.histo.etat.startsWith('Erreur')" class="empty">{{ c.histo.etat }}</p>
        <p v-else-if="c.histo.etat === 'vide'" class="empty">Aucun historique pour l'instant.</p>
        <template v-else-if="c.histo.etat === 'ok'">
          <h4 class="titre-histo" style="margin:0 0 8px;">Total cumulé</h4>
          <div v-for="(total, p) in c.histo.totaux" :key="p" class="total-produit">
            <span>{{ p }}</span><strong>{{ avecUnite(total, c.histo.unites[p]) }}</strong>
          </div>
          <h4 class="titre-histo" style="margin:16px 0 8px;">Choisir un jour</h4>
          <template v-for="jour in Object.keys(c.histo.parJour).sort().reverse()" :key="jour">
            <div class="jour-histo" @click="ouvrirJourHistorique(c, jour)">
              <strong style="font-size:14px;">{{ dateFrancaise(jour) }}</strong>
              <span style="font-size:13px; opacity:.5;">{{ c.histo.jourOuvert === jour ? '▲' : '▼' }}</span>
            </div>
            <template v-if="c.histo.jourOuvert === jour">
              <div v-for="x in c.histo.parJour[jour]" :key="x.id" class="detail-jour">{{ x.produit }} × {{ avecUnite(x.quantite, c.histo.unites[x.produit]) }}</div>
            </template>
          </template>
          <button class="primary" @click="telechargerHistorique(c)"><Icone e="⬇️" /> Télécharger l'historique (PDF)</button>
        </template>
      </div>
    </div>
  </div>
</template>

<style>
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, select, textarea { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
textarea { min-height: 80px; resize: vertical; }
button.primary:active { transform: scale(0.98); }
.ligne-produit { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
.ligne-produit span { flex: 1; }
.ligne-produit input { width: 80px; text-align: center; }
.lien-historique { width: 100%; border: none; background: none; color: var(--accent-dark); font-size: 14px; margin-top: 10px; text-decoration: underline; cursor: pointer; padding: 0; text-align: left; }
.lien-ajout { border: none; background: none; color: var(--accent-dark); font-size: 13px; text-decoration: underline; cursor: pointer; padding: 0; margin-bottom: 6px; }
.champ-mois { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; margin-bottom: 6px; }
.champ-date { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; margin-bottom: 14px; }
.commande-jour { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--bordure, #eee); }
.commande-jour .suppr { border: none; background: none; font-size: 18px; padding: 4px; }
.titre-histo { font-size: 13px; opacity: .6; text-transform: uppercase; }
.total-produit { display: flex; justify-content: space-between; font-size: 14px; padding: 4px 0; }
.jour-histo { cursor: pointer; padding: 10px 0; border-bottom: 1px solid var(--bordure, #eee); display: flex; justify-content: space-between; align-items: center; }
.detail-jour { font-size: 13px; opacity: .8; padding: 6px 0 6px 10px; }
</style>
