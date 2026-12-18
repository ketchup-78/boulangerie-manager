<!-- Catalogue produits : fiches avec photo, rangées en onglets Pâtisseries / Viennoiseries / Pains.
     Le chef ajoute, déplace d'un rayon à l'autre, et supprime en glissant une fiche vers la gauche. -->
<script setup>
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { db, sansAccent } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ profil: Object });

const NOMS_RAYONS = { patisserie: 'Pâtisseries', viennoiserie: 'Viennoiseries', pain: 'Pains' };
const estChef = props.profil.role === 'chef';

const produits = ref([]);
const etat = ref('chargement'); // chargement | erreur | pret
const erreur = ref('');
const recherche = ref('');
const onglet = ref((() => { try { return localStorage.getItem('bm_onglet_catalogue') || 'patisserie'; } catch (e) { return 'patisserie'; } })());

// Un produit sans rayon est une pâtisserie (anciens produits)
const rayon = (p) => p.categorie || 'patisserie';
const texteCherche = computed(() => sansAccent(recherche.value.trim()));
const correspond = (p) => !texteCherche.value || sansAccent(p.nom).includes(texteCherche.value);
const nombreDans = (c) => produits.value.filter(p => rayon(p) === c && correspond(p)).length;
const resultats = computed(() => produits.value.filter(p => rayon(p) === onglet.value && correspond(p)));
const autresRayons = (p) => Object.keys(NOMS_RAYONS).filter(c => c !== rayon(p));

function changerOnglet(c) {
  onglet.value = c;
  try { localStorage.setItem('bm_onglet_catalogue', c); } catch (e) {}
}

async function chargerCatalogue() {
  const { data, error } = await db().from('catalogue_produits').select('*').order('nom');
  if (error) { erreur.value = error.message; etat.value = 'erreur'; return; }
  produits.value = data || [];
  etat.value = 'pret';
}

async function supprimerProduit(id) {
  const p = produits.value.find(x => x.id === id); if (!p) return;
  if (!(await window.demanderConfirmation('Supprimer « ' + p.nom + ' » du catalogue ?', { detail: 'Il ne sera plus proposé en boutique. Les commandes déjà passées ne changent pas.', bouton: 'Supprimer' }))) return;
  const { error } = await db().from('catalogue_produits').delete().eq('id', id);
  if (error) { window.toastErreur(error.message); return; }
  // la photo est retirée du stockage
  if (p.photo_url) {
    const i = p.photo_url.indexOf('/Catalogue/');
    if (i !== -1) await db().storage.from('Catalogue').remove([decodeURIComponent(p.photo_url.slice(i + 11).split('?')[0])]);
  }
  produits.value = produits.value.filter(x => x.id !== id);
  window.toastOk(p.nom + ' supprimé du catalogue');
}

async function deplacerProduit(id, vers) {
  const p = produits.value.find(x => x.id === id); if (!p) return;
  const avant = rayon(p);
  const { error } = await db().from('catalogue_produits').update({ categorie: vers }).eq('id', id);
  if (error) { window.toastErreur(error.message); return; }
  p.categorie = vers;
  window.toastOk(p.nom + ' → ' + NOMS_RAYONS[vers], 'Annuler', () => deplacerProduit(id, avant));
}

// ---------- Glisser une fiche vers la gauche pour faire apparaître « Supprimer » (chef) ----------
let tuileOuverte = null;
const LARGEUR_SUP = 110;
function fermerTuile(t) { if (t) { t.style.transform = ''; t.dataset.ouvert = ''; } if (tuileOuverte === t) tuileOuverte = null; }
function activerGlisse(tuile) {
  let x0 = 0, y0 = 0, base = 0, dx = 0, actif = false, decide = false, glisse = false;
  tuile.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; y0 = e.clientY; base = tuile.dataset.ouvert ? -LARGEUR_SUP : 0; dx = 0; actif = true; decide = false; glisse = false; });
  tuile.addEventListener('pointermove', e => {
    if (!actif) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!decide && Math.abs(mx) + Math.abs(my) > 10) { decide = true; glisse = Math.abs(mx) > Math.abs(my); if (glisse) { tuile.setPointerCapture(e.pointerId); tuile.classList.add('tire'); if (tuileOuverte && tuileOuverte !== tuile) fermerTuile(tuileOuverte); } }
    if (!glisse) return;
    dx = mx;
    let pos = base + dx;
    if (pos > 0) pos *= 0.25;                                                   // résistance vers la droite
    if (pos < -LARGEUR_SUP) pos = -LARGEUR_SUP + (pos + LARGEUR_SUP) * 0.25;    // et au-delà du bouton
    tuile.style.transform = `translateX(${pos}px)`;
  });
  const fin = () => {
    if (!actif) return; actif = false; tuile.classList.remove('tire');
    if (!glisse) return;
    const ouvrir = base + dx < -LARGEUR_SUP / 2;
    tuile.style.transform = ouvrir ? `translateX(${-LARGEUR_SUP}px)` : '';
    tuile.dataset.ouvert = ouvrir ? '1' : '';
    tuileOuverte = ouvrir ? tuile : (tuileOuverte === tuile ? null : tuileOuverte);
  };
  tuile.addEventListener('pointerup', fin);
  tuile.addEventListener('pointercancel', fin);
  // un glissé n'est pas un clic ; toucher une fiche ouverte la referme
  tuile.addEventListener('click', e => {
    if (glisse) { glisse = false; e.stopPropagation(); return; }
    if (tuile.dataset.ouvert) { fermerTuile(tuile); e.stopPropagation(); }
  }, true);
}
const vGlisse = { mounted: activerGlisse };
// Comme avant (la liste était redessinée) : toute mise à jour de la liste referme la fiche ouverte
watch(resultats, () => fermerTuile(tuileOuverte));

// ---------- Ajout d'un produit (chef) ----------
const catAjout = ref('patisserie');
const nom = ref('');
const description = ref('');
const allergenes = ref('');
const enCours = ref(false);
const champPhoto = ref(null);
const cadre = ref(null);
const image = ref(null);
const zoom = ref(100);
const aUnePhoto = ref(false); // zone de cadrage affichée

// Cadrage de la photo : carré, glissé au doigt, zoom 100 à 300 %
let cadragePosition = { x: 0, y: 0 };
let cadrageEchelle = 1;
let cadrageImageNaturelle = { largeur: 0, hauteur: 0 };
let cadrageEnCours = false;
let cadrageDepart = { x: 0, y: 0 };

function chargerPhotoPourCadrage(e) {
  const fichier = e.target.files[0];
  if (!fichier) return;
  const lecteur = new FileReader();
  lecteur.onload = (ev) => {
    const img = image.value;
    img.onload = () => {
      cadrageImageNaturelle = { largeur: img.naturalWidth, hauteur: img.naturalHeight };
      zoom.value = 100;
      cadrageEchelle = 1;
      cadragePosition = { x: 0, y: 0 };
      aUnePhoto.value = true;
      // le cadre doit être visible pour connaître sa taille
      requestAnimationFrame(positionnerImageCadrage);
    };
    img.src = ev.target.result;
  };
  lecteur.readAsDataURL(fichier);
}

function positionnerImageCadrage() {
  const img = image.value;
  const cote = cadre.value.clientWidth;
  // Le petit côté remplit le cadre carré, puis on applique le zoom
  const ratio = Math.max(cote / cadrageImageNaturelle.largeur, cote / cadrageImageNaturelle.hauteur) * cadrageEchelle;
  const largeurAffichee = cadrageImageNaturelle.largeur * ratio;
  const hauteurAffichee = cadrageImageNaturelle.hauteur * ratio;
  img.style.width = largeurAffichee + 'px';
  img.style.height = hauteurAffichee + 'px';
  // Jamais de vide dans le cadre
  cadragePosition.x = Math.min(0, Math.max(cote - largeurAffichee, cadragePosition.x));
  cadragePosition.y = Math.min(0, Math.max(cote - hauteurAffichee, cadragePosition.y));
  img.style.left = cadragePosition.x + 'px';
  img.style.top = cadragePosition.y + 'px';
}

function appliquerCadrage() {
  cadrageEchelle = zoom.value / 100;
  positionnerImageCadrage();
}

const debutCadrage = (x, y) => { cadrageEnCours = true; cadrageDepart = { x: x - cadragePosition.x, y: y - cadragePosition.y }; };
const bougeCadrage = (x, y) => {
  if (!cadrageEnCours) return;
  cadragePosition.x = x - cadrageDepart.x;
  cadragePosition.y = y - cadrageDepart.y;
  positionnerImageCadrage();
};
const finCadrage = () => { cadrageEnCours = false; };
const sourisBouge = (e) => bougeCadrage(e.clientX, e.clientY);
const doigtBouge = (e) => { const t = e.touches[0]; bougeCadrage(t.clientX, t.clientY); e.preventDefault(); };

// Fichier final (carré 800 px) à partir de ce qui est visible dans le cadre
function genererImageCadree() {
  return new Promise((resolve) => {
    const img = image.value;
    const cote = cadre.value.clientWidth;
    const tailleSortie = 800;
    const ratioAffichage = parseFloat(img.style.width) / cadrageImageNaturelle.largeur;
    const canvas = document.createElement('canvas');
    canvas.width = tailleSortie;
    canvas.height = tailleSortie;
    canvas.getContext('2d').drawImage(img, -cadragePosition.x / ratioAffichage, -cadragePosition.y / ratioAffichage, cote / ratioAffichage, cote / ratioAffichage, 0, 0, tailleSortie, tailleSortie);
    canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.9);
  });
}

const ajouterProduit = unSeulAppui(async function() {
  if (!props.profil || props.profil.role !== 'chef') { alert('Seul le chef peut modifier le catalogue.'); return; }
  const nomProduit = nom.value.trim();
  if (!nomProduit) { alert('Merci de donner un nom au produit.'); return; }

  enCours.value = true;
  let photo_url = null;
  if (aUnePhoto.value) {
    const blobCadre = await genererImageCadree();
    const nomFichier = Date.now() + '-photo.jpg';
    const { error: erreurUpload } = await db().storage.from('Catalogue').upload(nomFichier, blobCadre, { contentType: 'image/jpeg' });
    if (erreurUpload) {
      alert("Erreur lors de l'envoi de la photo : " + erreurUpload.message);
      enCours.value = false;
      return;
    }
    photo_url = db().storage.from('Catalogue').getPublicUrl(nomFichier).data.publicUrl;
  }

  const { error } = await db().from('catalogue_produits').insert([
    { nom: nomProduit, description: description.value.trim() || null, allergenes: allergenes.value.trim() || null, photo_url, categorie: catAjout.value }
  ]);
  enCours.value = false;
  if (error) { alert('Erreur : ' + error.message); return; }

  nom.value = '';
  changerOnglet(catAjout.value);
  description.value = '';
  allergenes.value = '';
  champPhoto.value.value = '';
  aUnePhoto.value = false;
  chargerCatalogue();
});

onMounted(() => {
  chargerCatalogue();
  window.addEventListener('mousemove', sourisBouge);
  window.addEventListener('mouseup', finCadrage);
  if (cadre.value) cadre.value.addEventListener('touchmove', doigtBouge, { passive: false });
});
onUnmounted(() => {
  window.removeEventListener('mousemove', sourisBouge);
  window.removeEventListener('mouseup', finCadrage);
});
</script>

<template>
  <div v-if="estChef" class="card" id="card-ajout-produit">
    <h2>Ajouter un produit</h2>
    <label>Rayon</label>
    <div class="choix-cat">
      <button v-for="(n, c) in NOMS_RAYONS" :key="c" type="button" :class="{ on: catAjout === c }" @click="catAjout = c">{{ n }}</button>
    </div>
    <label>Nom</label>
    <input v-model="nom" :placeholder="catAjout === 'pain' ? 'ex: Pain au maïs' : 'ex: Tarte aux fraises'">
    <label>Description</label>
    <textarea v-model="description" placeholder="ex: Pâte sablée, crème pâtissière vanille, fraises fraîches"></textarea>
    <label>Allergènes</label>
    <input v-model="allergenes" placeholder="ex: Lait, Œufs, Gluten">
    <label>Photo</label>
    <input ref="champPhoto" type="file" accept="image/*" style="display:none;" @change="chargerPhotoPourCadrage">
    <button type="button" class="choisir-photo" @click="champPhoto.click()"><Icone e="📷" /> Choisir une photo</button>

    <div v-show="aUnePhoto" style="margin-top:14px;">
      <div ref="cadre" class="cadre-photo"
           @mousedown="debutCadrage($event.clientX, $event.clientY)"
           @touchstart="debutCadrage($event.touches[0].clientX, $event.touches[0].clientY)"
           @touchend="finCadrage">
        <img ref="image">
      </div>
      <label style="margin-top:10px;">Zoom</label>
      <input v-model="zoom" type="range" min="100" max="300" style="width:100%;" @input="appliquerCadrage">
      <p style="font-size:13px; opacity:.6; margin:6px 0 0;">Glisse la photo avec le doigt pour la repositionner.</p>
    </div>{{ ' ' }}
    <button class="primary" :disabled="enCours" @click="ajouterProduit">{{ enCours ? 'Enregistrement...' : 'Ajouter au catalogue' }}</button>
  </div>

  <div class="card">
    <label><Icone e="🔍" /> Rechercher un produit</label>
    <input v-model="recherche" placeholder="ex: tarte...">
  </div>

  <div class="onglets" role="tablist">
    <button v-for="(n, c) in NOMS_RAYONS" :key="c" role="tab" :class="{ on: etat === 'pret' && onglet === c }"
            :aria-selected="etat === 'pret' ? String(onglet === c) : null" @click="changerOnglet(c)">
      {{ n }}<small>{{ etat === 'pret' ? ' ' + nombreDans(c) : '' }}</small>
    </button>
  </div>

  <div>
    <p v-if="etat === 'chargement'" class="empty">Chargement...</p>
    <p v-else-if="etat === 'erreur'" class="empty">Erreur : {{ erreur }}</p>
    <p v-else-if="!resultats.length" class="empty">{{ texteCherche ? 'Aucun résultat dans cet onglet.' : 'Rien dans « ' + NOMS_RAYONS[onglet] + ' » pour l\'instant.' }}</p>
    <template v-else>
      <p v-if="estChef" class="aide-glisse">Glisse un produit vers la gauche pour le supprimer.</p>
      <template v-for="p in resultats" :key="p.id">
        <!-- Chef : la fiche glisse au-dessus du bouton rouge « Supprimer » -->
        <div v-if="estChef" class="glisse">
          <button class="sup-fiche" tabindex="-1" @click="supprimerProduit(p.id)">Supprimer</button>
          <div v-glisse class="fiche">
            <img v-if="p.photo_url" loading="lazy" decoding="async" draggable="false" :src="p.photo_url" :alt="p.nom">
            <div class="contenu">
              <h3>{{ p.nom }}</h3>
              <p v-if="p.description">{{ p.description }}</p>
              <div v-if="p.allergenes" class="allergenes"><Icone e="⚠️" /> Allergènes : {{ p.allergenes }}</div>
              <template v-for="(c, i) in autresRayons(p)" :key="c">{{ i ? ' ' : '' }}<button class="deplacer" @click="deplacerProduit(p.id, c)">Vers {{ NOMS_RAYONS[c] }}</button></template>
            </div>
          </div>
        </div>
        <div v-else class="fiche">
          <img v-if="p.photo_url" loading="lazy" decoding="async" draggable="false" :src="p.photo_url" :alt="p.nom">
          <div class="contenu">
            <h3>{{ p.nom }}</h3>
            <p v-if="p.description">{{ p.description }}</p>
            <div v-if="p.allergenes" class="allergenes"><Icone e="⚠️" /> Allergènes : {{ p.allergenes }}</div>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<style>
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, textarea { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #ddd; font-size: 15px; font-family: inherit; }
textarea { min-height: 70px; resize: vertical; }
button.primary:active { transform: scale(0.98); }
button.primary:disabled { opacity: .5; }
.choisir-photo { width: 100%; border: 1px solid #ddd; background: #fff; color: var(--ink); padding: 12px; border-radius: 10px; font-size: 15px; }
.cadre-photo { position: relative; width: 100%; aspect-ratio: 1/1; overflow: hidden; border-radius: 14px; background: #eee; touch-action: none; cursor: grab; }
.cadre-photo img { position: absolute; max-width: none; user-select: none; -webkit-user-drag: none; }

/* Fiches produit */
.fiche { background: #fff; border-radius: 16px; margin-bottom: 14px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.fiche img { width: 100%; height: 180px; object-fit: cover; display: block; }
.fiche .contenu { padding: 14px 16px; }
.fiche h3 { margin: 0 0 6px; font-family: 'Fraunces', serif; font-size: 17px; }
.fiche p { margin: 0; font-size: 14px; opacity: .85; line-height: 1.4; }
.fiche .allergenes { margin-top: 8px; font-size: 13px; font-weight: 600; color: var(--danger); }

/* Onglets des rayons */
.onglets { display: flex; gap: 4px; background: #EDE5DB; border-radius: 14px; padding: 4px; margin: 0 0 14px; position: sticky; top: 8px; z-index: 5; }
.onglets button { flex: 1; min-height: 44px; border: none; border-radius: 11px; background: none; font: 600 16px 'Inter', sans-serif; color: #6B5B52; cursor: pointer; white-space: nowrap; padding: 0 4px; }
.onglets button.on { background: #fff; color: #241A14; box-shadow: 0 1px 3px rgba(0,0,0,.1); }
.onglets button small { font-weight: 500; opacity: .7; margin-left: 4px; }
@media (max-width: 430px) { .onglets button { font-size: 13.5px; } .onglets button small { margin-left: 2px; } }
.choix-cat { display: flex; gap: 8px; margin: 4px 0 6px; }
.choix-cat button { flex: 1; min-height: 44px; border-radius: 12px; border: 1.5px solid #E2D8CD; background: #fff; font: 600 15px 'Inter', sans-serif; color: #241A14; cursor: pointer; }
.choix-cat button.on { border-color: #D81B7B; background: #FBE4F0; color: #A8135E; }
.deplacer { margin-top: 10px; min-height: 40px; border: 1px solid #E2D8CD; background: #fff; border-radius: 10px; padding: 0 12px; font: 600 13px 'Inter', sans-serif; color: #6B5B52; cursor: pointer; }

/* Glisser pour supprimer */
.glisse { position: relative; margin-bottom: 14px; border-radius: 16px; overflow: hidden; background: #C62828; }
.glisse .sup-fiche { position: absolute; right: 0; top: 0; bottom: 0; width: 110px; border: none; background: #C62828; color: #fff; font: 700 15px 'Inter', sans-serif; cursor: pointer; }
.glisse > .fiche img { -webkit-user-drag: none; user-select: none; pointer-events: none; }
.glisse > .fiche { position: relative; margin-bottom: 0; touch-action: pan-y; user-select: none; -webkit-user-select: none; transition: transform .25s cubic-bezier(.2,.8,.2,1); }
.glisse > .fiche.tire { transition: none; }
@media (prefers-reduced-motion: reduce) { .glisse > .fiche { transition: none; } }
.aide-glisse { font-size: 13px; color: #6B5B52; margin: -4px 4px 10px; }
</style>
