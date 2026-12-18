<!-- Étiquettes HACCP : bibliothèque de préparations, étiquette avec date limite (DLC) à imprimer -->
<script setup>
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object, atelier: String });

const bibliotheque = ref([]);
const erreur = ref('');
const recherche = ref('');
const charge = ref(false); // rien n'est affiché avant le premier chargement

async function chargerBibliotheque() {
  const { data, error } = await db().from('produits_haccp').select('*').eq('atelier', props.atelier).order('nom');
  if (error) { erreur.value = error.message; return; }
  erreur.value = '';
  bibliotheque.value = data || [];
  charge.value = true;
}

// Recherche sans accents ni majuscules
const normaliser = (texte) => texte.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const resultats = computed(() => {
  const r = normaliser(recherche.value.trim());
  return r ? bibliotheque.value.filter(p => normaliser(p.nom).includes(r)) : bibliotheque.value;
});

// ---------- Ajout d'une préparation ----------
const nom = ref('');
const duree = ref('3');
const allergenes = ref('');
const enCours = ref(false);

const ajouterPreparation = unSeulAppui(async function() {
  const n = nom.value.trim();
  const duree_conservation_jours = parseInt(String(duree.value).replace(/\s/g, '').replace(',', '.')) || 3;
  const all = allergenes.value.trim() || null;
  if (!n) { alert('Merci de donner un nom à la préparation.'); return; }

  enCours.value = true;
  const { error } = await db().from('produits_haccp').insert([
    { nom: n, atelier: props.atelier, duree_conservation_jours, allergenes: all }
  ]);
  enCours.value = false;
  if (error) { alert('Erreur : ' + error.message); return; }

  nom.value = '';
  duree.value = '3';
  allergenes.value = '';
  chargerBibliotheque();
});

// ---------- Étiquette ----------
const etiquette = ref(null); // { nom, fabrication, dlc, auteur, allergenes }
const formaterDateAffichage = (date) => date.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });

const ouvrirEtiquette = unSeulAppui(async function(produit) {
  // DLC = aujourd'hui + durée de conservation
  const aujourdhui = new Date();
  const dlc = new Date(aujourdhui);
  dlc.setDate(dlc.getDate() + produit.duree_conservation_jours);
  const auteur = window.profilActuel ? window.profilActuel.nom : '—';

  etiquette.value = { nom: produit.nom, fabrication: formaterDateAffichage(aujourdhui), dlc: formaterDateAffichage(dlc), auteur, allergenes: produit.allergenes };

  // Trace de l'étiquette imprimée + ajout dans le suivi des DLC
  await db().from('etiquettes_imprimees').insert([{
    produit: produit.nom,
    date_fabrication: dateLocale(aujourdhui),
    dlc: dateLocale(dlc),
    allergenes: produit.allergenes,
    fait_par: auteur,
    atelier: props.atelier
  }]);
  await db().from('dlc').insert([{
    produit: produit.nom,
    date_fabrication: dateLocale(aujourdhui),
    dlc: dateLocale(dlc),
    atelier: props.atelier
  }]);
});

const fermerEtiquette = () => { etiquette.value = null; };
const imprimer = () => window.print();

onMounted(chargerBibliotheque);
</script>

<template>
  <div class="card">
    <h2>Chercher une préparation</h2>
    <input id="recherche-haccp" v-model="recherche" placeholder="ex: crème pâtissière..." autocomplete="off">
  </div>

  <div class="card">
    <h2>Ajouter une préparation</h2>
    <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Nom</label>
    <input id="nom-haccp" v-model="nom" placeholder="ex: Crème citron">
    <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Durée de conservation (jours)</label>
    <input id="duree-haccp" v-model="duree" type="text" inputmode="decimal">
    <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Allergènes (optionnel)</label>
    <input id="allergenes-haccp" v-model="allergenes" placeholder="ex: Lait, Œufs">
    <button id="btn-ajouter-haccp" class="primary" :disabled="enCours" @click="ajouterPreparation">{{ enCours ? 'Enregistrement...' : 'Ajouter à la bibliothèque' }}</button>
  </div>

  <div class="card">
    <div id="liste-produits-haccp">
      <p v-if="erreur" class="empty">Erreur : {{ erreur }}</p>
      <template v-else-if="!charge"></template>
      <p v-else-if="!resultats.length" class="empty">{{ bibliotheque.length === 0 ? 'Aucune préparation pour l\'instant — ajoutes-en une ci-dessus.' : 'Aucune préparation trouvée.' }}</p>
      <template v-else>
        <button v-for="p in resultats" :key="p.id" class="tuile-produit" @click="ouvrirEtiquette(p)">
          <strong>{{ p.nom }}</strong>
          <small>Conservation {{ p.duree_conservation_jours }} jour(s){{ p.allergenes ? ' · Allergènes : ' + p.allergenes : '' }}</small>
        </button>
      </template>
    </div>
  </div>

  <Teleport to="body">
    <div id="overlay-etiquette" :style="{ display: etiquette ? 'flex' : 'none' }">
      <div>
        <div id="etiquette-impression">
          <h3 id="etq-nom">{{ etiquette?.nom }}</h3>
          <div class="ligne"><span>Fabriqué le</span><strong id="etq-fabrication">{{ etiquette?.fabrication }}</strong></div>
          <div class="ligne"><span>À consommer avant</span><strong id="etq-dlc">{{ etiquette?.dlc }}</strong></div>
          <div class="ligne"><span>Fait par</span><strong id="etq-auteur">{{ etiquette?.auteur }}</strong></div>
          <div v-show="etiquette?.allergenes" id="etq-allergenes" class="allergenes"><Icone e="⚠️" /> Allergènes : {{ etiquette?.allergenes }}</div>
        </div>
        <div style="display:flex; gap:10px; margin-top:16px;">
          <button style="flex:1; border:none; background:var(--accent); color:var(--texte, #241A14); padding:14px; border-radius:12px; font-size:16px; font-weight:600;" @click="imprimer"><Icone e="🖨️" /> Imprimer</button>
          <button style="flex:1; border:1px solid var(--bordure, #ccc); background:var(--surface, #fff); color:var(--ink); padding:14px; border-radius:12px; font-size:16px;" @click="fermerEtiquette">Fermer</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style>
main { padding: 20px; max-width: 700px; margin: auto; }
.card { background: var(--surface); border-radius: var(--radius); padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.card h2 { margin-top: 0; font-family: 'Fraunces', serif; font-size: 19px; }
input { width: 100%; padding: 14px; border-radius: 12px; border: 1px solid var(--bordure, #ddd); font-size: 16px; font-family: inherit; }
/* Le bouton « Ajouter » gardait le style du navigateur (+ theme.css) : on annule celui de base.css */
button.primary { margin-top: revert; width: revert; border: revert; background: revert; color: revert; padding: revert; border-radius: revert; font-size: revert; font-weight: revert; }
.tuile-produit { width: 100%; text-align: left; background: var(--surface, #fff); border: none; border-radius: 14px; padding: 16px; margin-bottom: 10px; box-shadow: 0 2px 8px rgba(0,0,0,.06); cursor: pointer; font-family: inherit; }
.tuile-produit:active { transform: scale(0.98); }
.tuile-produit strong { font-family: 'Fraunces', serif; font-size: 16px; }
.tuile-produit small { display: block; opacity: .6; margin-top: 2px; }
.empty { opacity: .5; font-size: 14px; padding: 10px 0; }

/* Étiquette à imprimer */
#overlay-etiquette { position: fixed; inset: 0; background: rgba(36,26,20,.7); display: none; align-items: center; justify-content: center; z-index: 9999; padding: 20px; }
#etiquette-impression { background: var(--surface, #fff); border-radius: 12px; padding: 24px; max-width: 340px; width: 100%; border: 3px solid var(--ink); font-family: 'Inter', Arial, sans-serif; }
#etiquette-impression h3 { font-family: 'Fraunces', serif; font-size: 22px; margin: 0 0 12px; text-align: center; }
#etiquette-impression .ligne { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--bordure, #eee); font-size: 14px; }
#etiquette-impression .ligne:last-child { border-bottom: none; }
#etiquette-impression .allergenes { margin-top: 10px; padding: 10px; background: var(--rouge-clair, #fdeaea); border-radius: 8px; font-size: 13px; font-weight: 600; color: var(--danger); }

/* À l'impression : seulement l'étiquette */
@media print {
  body * { visibility: hidden; }
  #etiquette-impression, #etiquette-impression * { visibility: visible; }
  #etiquette-impression { position: fixed; top: 0; left: 0; border: none; width: 100%; }
  #overlay-etiquette { position: static; background: none; }
}
</style>
