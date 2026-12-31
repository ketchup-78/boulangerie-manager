<!-- Boutique : les vendeuses prennent les commandes des clients à partir du catalogue -->
<script setup>
import { avertir } from '@/lib/notif.js';
import { getProfil } from '@/lib/profil.js';
import { iconeSvg } from '@/lib/icones.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import CommandesAVenir from './boutique/CommandesAVenir.vue';
import RechercheClient from './boutique/RechercheClient.vue';
import CatalogueCommande from './boutique/CatalogueCommande.vue';
import ModalMessage from './boutique/ModalMessage.vue';
import ModalRecurrence from './boutique/ModalRecurrence.vue';
import { genererCommandesRecurrentes, quantiteSaisie } from './boutique/recurrences.js';

const props = defineProps({ profil: Object, atelier: String });

// Formulaire « Nouvelle commande »
const client = ref('');
const telephone = ref('');
const dateRetrait = ref(dateLocale());
const heureRetrait = ref('');
const notes = ref('');
// Panier : [{ produit, quantite, atelier }]
const panier = ref([]);

const commandes = ref(null); // la liste « Commandes à venir » (pour la recharger)
const catalogueOuvert = ref(false);
const messageOuvert = ref(false);
const recurrenceOuverte = ref(false);

// Vérifie que l'heure choisie tombe bien dans les horaires d'ouverture
// (6h-13h30 et 15h30-19h30, coupure du midi exclue)
function dansHorairesOuverture(heure) {
  if (!heure) return true; // heure non précisée = ok
  const [h, m] = heure.split(':').map(Number);
  const minutes = h * 60 + m;
  const matin = minutes >= 6 * 60 && minutes <= 13 * 60 + 30;
  const apresMidi = minutes >= 15 * 60 + 30 && minutes <= 19 * 60 + 30;
  return matin || apresMidi;
}

function ajouterAuPanier(nomProduit, categorie) {
  // Les pains partent au labo boulangerie, le reste (pâtisseries, viennoiseries) au labo pâtisserie
  const atelier = categorie === 'pain' ? 'boulangerie' : 'patisserie';
  // Même produit ajouté deux fois : on augmente la quantité
  const deja = panier.value.find(x => x.produit === nomProduit && x.atelier === atelier);
  if (deja) deja.quantite += 1; else panier.value.push({ produit: nomProduit, quantite: 1, atelier });
  catalogueOuvert.value = false;
}

const validerCommande = unSeulAppui(async function() {
  const nomClient = client.value.trim();
  const tel = telephone.value.trim() || null;
  const date_retrait = dateRetrait.value || dateLocale();
  const heure_retrait = heureRetrait.value || null;
  const note = notes.value.trim() || null;
  const prise_par = getProfil() ? getProfil().nom : null;

  if (!nomClient) { avertir('Merci de renseigner le nom du client.'); return; }
  if (panier.value.length === 0) { avertir('Le panier est vide — ajoute au moins un produit.'); return; }
  if (!dansHorairesOuverture(heure_retrait)) {
    avertir("Cette heure tombe pendant la fermeture (13h30-15h30). Merci de choisir un créneau entre 6h et 13h30, ou entre 15h30 et 19h30.");
    return;
  }

  // Une ligne par produit, chacune envoyée à son atelier
  const lignes = panier.value.map(item => ({
    client: nomClient, telephone: tel, produit: item.produit, atelier: item.atelier,
    quantite: item.quantite, date_retrait, heure_retrait, notes: note, prise_par
  }));

  const { error } = await db().from('commandes').insert(lignes);
  if (error) { avertir('Erreur : ' + error.message); return; }

  client.value = '';
  telephone.value = '';
  heureRetrait.value = '';
  notes.value = '';
  dateRetrait.value = dateLocale();
  panier.value = [];
  commandes.value.charger();

  avertir('Commande enregistrée (' + lignes.length + ' produit(s)).');
});

onMounted(async () => {
  await genererCommandesRecurrentes();
  commandes.value.charger();
  db().channel('commandes-boutique')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'commandes' }, () => commandes.value.charger())
    .subscribe();
});
</script>

<template>
  <div class="card">
    <h2>Nouvelle commande</h2>
    <label>Nom du client</label>
    <input id="client" v-model="client" placeholder="ex: Mme Dupont">

    <label>Téléphone (optionnel)</label>
    <input id="telephone" v-model="telephone" type="tel" placeholder="ex: 06 12 34 56 78">

    <div class="row">
      <div>
        <label>Date de retrait</label>
        <input id="date_retrait" v-model="dateRetrait" type="date">
      </div>
      <div>
        <label>Heure de retrait</label>
        <input id="heure_retrait" v-model="heureRetrait" type="time">
      </div>
    </div>

    <label>Notes (allergies, précisions...)</label>
    <input id="notes" v-model="notes" placeholder="optionnel">

    <h3 style="font-family:'Fraunces',serif; font-size:16px; margin:20px 0 8px;"><Icone e="🛒" /> Panier</h3>
    <div id="panier-commande">
      <p v-if="!panier.length" class="empty">Aucun produit ajouté. Choisis-les dans le catalogue.</p>
      <div v-for="(item, i) in panier" :key="item.produit + item.atelier" style="display:flex; align-items:center; gap:10px; padding:8px 0; border-bottom:1px solid var(--bordure, #eee);">
        <span style="flex:1;">{{ item.produit }} <small style="opacity:.5;"><Icone :e="item.atelier === 'patisserie' ? '🧁' : '🍞'" /></small></span>
        <input type="text" inputmode="decimal" autocomplete="off" :value="item.quantite" style="width:60px; padding:8px; border-radius:8px; border:1px solid var(--bordure, #ddd); text-align:center;" @change="item.quantite = quantiteSaisie($event.target.value)">
        <button aria-label="Retirer" style="border:none; background:none; font-size:18px; width:44px; height:44px; padding:0;" @click="panier.splice(i, 1)"><Icone e="🗑️" /></button>
      </div>
    </div>

    <button style="width:100%; border:none; background:var(--sombre, var(--sombre, var(--ink))); color:#fff; padding:14px; border-radius:12px; font-size:15px; font-weight:600; margin-top:6px;" @click="catalogueOuvert = true"><Icone e="🖼️" /> Parcourir le catalogue</button>

    <button class="primary" @click="validerCommande">Valider la commande</button>
  </div>

  <CommandesAVenir ref="commandes" />

  <!-- Lola (vendeuse) : accès à ses recettes perso, onglet Privé de la page Recettes -->
  <a v-if="(props.profil?.nom || '').trim().toLowerCase() === 'lola'" class="card lien-prive" href="recettes.html?atelier=boulangerie&onglet=prive">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
    <span><b>Mes recettes perso</b><small>Privé : seulement Hugo et toi</small></span>
  </a>

  <div style="display:flex; gap:10px; margin-bottom:16px;">
    <button class="raccourci" @click="messageOuvert = true">
      <span style="font-size:24px;" v-html="iconeSvg('💬')"></span>
      <span>Message pour le labo</span>
    </button>
    <button class="raccourci" @click="recurrenceOuverte = true">
      <span style="font-size:24px;" v-html="iconeSvg('🔁')"></span>
      <span>Commande récurrente</span>
    </button>
    <a href="client-fidele.html?atelier=vente" class="raccourci">
      <span style="font-size:24px;" v-html="iconeSvg('📒')"></span>
      <span>Facture clients</span>
    </a>
    <a href="magasin.html" class="raccourci">
      <span style="font-size:24px;" v-html="iconeSvg('🛒')"></span>
      <span>Commande magasin</span>
    </a>
    <a href="catalogue.html" class="raccourci">
      <span style="font-size:24px;" v-html="iconeSvg('🖼️')"></span>
      <span>Catalogue produits</span>
    </a>
  </div>

  <RechercheClient />

  <CatalogueCommande v-if="catalogueOuvert" @ajouter="ajouterAuPanier" @fermer="catalogueOuvert = false" />
  <ModalMessage v-if="messageOuvert" @fermer="messageOuvert = false" />
  <ModalRecurrence v-if="recurrenceOuverte" @fermer="recurrenceOuverte = false" @changement="commandes.charger()" />
</template>

<style>
.lien-prive { display: flex; align-items: center; gap: 14px; padding: 16px 18px; text-decoration: none; color: var(--texte, #241A14); margin-bottom: 16px; }
.lien-prive span { display: flex; flex-direction: column; }
.lien-prive small { color: var(--texte-2, #6B5B52); font-size: 14px; }
/* Styles repris de l'ancienne page boutique.html */
:root { --success: #16803C; }
header { background: var(--sombre, var(--sombre, var(--ink))); color: #fff; padding: 22px 20px; display: flex; align-items: center; justify-content: space-between; }
header h1 { margin: 0; font-family: 'Fraunces', serif; font-size: 22px; }
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
main { padding: 20px; max-width: 700px; margin: auto; }
.card { background: var(--surface); border-radius: var(--radius); padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.card h2 { margin-top: 0; font-family: 'Fraunces', serif; font-size: 19px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
input[type="date"] { max-width: 100%; min-width: 0; box-sizing: border-box; }
.row { display: flex; gap: 10px; }
.row > div { flex: 1; }
button.primary { margin-top: 16px; width: 100%; border: none; background: var(--accent); color: var(--texte, #241A14); padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.primary:active { transform: scale(0.98); }
.bouton-section { display: block; width: 100%; border: none; background: var(--sombre, var(--sombre, var(--ink))); color: #fff; padding: 18px; border-radius: 16px; font-size: 16px; font-weight: 600; font-family: 'Fraunces', serif; margin-bottom: 14px; text-align: left; text-decoration: none; box-sizing: border-box; }
.bouton-section:active { transform: scale(0.98); }
.raccourci { flex: 1; background: var(--surface); border: none; border-radius: 14px; padding: 14px 6px; text-decoration: none; color: var(--ink); text-align: center; box-shadow: 0 2px 8px rgba(0,0,0,.06); display: flex; flex-direction: column; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; font-family: inherit; cursor: pointer; }
.raccourci:active { transform: scale(0.97); }
.commande { padding: 14px 0; border-bottom: 1px solid var(--bordure, #eee); }
.commande:last-child { border-bottom: none; }
.commande-top { display: flex; justify-content: space-between; align-items: center; }
.commande-top strong { font-size: 15px; }
.commande small { opacity: .6; }
.statut { font-size: 13px; font-weight: 600; padding: 4px 10px; border-radius: 20px; white-space: nowrap; }
.statut.a_faire { background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #8C1250); }
.statut.en_cours { background: var(--bleu-clair, #dcebf7); color: var(--bleu-texte, #1a5a8a); }
.statut.pret { background: var(--vert-clair, #dcf3e3); color: var(--success); }
.statut.recupere { background: var(--surface-2, #eee); color: var(--texte-2, #888); }
.statut.annule { background: var(--rouge-clair, #f4e4e4); color: var(--texte-2, #999); text-decoration: line-through; }
select.statut-select { margin-top: 8px; font-size: 16px; padding: 10px; min-height: 44px; }
.empty { opacity: .5; font-size: 14px; padding: 10px 0; }
/* Boutons ◀ ▶ des semaines : même taille de doigt qu'avant (règle de theme.css basée sur onclick) */
.fleche-semaine { min-width: 48px !important; min-height: 44px !important; }
/* Ces styles sont maintenant chargés après responsive.css : on remet ses réglages tablette par-dessus */
@media (min-width: 768px) {
  .card { padding: 24px; }
  button.primary, button.secondaire { font-size: 17px; }
}
</style>
