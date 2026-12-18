<!-- Catalogue en plein écran : onglets Pâtisseries / Viennoiseries / Pains, recherche, fiche produit -->
<script>
import { ref } from 'vue';
// Onglet gardé d'une ouverture à l'autre du catalogue (comme avant)
const onglet = ref('patisserie');
</script>

<script setup>
import { computed, onMounted } from 'vue';
import { db, sansAccent } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const emit = defineEmits(['ajouter', 'fermer']); // ajouter(nom, categorie)

const ONGLETS = [
  { cle: 'patisserie', nom: 'Pâtisseries', taille: '15px' },
  { cle: 'viennoiserie', nom: 'Viennoiseries', taille: '14px' },
  { cle: 'pain', nom: 'Pains', taille: '15px' }
];

const produits = ref(null); // null = chargement
const erreur = ref('');
const recherche = ref('');
const fiche = ref(null);    // produit ouvert en grand

// Un produit sans catégorie est rangé dans les pâtisseries
const resultats = computed(() => {
  const r = sansAccent(recherche.value.trim());
  return (produits.value || []).filter(p => (p.categorie || 'patisserie') === onglet.value && (!r || sansAccent(p.nom).includes(r)));
});

onMounted(async () => {
  const { data, error } = await db().from('catalogue_produits').select('*').order('nom');
  if (error) { erreur.value = error.message; return; }
  produits.value = data || [];
});
</script>

<template>
  <Teleport to="body">
    <div id="overlay-catalogue" style="position:fixed;inset:0;background:rgba(36,26,20,.9);z-index:9997;display:flex;flex-direction:column;padding:16px;overflow-y:auto;">
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; gap:10px;">
        <h2 style="color:#fff; font-family:'Fraunces',serif; margin:0; font-size:20px;"><Icone e="🖼️" /> Catalogue</h2>
        <button style="border:none; background:var(--surface, #fff); color:var(--texte, #241A14); padding:10px 18px; border-radius:10px; font-weight:600; flex-shrink:0;" @click="emit('fermer')">✕ Fermer</button>
      </div>
      <input id="recherche-catalogue-commande" v-model="recherche" placeholder="Rechercher un produit..." style="width:100%; padding:14px; border-radius:12px; border:none; font-size:16px; margin-bottom:14px;">
      <div id="onglets-catalogue-commande" style="display:flex; gap:4px; background:rgba(255,255,255,.15); border-radius:14px; padding:4px; margin-bottom:14px;">
        <button v-for="o in ONGLETS" :key="o.cle" :data-onglet="o.cle" :style="{ flex: 1, minHeight: '44px', border: 'none', borderRadius: '11px', fontWeight: 600, fontSize: o.taille, background: onglet === o.cle ? 'var(--surface, #fff)' : 'transparent', color: onglet === o.cle ? '#241A14' : 'var(--surface, #fff)' }" @click="onglet = o.cle">{{ o.nom }}</button>
      </div>
      <div id="grille-catalogue-commande">
        <p v-if="erreur" style="color:#fff;">Erreur : {{ erreur }}</p>
        <p v-else-if="!produits" style="color:#fff; opacity:.7;">Chargement...</p>
        <p v-else-if="!resultats.length" style="color:#fff; opacity:.7;">Aucun produit trouvé dans le catalogue.</p>
        <div v-else style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;">
          <div v-for="p in resultats" :key="p.id ?? p.nom" style="background:var(--surface, #fff); border-radius:10px; overflow:hidden; cursor:pointer;" @click="fiche = p">
            <div style="width:100%; aspect-ratio:1/1; background:var(--surface-2, #eee);">
              <img v-if="p.photo_url" loading="lazy" decoding="async" :src="p.photo_url" style="width:100%; height:100%; object-fit:cover; display:block;">
            </div>
            <div style="padding:6px 4px;">
              <strong style="font-family:'Fraunces',serif; font-size:11px; line-height:1.2; display:block;">{{ p.nom }}</strong>
            </div>
          </div>
        </div>
      </div>

      <!-- Fiche du produit choisi -->
      <div v-if="fiche" id="fiche-catalogue-commande" style="position:fixed; inset:0; background:rgba(0,0,0,.5); z-index:9998; display:flex; align-items:center; justify-content:center; padding:20px;">
        <div style="background:var(--surface, #fff); border-radius:16px; max-width:360px; width:100%; overflow:hidden;">
          <img v-if="fiche.photo_url" loading="lazy" decoding="async" :src="fiche.photo_url" style="width:100%; height:220px; object-fit:cover; display:block;">
          <div style="padding:18px;">
            <h3 style="font-family:'Fraunces',serif; margin:0 0 8px;">{{ fiche.nom }}</h3>
            <p v-if="fiche.description" style="font-size:14px; opacity:.8; margin:0 0 10px;">{{ fiche.description }}</p>
            <div v-if="fiche.allergenes" style="font-size:13px; font-weight:600; color:var(--danger, #B00020); margin-bottom:14px;"><Icone e="⚠️" /> {{ fiche.allergenes }}</div>
            <div style="display:flex; gap:10px;">
              <button style="flex:1; border:none; background:var(--accent); color:var(--texte, #241A14); padding:12px; border-radius:10px; font-weight:600;" @click="emit('ajouter', fiche.nom, fiche.categorie || 'patisserie')">+ Ajouter</button>
              <button style="flex:1; border:1px solid var(--bordure, #ccc); background:var(--surface, #fff); padding:12px; border-radius:10px;" @click="fiche = null">Retour</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
