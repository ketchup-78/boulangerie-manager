<!-- Boutique Casino (gestion) : demandes de retrait à valider, produits proposés au client Casino -->
<script setup>
import { demanderConfirmation, avertir, champManquant, toastOk } from '@/lib/notif.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, computed, onMounted } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import ProduitsNonFournis from './casino/ProduitsNonFournis.vue';

const props = defineProps({ profil: Object });
const estChef = props.profil.role === 'chef'; // Mathieu ne voit que les demandes à valider

const lienClient = new URL('casino.html', location.href).href;

function nettoyerNomFichier(nom) {
  return nom.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_');
}

// Réduit la photo pour qu'elle reste légère sur le téléphone du client
function reduireImage(fichier, max = 900) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * ratio); c.height = Math.round(img.height * ratio);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? resolve(b) : reject(new Error('Photo illisible')), 'image/jpeg', 0.85);
    };
    img.onerror = () => reject(new Error('Photo illisible'));
    img.src = URL.createObjectURL(fichier);
  });
}

// ---------- Produits ----------
const produits = ref([]);
const etatListe = ref('chargement'); // chargement | ok | erreur
const erreurListe = ref('');
async function chargerProduits() {
  const { data, error } = await db().from('produits_casino').select('*')
    .order('ordre', { ascending: true }).order('nom', { ascending: true });
  if (error) { erreurListe.value = error.message; etatListe.value = 'erreur'; return; }
  produits.value = data || [];
  etatListe.value = 'ok';
  const r = await db().from('sections_boutique').select('section, masquee').eq('boutique', 'casino');
  sectionsMasquees.value = (r.data || []).filter(x => x.masquee).map(x => x.section);
}

// Onglets saisonniers : les afficher ou non chez le client, sans toucher aux produits
const sectionsMasquees = ref([]);
const sectionsPresentes = computed(() => Object.keys(SECTIONS).filter(cle => produits.value.some(p => p.section === cle)));
async function basculerSection(cle) {
  const masquee = !sectionsMasquees.value.includes(cle);
  const { error } = await db().from('sections_boutique').upsert({ boutique: 'casino', section: cle, masquee }, { onConflict: 'boutique,section' });
  if (error) { avertir('Erreur : ' + error.message); return; }
  sectionsMasquees.value = masquee ? [...sectionsMasquees.value, cle] : sectionsMasquees.value.filter(x => x !== cle);
  toastOk(masquee ? 'Onglet « ' + SECTIONS[cle] + ' » caché chez le client.' : 'Onglet « ' + SECTIONS[cle] + ' » visible chez le client.');
}

// Formulaire (ajout ou modification)
const enEdition = ref(null);
const nom = ref('');
const description = ref('');
const quantiteMax = ref('');
const delaiJours = ref('');   // à commander X jours à l'avance (ex. galettes : 2)
const dispoDebut = ref('');   // disponible seulement à partir de cette date (ex. galettes : 3 janvier)
// Plusieurs choix : une seule carte chez le client, une case à cocher par choix (taille, tranché…).
// Chaque choix est enregistré comme un produit à part (« Galettes des rois 6 pers », « Seigle noix tranché ») :
// le labo et la facture ne changent pas.
const TAILLES = ['4 pers', '6 pers', '8 pers', '10 pers', 'tranché', 'non tranché'];
const plusieursTailles = ref(false);
const tailles = ref([]);          // tailles cochées
const autreTaille = ref('');
const groupeEdite = ref(null);    // nom de la carte commune en cours de modification
const section = ref('');   // '' (tous les jours), 'fetes' ou 'epiphanie' : section à part sur la page du client
const SECTIONS = { fetes: 'Fin d\'année', epiphanie: 'Épiphanie' };
const champPhoto = ref(null);
const nomPhoto = ref('');   // nom de la photo choisie (affiché sur le bouton)
const photoX = ref(50);
const photoY = ref(50);
const apercu = ref('');
const enCours = ref(false);

function modifier(i) {
  const p = produits.value[i];
  enEdition.value = p;
  nom.value = p.groupe || p.nom;
  groupeEdite.value = p.groupe || null;
  plusieursTailles.value = !!p.groupe;
  tailles.value = p.groupe ? produits.value.filter(x => x.groupe === p.groupe && x.actif !== false).map(x => x.variante).filter(Boolean) : [];
  autreTaille.value = '';
  description.value = p.description || '';
  quantiteMax.value = p.quantite_max || '';
  delaiJours.value = p.delai_jours || '';
  dispoDebut.value = p.dispo_debut || '';
  section.value = p.section || '';
  champPhoto.value.value = ''; nomPhoto.value = '';
  photoX.value = p.photo_x ?? 50;
  photoY.value = p.photo_y ?? 50;
  if (p.photo_url) apercu.value = p.photo_url;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function annulerEdition() {
  enEdition.value = null;
  nom.value = '';
  description.value = '';
  quantiteMax.value = '';
  delaiJours.value = '';
  dispoDebut.value = '';
  plusieursTailles.value = false;
  tailles.value = [];
  autreTaille.value = '';
  groupeEdite.value = null;
  section.value = '';
  champPhoto.value.value = ''; nomPhoto.value = '';
}

const enregistrerProduit = unSeulAppui(async function() {
  const n = nom.value.trim();
  const desc = description.value.trim() || null;
  const brut = String(quantiteMax.value).trim();
  const quantite_max = brut ? parseInt(brut, 10) : null;
  if (brut && (isNaN(quantite_max) || quantite_max <= 0)) { avertir('La limite doit être un nombre supérieur à 0.'); return; }
  const brutDelai = String(delaiJours.value).trim();
  const delai_jours = brutDelai ? parseInt(brutDelai, 10) : null;
  if (brutDelai && (isNaN(delai_jours) || delai_jours < 0)) { avertir('Le délai doit être un nombre de jours (ex : 2).'); return; }
  const fichier = champPhoto.value.files[0];
  if (!n) { avertir('Donne un nom au produit.'); return; }
  const edite = enEdition.value;
  enCours.value = true;
  try {
    let photo_url = edite ? edite.photo_url : null;
    // Le centrage de la photo n'est gardé que si on modifie sans changer de photo
    const photo_x = edite && !fichier ? parseInt(photoX.value, 10) : 50;
    const photo_y = edite && !fichier ? parseInt(photoY.value, 10) : 50;
    if (fichier) {
      const blob = await reduireImage(fichier);
      const chemin = 'casino/' + Date.now() + '-' + nettoyerNomFichier(n) + '.jpg';
      const { error: errUp } = await db().storage.from('Catalogue').upload(chemin, blob, { contentType: 'image/jpeg' });
      if (errUp) throw new Error('Photo : ' + errUp.message);
      photo_url = db().storage.from('Catalogue').getPublicUrl(chemin).data.publicUrl;
    }
    const commun = { description: desc, photo_url, quantite_max, delai_jours: delai_jours || null, dispo_debut: dispoDebut.value || null, photo_x, photo_y, section: section.value || null };
    let ordre = produits.value.length ? Math.max(...produits.value.map(p => p.ordre || 0)) + 1 : 1;
    if (plusieursTailles.value) {
      // Une ligne par taille cochée ; les tailles décochées sont masquées (l'historique des commandes reste)
      const choisies = [...tailles.value, ...autreTaille.value.split(',').map(t => t.trim()).filter(Boolean)];
      if (!choisies.length) { champManquant('Coche au moins un choix.', document.getElementById('choix-tailles')); enCours.value = false; return; }
      const existants = produits.value.filter(x => x.groupe && x.groupe === (groupeEdite.value || n));
      for (const t of choisies) {
        const deja = existants.find(x => x.variante === t);
        const ligne = { ...commun, nom: n + ' ' + t, groupe: n, variante: t, actif: true };
        const { error } = deja
          ? await db().from('produits_casino').update(ligne).eq('id', deja.id)
          : await db().from('produits_casino').insert([{ ...ligne, ordre: ordre++ }]);
        if (error) throw new Error(error.message.includes('duplicate') ? '« ' + ligne.nom + ' » existe déjà.' : error.message);
      }
      // Un produit seul transformé en « plusieurs choix » : l'ancienne fiche est masquée (remplacée par les choix)
      if (edite && !edite.groupe) {
        const { error } = await db().from('produits_casino').update({ actif: false }).eq('id', edite.id);
        if (error) throw new Error(error.message);
      }
      for (const x of existants.filter(x => !choisies.includes(x.variante))) {
        const { error } = await db().from('produits_casino').update({ actif: false }).eq('id', x.id);
        if (error) throw new Error(error.message);
      }
    } else if (edite) {
      const { error } = await db().from('produits_casino').update({ ...commun, nom: n, groupe: null, variante: null }).eq('id', edite.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await db().from('produits_casino').insert([{ ...commun, nom: n, ordre }]);
      if (error) throw new Error(error.message.includes('duplicate') ? 'Ce produit existe déjà.' : error.message);
    }
    annulerEdition();
    await chargerProduits();
  } catch (e) {
    avertir('Erreur : ' + e.message);
  }
  enCours.value = false;
});

// Liste de l'admin : une seule ligne par carte à plusieurs choix (« Punchy » au lieu de Punchy / Punchy tranché /
// Punchy non tranché). L'ancienne fiche masquée, remplacée par les choix, n'est plus affichée.
const lignesAdmin = computed(() => {
  const groupes = new Set(produits.value.filter(p => p.groupe).map(p => p.groupe));
  const vus = {}; const out = [];
  produits.value.forEach((p, i) => {
    if (p.groupe) {
      if (!vus[p.groupe]) { vus[p.groupe] = { cle: 'g' + p.groupe, groupe: p.groupe, indices: [] }; out.push(vus[p.groupe]); }
      vus[p.groupe].indices.push(i);
    } else if (!(p.actif === false && groupes.has(p.nom))) out.push({ cle: p.id, i });
  });
  out.forEach(l => {
    if (!l.groupe) return;
    const actives = l.indices.filter(i => produits.value[i].actif !== false);
    l.actif = actives.length > 0;
    l.i = (actives.length ? actives : l.indices)[0];
    l.choix = (actives.length ? actives : l.indices).map(i => produits.value[i].variante).filter(Boolean)
      .sort((x, y) => (TAILLES.indexOf(x) + 1 || 99) - (TAILLES.indexOf(y) + 1 || 99));
  });
  return out;
});

async function basculerGroupe(l) {
  const ids = l.indices.filter(i => (produits.value[i].actif !== false) === l.actif).map(i => produits.value[i].id);
  const { error } = await db().from('produits_casino').update({ actif: !l.actif }).in('id', ids);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerProduits();
}

async function supprimerGroupe(l) {
  if (!(await demanderConfirmation('Supprimer « ' + l.groupe + ' » (tous ses choix) de la boutique ? (Ses anciennes commandes restent sur la facture.)'))) return;
  const ids = l.indices.map(i => produits.value[i].id);
  const ancienne = produits.value.find(p => !p.groupe && p.nom === l.groupe && p.actif === false);
  if (ancienne) ids.push(ancienne.id);
  const { error } = await db().from('produits_casino').delete().in('id', ids);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerProduits();
}

async function basculerActif(i) {
  const p = produits.value[i];
  const { error } = await db().from('produits_casino').update({ actif: !p.actif }).eq('id', p.id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerProduits();
}

async function supprimer(i) {
  const p = produits.value[i];
  if (!(await demanderConfirmation('Supprimer « ' + p.nom + ' » de la boutique ? (Ses anciennes commandes restent sur la facture.)'))) return;
  const { error } = await db().from('produits_casino').delete().eq('id', p.id);
  if (error) { avertir('Erreur : ' + error.message); return; }
  chargerProduits();
}

// ---------- Demandes de retrait après 8h ----------
const demandes = ref([]);
const demandesChargees = ref(false);

async function chargerDemandes() {
  const aujourdhui = new Date();
  const jour = aujourdhui.getFullYear() + '-' + String(aujourdhui.getMonth() + 1).padStart(2, '0') + '-' + String(aujourdhui.getDate()).padStart(2, '0');
  const { data, error } = await db().from('demandes_casino').select('*')
    .eq('statut', 'en_attente').gte('date_retrait', jour)
    .order('date_retrait', { ascending: true }).order('heure_retrait', { ascending: true });
  if (error) return; // table pas encore créée : on n'affiche rien
  demandes.value = data || [];
  demandesChargees.value = true;
}
function quand(d) {
  const [an, mo, jo] = d.date_retrait.split('-').map(Number);
  return new Date(an, mo - 1, jo).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + d.heure_retrait.slice(0, 5).replace(':', 'h');
}

// Demande pour aujourd'hui : en acceptant, le chef dit dans combien de temps c'est prêt (30 min, 45 min, 1 h).
// L'heure de retrait devient maintenant + ce délai (sauf si Casino avait demandé plus tard).
const delaiOuvert = ref(null);   // id de la demande dont on montre les choix de délai
const estAujourdhui = (d) => d.date_retrait === dateLocale();
function heureDans(minutes, heureDemandee) {
  const t = new Date(Date.now() + minutes * 60000);
  const mn = t.getHours() * 60 + t.getMinutes();
  const m = minutes ? Math.ceil(mn / 5) * 5 : mn;   // arrondi aux 5 minutes (sauf « Maintenant »)
  const hh = String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const dem = minutes ? (heureDemandee || '').slice(0, 5) : '';   // « Maintenant » : tout de suite, quelle que soit l'heure demandée
  return dem > hh ? dem : hh;
}
const libHeure = (h) => h.slice(0, 5).replace(':', 'h');

const traiterDemande = unSeulAppui(async function(i, accepter, minutes) {
  const d = demandes.value[i];
  if (!d) return;
  if (accepter && estAujourdhui(d) && minutes === undefined) { delaiOuvert.value = d.id; return; }
  if (accepter) {
    const heure = minutes !== undefined ? heureDans(minutes, d.heure_retrait) : d.heure_retrait;
    // Demande acceptée : elle devient une commande normale pour la boulangerie
    const lignes = d.lignes.map(l => ({
      client: 'Casino Shop', produit: l.produit, quantite: l.quantite, atelier: 'boulangerie',
      date_retrait: d.date_retrait, heure_retrait: heure, statut: 'a_faire',
      prise_par: 'Casino (site)', notes: 'Commande en ligne — retrait validé'
    }));
    const { error } = await db().from('commandes').insert(lignes);
    if (error) { avertir('Erreur : ' + error.message); return; }
    if (minutes !== undefined) toastOk('Acceptée : ' + (minutes === 0 ? 'prête maintenant' : 'prête vers ' + libHeure(heure)) + '. Casino le voit sur sa page.');
  } else if (!(await demanderConfirmation('Refuser cette demande ?'))) return;
  const { error: e2 } = await db().from('demandes_casino').update({ statut: accepter ? 'acceptee' : 'refusee' }).eq('id', d.id);
  if (e2) { avertir('Erreur : ' + e2.message); return; }
  delaiOuvert.value = null;
  chargerDemandes();
});

onMounted(() => {
  if (estChef) chargerProduits();
  chargerDemandes();
  db().channel('demandes-casino').on('postgres_changes', { event: '*', schema: 'public', table: 'demandes_casino' }, chargerDemandes).subscribe();
});
</script>

<template>
  <div v-if="demandesChargees && (demandes.length || !estChef)" id="card-demandes" class="card">
    <h2>Demandes à valider</h2>
    <div id="liste-demandes">
      <p v-if="!demandes.length" class="empty">Aucune demande à valider.</p>
      <div v-for="(d, i) in demandes" :key="d.id" class="demande">
        <div class="quand">{{ quand(d) }}</div>
        <div style="font-size:14px;"><template v-for="(l, j) in d.lignes" :key="j"><br v-if="j">{{ l.quantite }} × {{ l.produit }}</template></div>
        <div v-if="delaiOuvert === d.id" class="choix-delai">
          <div class="titre-delai">Prête dans combien de temps ?</div>
          <div class="btns">
            <button v-for="m in [0, 30, 45, 60]" :key="m" class="btn-ok" @click="traiterDemande(i, true, m)">{{ m === 0 ? 'Maintenant' : m === 60 ? '1 h' : m + ' min' }}<small>{{ m === 0 ? 'tout de suite' : 'vers ' + libHeure(heureDans(m, d.heure_retrait)) }}</small></button>
          </div>
          <button class="annuler-delai" @click="delaiOuvert = null">Retour</button>
        </div>
        <div v-else class="btns"><button class="btn-ok" @click="traiterDemande(i, true)"><Icone e="✅" /> Accepter</button><button class="btn-non" @click="traiterDemande(i, false)"><Icone e="❌" /> Refuser</button></div>
      </div>
    </div>
  </div>

  <template v-if="estChef">
    <ProduitsNonFournis />

    <div class="card reserve-chef">
      <h2>Adresse à donner à ton client</h2>
      <p style="margin:0 0 6px;font-size:14px;">Il l'ouvre une seule fois et tape son code :</p>
      <input id="lien-client" type="text" readonly :value="lienClient" @click="$event.target.select()">
      <a href="casino.html" target="_blank" rel="noopener" style="display:flex;align-items:center;justify-content:center;min-height:46px;margin-top:10px;border-radius:14px;background:var(--rose-clair, #FBE4F0);color:var(--accent-texte, #A8135E);font-weight:700;text-decoration:none;font-size:15px;"><Icone e="👁️" /> Ouvrir la page de Casino</a>
      <p style="font-size:13px;opacity:.6;margin:8px 0 0;">Le code se change avec la commande « code » dans Supabase (voir le fichier casino.sql).</p>
    </div>

    <div class="card reserve-chef">
      <h2 id="titre-form">{{ enEdition ? 'Modifier « ' + enEdition.nom + ' »' : 'Ajouter un produit' }}</h2>
      <label>Nom du produit</label>
      <input id="nom" v-model="nom" type="text" placeholder="Ex : Chaussons aux pommes">
      <label>Petit descriptif (facultatif)</label>
      <textarea id="description" v-model="description" placeholder="Ex : Pâte feuilletée pur beurre, compote maison"></textarea>
      <label>Limite par créneau horaire (facultatif)</label>
      <input id="quantite-max" v-model="quantiteMax" type="text" inputmode="numeric" placeholder="Ex : 50 — laisse vide pour aucune limite">
      <label for="delai-jours">À commander combien de jours à l'avance ?</label>
      <input id="delai-jours" v-model="delaiJours" type="text" inputmode="numeric" placeholder="Ex : 2 — laisse vide si on peut le commander la veille">
      <label for="dispo-debut">Disponible à partir du (facultatif)</label>
      <input id="dispo-debut" v-model="dispoDebut" type="date">
      <label class="case-tailles"><input v-model="plusieursTailles" type="checkbox"> Plusieurs choix (tailles, tranché ou non…)</label>
      <div v-if="plusieursTailles" id="choix-tailles" class="choix-tailles">
        <label v-for="t in TAILLES" :key="t" class="puce-taille" :class="{ on: tailles.includes(t) }">
          <input v-model="tailles" type="checkbox" :value="t"> {{ t }}
        </label>
        <label v-for="t in tailles.filter(t => !TAILLES.includes(t))" :key="t" class="puce-taille on">
          <input v-model="tailles" type="checkbox" :value="t"> {{ t }}
        </label>
        <input v-model="autreTaille" type="text" class="autre-taille" placeholder="Autre choix (ex : 12 pers)">
        <p class="aide-tailles">Le client verra une seule carte « {{ nom.trim() || 'nom du produit' }} » avec ces choix à cocher.</p>
      </div>
      <label>Section chez le client</label>
      <div class="choix-section" role="radiogroup" aria-label="Section">
        <button v-for="o in [['', 'Tous les jours'], ['fetes', 'Fin d\'année'], ['epiphanie', 'Épiphanie']]" :key="o[0]" type="button" role="radio" :aria-checked="section === o[0]" :class="{ on: section === o[0] }" @click="section = o[0]">{{ o[1] }}</button>
      </div>
      <label>Photo (facultatif)</label>
      <input id="photo" ref="champPhoto" type="file" accept="image/*" style="display:none;" @change="nomPhoto = $event.target.files[0]?.name || ''">
    <button type="button" class="choisir-photo" @click="champPhoto.click()"><Icone e="📷" /> {{ nomPhoto ? 'Photo choisie : ' + nomPhoto : 'Choisir une photo' }}</button>
      <!-- Centrage de la photo : seulement en modification d'un produit qui a déjà une photo -->
      <div v-show="enEdition && enEdition.photo_url" id="bloc-centrage" style="margin-top:10px;">
        <label>Centrer la photo (comme chez le client)</label>
        <div style="aspect-ratio:4/3;max-width:320px;border-radius:12px;overflow:hidden;background:var(--surface-2, #efe7d9);"><img id="apercu-photo" :src="apercu || undefined" alt="" style="width:100%;height:100%;object-fit:cover;" :style="{ objectPosition: photoX + '% ' + photoY + '%' }"></div>
        <label>← Gauche / Droite →</label>
        <input id="photo-x" v-model="photoX" type="range" min="0" max="100" style="width:100%;max-width:320px;">
        <label>↑ Haut / Bas ↓</label>
        <input id="photo-y" v-model="photoY" type="range" min="0" max="100" style="width:100%;max-width:320px;">
      </div>
      <button id="btn-enregistrer" class="primary" :disabled="enCours" @click="enregistrerProduit">{{ enEdition ? 'Enregistrer les modifications' : 'Ajouter' }}</button>
      <button id="btn-annuler" class="primary" style="background:var(--surface-2, #eee);" :style="{ display: enEdition ? 'block' : 'none' }" @click="annulerEdition">Annuler la modification</button>
    </div>

    <div class="card reserve-chef">
      <h2>Produits de sa boutique</h2>
      <div v-if="sectionsPresentes.length" class="onglets-saison">
        <p class="aide-onglets">Onglets affichés chez le client (les produits ne sont pas supprimés) :</p>
        <label v-for="cle in sectionsPresentes" :key="cle" class="ligne-onglet">
          <span><b>{{ SECTIONS[cle] }}</b><small>{{ sectionsMasquees.includes(cle) ? 'Caché chez le client' : 'Visible chez le client' }}</small></span>
          <input type="checkbox" role="switch" class="interrupteur" :checked="!sectionsMasquees.includes(cle)" @change="basculerSection(cle)">
        </label>
      </div>
      <div id="liste">
        <p v-if="etatListe === 'chargement'" class="empty">Chargement…</p>
        <p v-else-if="etatListe === 'erreur'" class="empty">Erreur : {{ erreurListe }}</p>
        <p v-else-if="!produits.length" class="empty">Aucun produit pour l'instant.</p>
        <template v-else>
          <template v-for="l in lignesAdmin" :key="l.cle">
          <div v-if="l.groupe" class="prod" :class="{ cache: !l.actif }">
            <div class="vignette">
              <img v-if="produits[l.i].photo_url" loading="lazy" decoding="async" :src="produits[l.i].photo_url" alt="" :style="{ objectPosition: (produits[l.i].photo_x ?? 50) + '% ' + (produits[l.i].photo_y ?? 50) + '%' }">
              <Icone v-else e="🥖" />
            </div>
            <div class="infos">
              <div class="nom">{{ l.groupe }}<span v-if="produits[l.i].section" class="badge-fetes">{{ SECTIONS[produits[l.i].section] }}</span><template v-if="!l.actif">{{ ' ' }}<small>(masqué)</small></template></div>
              <div class="choix-admin"><span v-for="c in l.choix" :key="c">{{ c }}</span></div>
              <div class="desc">{{ produits[l.i].description || 'Pas de descriptif' }}<template v-if="produits[l.i].quantite_max">{{ ' · ' }}<b>Max {{ produits[l.i].quantite_max }} par créneau</b></template><template v-if="produits[l.i].delai_jours">{{ ' · ' }}<b>{{ produits[l.i].delai_jours }} jours avant</b></template><template v-if="produits[l.i].dispo_debut">{{ ' · ' }}<b>dès le {{ produits[l.i].dispo_debut.split('-').reverse().slice(0, 2).join('/') }}</b></template></div>
              <div class="actions">
                <button @click="modifier(l.i)"><Icone e="✏️" /> Modifier</button>
                <button @click="basculerGroupe(l)"><template v-if="l.actif"><Icone e="🙈" /> Masquer</template><template v-else><Icone e="👁️" /> Afficher</template></button>
                <button class="danger" aria-label="Supprimer" @click="supprimerGroupe(l)"><Icone e="🗑️" /></button>
              </div>
            </div>
          </div>
          <template v-else><div v-for="p in [produits[l.i]]" :key="p.id" class="prod" :class="{ cache: !p.actif }">
            <div class="vignette">
              <img v-if="p.photo_url" loading="lazy" decoding="async" :src="p.photo_url" alt="" :style="{ objectPosition: (p.photo_x ?? 50) + '% ' + (p.photo_y ?? 50) + '%' }">
              <Icone v-else e="🥖" />
            </div>
            <div class="infos">
              <div class="nom">{{ p.nom }}<span v-if="p.section" class="badge-fetes">{{ SECTIONS[p.section] }}</span><template v-if="!p.actif">{{ ' ' }}<small>(masqué)</small></template></div>
              <div class="desc">{{ p.description || 'Pas de descriptif' }}<template v-if="p.quantite_max">{{ ' · ' }}<b>Max {{ p.quantite_max }} par créneau</b></template><template v-if="p.delai_jours">{{ ' · ' }}<b>{{ p.delai_jours }} jours avant</b></template><template v-if="p.groupe">{{ ' · ' }}<b>{{ p.variante }} (carte « {{ p.groupe }} »)</b></template><template v-if="p.dispo_debut">{{ ' · ' }}<b>dès le {{ p.dispo_debut.split('-').reverse().slice(0, 2).join('/') }}</b></template></div>
              <div class="actions">
                <button @click="modifier(l.i)"><Icone e="✏️" /> Modifier</button>
                <button @click="basculerActif(l.i)"><template v-if="p.actif"><Icone e="🙈" /> Masquer</template><template v-else><Icone e="👁️" /> Afficher</template></button>
                <button class="danger" aria-label="Supprimer" @click="supprimer(l.i)"><Icone e="🗑️" /></button>
              </div>
            </div>
          </div></template>
          </template>
        </template>
      </div>
    </div>
  </template>
</template>

<style>
.choisir-photo { width: 100%; min-height: 48px; border: 1px solid var(--bordure, #ddd); background: var(--surface, #fff); color: var(--texte, #241A14); padding: 12px; border-radius: 10px; font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
header { padding: 18px 20px; display: flex; align-items: center; gap: 14px; }
header h1 { margin: 0; font-family: 'Fraunces', serif; font-size: 21px; flex: 1; text-align: center; }
header a.home { display: inline-flex; align-items: center; justify-content: center; width: 52px; height: 52px; border-radius: 50%; background: var(--accent); color: var(--texte, #241A14); text-decoration: none; font-size: 24px; }
main { padding: 20px; max-width: 700px; margin: auto; }
.card { background: var(--surface); border-radius: var(--radius); padding: 20px; margin-bottom: 16px; box-shadow: 0 2px 8px rgba(0,0,0,.06); }
.card h2 { margin-top: 0; font-family: 'Fraunces', serif; font-size: 19px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input[type=text], textarea { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
textarea { min-height: 70px; resize: vertical; }
button.primary { margin-top: 14px; width: 100%; border: none; background: var(--accent); color: var(--texte, #241A14); padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; }
button.primary:disabled { opacity: .5; }
.prod { display: flex; gap: 12px; padding: 14px 0; border-top: 1px solid var(--bordure, #f0ebe3); }
.prod:first-of-type { border-top: none; }
.prod .vignette { width: 84px; height: 84px; border-radius: 12px; background: var(--surface-2, #efe7d9); flex: 0 0 84px; display: flex; align-items: center; justify-content: center; font-size: 30px; overflow: hidden; }
.prod .vignette img { width: 100%; height: 100%; object-fit: cover; }
.prod .infos { flex: 1; min-width: 0; }
.prod .nom { font-weight: 600; }
.prod .desc { font-size: 13px; opacity: .65; margin: 2px 0 8px; }
.prod .actions { display: flex; flex-wrap: wrap; gap: 6px; }
.prod .actions button { border: none; background: var(--surface-2, #f1e9da); padding: 9px 12px; border-radius: 10px; font-size: 13px; font-weight: 600; color: var(--ink); }
.prod .actions button.danger { background: var(--rouge-clair, #fbe9ec); color: var(--danger); }
.prod.cache { opacity: .5; }
.onglets-saison { margin: 0 0 8px; }
.aide-onglets { font-size: 13px; color: var(--texte-2, #6B5B52); margin: 0 0 6px; }
.ligne-onglet { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 56px; padding: 8px 14px; margin-bottom: 8px; border-radius: 14px; background: var(--surface-2, #F6F1EC); cursor: pointer; }
.ligne-onglet span { display: flex; flex-direction: column; }
.ligne-onglet small { font-size: 13px; color: var(--texte-2, #6B5B52); }
.interrupteur { appearance: none; -webkit-appearance: none; flex: none; width: 51px !important; height: 31px !important; min-width: 51px; padding: 0; border: none; border-radius: 999px; background: #D5CCC4; position: relative; cursor: pointer; transition: background .2s; margin: 0; }
.interrupteur::after { content: ''; position: absolute; top: 2px; left: 2px; width: 27px; height: 27px; border-radius: 50%; background: #fff; box-shadow: 0 2px 4px rgba(0,0,0,.2); transition: transform .25s cubic-bezier(.2,.8,.2,1); }
.interrupteur:checked { background: #34A853; }
.interrupteur:checked::after { transform: translateX(20px); }
@media (prefers-reduced-motion: reduce) { .interrupteur, .interrupteur::after { transition: none; } }
.choix-admin { display: flex; flex-wrap: wrap; gap: 6px; margin: 4px 0 2px; }
.choix-admin span { font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px; background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #8C1250); }
.empty { opacity: .5; }
/* Demandes de retrait (après 8h) */
.demande { border-top: 1px solid var(--bordure, #f0ebe3); padding: 14px 0; }
.demande:first-child { border-top: none; }
.demande .quand { font-weight: 700; margin-bottom: 4px; }
.demande .btns { display: flex; gap: 10px; margin-top: 10px; }
.choix-delai .titre-delai { margin-top: 10px; font-weight: 700; font-size: 15px; }
.choix-delai .btns { display: grid; grid-template-columns: 1fr 1fr; }
.choix-delai .btns button { display: flex; flex-direction: column; align-items: center; gap: 2px; min-height: 56px; }
.choix-delai .btns button small { font-size: 12px; font-weight: 500; opacity: .85; }
.choix-delai .annuler-delai { width: 100%; margin-top: 8px; min-height: 44px; border: none; background: none; color: var(--texte-2, #6B5B52); font-size: 15px; }
.demande .btns button { flex: 1; border: none; padding: 13px; border-radius: 12px; font-size: 15px; font-weight: 700; }
.btn-ok { background: #16803C; color: #fff; }
.btn-non { background: var(--rouge-clair, #fbe9ec); color: var(--danger); }
/* Photo et curseurs : style d'origine du navigateur (pas celui des cases texte de base.css) */
input[type=file], input[type=range] { padding: revert; border: revert; border-radius: revert; font-size: revert; font-family: revert; width: revert; }
#verrou { max-width: 380px; margin: 60px auto; text-align: center; padding: 0 24px; }
/* Sections saisonnières (fin d'année, Épiphanie) */
.choix-section { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: var(--surface-2, #EFE7D9); }
.choix-section button { flex: 1; min-height: 44px; border: none; border-radius: 11px; background: none; color: var(--texte-2, #6B5B52); font: 600 14px 'Inter', sans-serif; cursor: pointer; }
.choix-section button.on { background: var(--surface, #fff); color: var(--texte, #241A14); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
.badge-fetes { display: inline-block; margin-left: 8px; padding: 2px 8px; border-radius: 99px; background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #A8135E); font-size: 12px; font-weight: 700; vertical-align: middle; }
/* Plusieurs tailles */
.case-tailles { display: flex; align-items: center; gap: 10px; margin: 16px 0 6px; font-weight: 600; cursor: pointer; }
.case-tailles input { width: 22px; height: 22px; margin: 0; accent-color: var(--accent); }
.choix-tailles { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px; border-radius: 14px; background: var(--surface-2, #f1e9da); }
.puce-taille { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; margin: 0; padding: 0 14px; border-radius: 99px; background: var(--surface, #fff); border: 1.5px solid var(--bordure, #e2d8cd); font-weight: 600; cursor: pointer; }
.puce-taille.on { border-color: var(--accent); background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #A8135E); }
.puce-taille input { width: 18px; height: 18px; margin: 0; accent-color: var(--accent); }
.autre-taille { flex: 1 1 100%; }
.aide-tailles { flex: 1 1 100%; margin: 0; font-size: 13px; color: var(--texte-2, #6B5B52); }
</style>
