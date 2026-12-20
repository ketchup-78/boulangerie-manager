<!-- Commandes fournisseurs : on note ce qu'il faut acheter (Métro, Moulin…), on coche quand c'est acheté -->
<script setup>
import { demanderConfirmation } from '@/lib/notif.js';
import { getProfil } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, onMounted } from 'vue';
import { db } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const NOMS_FOURNISSEURS = { metro: 'Métro', moulin: 'Moulin', esnault: 'Esnault', le_fort: 'Le Fort' };
const DEPARTEMENTS = { vente: { e: '🛎️', nom: 'Vente' }, boulangerie: { e: '🍞', nom: 'Boulangerie' }, patisserie: { e: '🧁', nom: 'Pâtisserie' } };
const UNITES = [['sac', 'sacs'], ['kg', 'kg'], ['carton', 'cartons'], ['boîte', 'boîtes'], ['pièce', 'pièces'], ['L', 'L'], ['', 'sans unité']];

// Formulaire
const produit = ref('');
const quantite = ref('');
const unite = ref('sac');
const fournisseur = ref('metro');
const departement = ref('vente');
const message = ref({ texte: '', couleur: '' });

// Liste
const voirAchetes = ref(false);
const liste = ref([]);
const etat = ref('chargement'); // chargement | ok | erreur
const erreur = ref('');
const fournisseurOuvert = ref(null);
const articlesDe = (cle) => liste.value.filter(a => a.fournisseur === cle);

async function chargerCourses() {
  let requete = db().from('besoins_fournisseurs').select('*').order('created_at', { ascending: true });
  if (!voirAchetes.value) requete = requete.eq('achete', false);
  const { data, error } = await requete;
  if (error) { erreur.value = error.message; etat.value = 'erreur'; return; }
  liste.value = data || [];
  etat.value = 'ok';
}

// Toucher une tuile ouvre la liste de ce fournisseur (la retoucher la referme)
function ouvrirFournisseur(cle) { fournisseurOuvert.value = (fournisseurOuvert.value === cle) ? null : cle; }

let minuteur;
function messageCourse(t, bon) {
  message.value = { texte: t, couleur: bon ? '#2E7D32' : '#B00020' };
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { message.value.texte = ''; }, bon ? 3000 : 8000);
}

const ajouterArticle = unSeulAppui(async function() {
  const p = produit.value.trim();
  const brut = quantite.value.trim().replace(',', '.');
  const u = unite.value;
  let q = null;
  if (brut) {
    const n = parseFloat(brut);
    if (!isFinite(n) || n <= 0) { messageCourse('Mets un nombre dans la quantité, par exemple 2.'); return; }
    // « 2 sacs », « 1,5 kg »… (pluriel seulement pour les unités qui en prennent un)
    const nTxt = String(n).replace('.', ',');
    const plur = n > 1 && ['sac', 'carton', 'boîte', 'pièce'].includes(u) ? 's' : '';
    q = nTxt + (u ? ' ' + u + plur : '');
  }
  const ajoute_par = getProfil() ? getProfil().nom : null;
  if (!p) { messageCourse('Merci de préciser le produit.'); return; }

  const { error } = await db().from('besoins_fournisseurs').insert([
    { produit: p, quantite: q, fournisseur: fournisseur.value, departement: departement.value, ajoute_par }
  ]);
  if (error) { messageCourse('Erreur : ' + error.message); return; }

  produit.value = '';
  quantite.value = '';
  messageCourse('✅ Ajouté.', true);
  chargerCourses();
});

// Coché = acheté (la liste se met à jour par le temps réel)
async function basculerAchete(id, achete) {
  const { error } = await db().from('besoins_fournisseurs').update({ achete }).eq('id', id);
  if (error) messageCourse('Erreur : ' + error.message);
}

async function supprimerArticle(id) {
  if (!(await demanderConfirmation('Supprimer définitivement cet article de la liste ?'))) return;
  const { error } = await db().from('besoins_fournisseurs').delete().eq('id', id);
  if (error) { messageCourse('Erreur : ' + error.message); return; }
  chargerCourses();
}

async function supprimerListeFournisseur(f) {
  if (!(await demanderConfirmation(`Supprimer TOUS les articles de la liste ${NOMS_FOURNISSEURS[f]} ? Cette action est irréversible.`))) return;
  const { error } = await db().from('besoins_fournisseurs').delete().eq('fournisseur', f);
  if (error) { messageCourse('Erreur : ' + error.message); return; }
  chargerCourses();
}

onMounted(() => {
  chargerCourses();
  db().channel('courses')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'besoins_fournisseurs' }, chargerCourses)
    .subscribe();
});
</script>

<template>
  <div class="card">
    <h2>Ajouter un article</h2>
    <label>Produit</label>
    <input id="produit-course" v-model="produit" placeholder="ex: Farine T65">

    <label>Quantité (optionnel)</label>
    <div style="display:flex; gap:10px;">
      <input id="quantite-course" v-model="quantite" type="text" inputmode="decimal" placeholder="ex: 2" aria-label="Quantité" style="flex:1; min-width:0;">
      <select id="unite-course" v-model="unite" aria-label="Unité" style="width:140px; padding:12px; border-radius:10px; border:1px solid var(--bordure, #ddd); font-size:15px; font-family:inherit; background:var(--surface, #fff);">
        <option v-for="[v, t] in UNITES" :key="v" :value="v">{{ t }}</option>
      </select>
    </div>

    <div class="row">
      <div>
        <label>Fournisseur</label>
        <select id="fournisseur-course" v-model="fournisseur">
          <option v-for="(nom, cle) in NOMS_FOURNISSEURS" :key="cle" :value="cle">{{ nom }}</option>
        </select>
      </div>
      <div>
        <label>Pour</label>
        <select id="departement-course" v-model="departement">
          <option v-for="(d, cle) in DEPARTEMENTS" :key="cle" :value="cle">{{ d.nom }}</option>
        </select>
      </div>
    </div>

    <button class="primary" @click="ajouterArticle">Ajouter à la liste</button>
    <div id="msg-course" role="alert" style="text-align:center; font-weight:600; margin-top:10px; min-height:22px;" :style="{ color: message.couleur }"><template v-if="message.texte.startsWith('✅')"><Icone e="✅" />{{ message.texte.replace(/^✅/, '') }}</template><template v-else>{{ message.texte }}</template></div>
  </div>

  <div class="card">
    <h2>Liste par fournisseur</h2>
    <label class="case">
      <input id="toggle-achetes" v-model="voirAchetes" type="checkbox" @change="chargerCourses">
      Voir aussi les articles déjà achetés
    </label>
    <div id="liste-courses" style="margin-top:14px;">
      <p v-if="etat === 'chargement'" class="empty">Chargement...</p>
      <p v-else-if="etat === 'erreur'" class="empty">Erreur : {{ erreur }}</p>
      <template v-else>
        <!-- Une tuile par fournisseur avec le nombre d'articles -->
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <div v-for="(nom, cle) in NOMS_FOURNISSEURS" :key="cle" style="cursor:pointer; text-align:center; padding:16px 8px; border-radius:14px; flex:1; min-width:100px;" :style="{ background: fournisseurOuvert === cle ? 'var(--rose-clair, #FBE4F0)' : 'var(--fond, #f7f4ee)' }" @click="ouvrirFournisseur(cle)">
            <div style="font-family:'Fraunces',serif; font-weight:700; font-size:15px;">{{ nom }}</div>
            <div style="font-size:20px; font-weight:700; color:var(--accent-dark); margin-top:6px;">{{ articlesDe(cle).length }}</div>
          </div>
        </div>
        <div v-if="fournisseurOuvert" style="margin-top:16px;">
          <template v-if="articlesDe(fournisseurOuvert).length">
            <button style="border:none; background:none; color:var(--danger); font-size:13px; text-decoration:underline; cursor:pointer; margin-bottom:10px; padding:0;" @click="supprimerListeFournisseur(fournisseurOuvert)">Vider toute la liste {{ NOMS_FOURNISSEURS[fournisseurOuvert] }}</button>
            <div v-for="a in articlesDe(fournisseurOuvert)" :key="a.id" class="article">
              <input type="checkbox" :checked="a.achete" @change="basculerAchete(a.id, $event.target.checked)">
              <div style="flex:1;" :style="a.achete ? 'opacity:.4; text-decoration:line-through;' : ''">
                <strong>{{ a.produit }}</strong>{{ a.quantite ? ' — ' + a.quantite : '' }}<br>
                <span class="badge" :class="a.departement"><template v-if="DEPARTEMENTS[a.departement]"><Icone :e="DEPARTEMENTS[a.departement].e" /> {{ DEPARTEMENTS[a.departement].nom }}</template></span>
              </div>
              <button style="border:none; background:none; font-size:18px; cursor:pointer; opacity:.4; padding:4px;" @click="supprimerArticle(a.id)"><Icone e="🗑️" /></button>
            </div>
          </template>
          <p v-else class="empty">Rien pour {{ NOMS_FOURNISSEURS[fournisseurOuvert] }} pour l'instant.</p>
        </div>
      </template>
    </div>
  </div>
</template>

<style>
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
main { padding: 20px; max-width: 700px; margin: auto; }
.card { background: var(--surface); border-radius: var(--radius); padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.card h2 { margin-top: 0; font-family: 'Fraunces', serif; font-size: 19px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, select { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
.row { display: flex; gap: 10px; }
.row > div { flex: 1; }
button.primary { margin-top: 16px; width: 100%; border: none; background: var(--accent); color: var(--texte, #241A14); padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.primary:active { transform: scale(0.98); }
.fournisseur-titre { font-family: 'Fraunces', serif; font-size: 18px; font-weight: 700; margin: 0 0 8px; }
.article { display: flex; align-items: flex-start; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--bordure, #eee); }
.article:last-child { border-bottom: none; }
.article input[type="checkbox"] { width: auto; margin-top: 4px; }
/* Pastille du service qui a besoin de l'article */
.badge { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 20px; display: inline-block; margin-top: 4px; }
.badge.vente { background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #8C1250); }
.badge.boulangerie { background: var(--surface-2, #ead9c4); color: var(--orange-texte, #7a4a1a); }
.badge.patisserie { background: var(--rose-clair, #f3ddea); color: var(--accent-texte, #8a3a68); }
.empty { opacity: .5; font-size: 14px; padding: 10px 0; }
label.case { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 14px; opacity: .8; }
label.case input { width: auto; }
</style>
