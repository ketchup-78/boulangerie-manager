<!-- Recettes d'un atelier : liste, fiches PDF, moules, et calcul des quantités (lu dans le PDF puis vérifié par le chef) -->
<script setup>
import { creerGlisse } from '@/lib/glisse.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref, reactive, computed, nextTick, onMounted, watch } from 'vue';
import { db, sansAccent } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import { toastOk } from '@/lib/notif.js';
import { nombreSaisi, nettoyerNomFichier } from './recettes/calcul.js';
import ChoixMoules from './recettes/ChoixMoules.vue';
import Calculateur from './recettes/Calculateur.vue';
import Editeur from './recettes/Editeur.vue';
import Roulette from './recettes/Roulette.vue';

const props = defineProps({ profil: Object, atelier: String });
const atelier = props.atelier;
const estChef = props.profil.role === 'chef';
// Onglet « Privé » : recettes perso de Hugo et de Lola (la vendeuse, pas Lola l'apprentie)
const estPrive = ['hugo', 'lola'].includes((props.profil.nom || '').trim().toLowerCase());
const peutAjouter = estChef || estPrive;
const onglet = ref(estPrive && new URLSearchParams(location.search).get('onglet') === 'prive' ? 'prive' : 'atelier');   // 'atelier' ou 'prive'
const recettesPrivees = ref([]);
const toutes = computed(() => toutesRecettes.value.concat(recettesPrivees.value));
// Menu « … » : ajouter une recette, roulette
const menuOuvert = ref(false);
const voirAjout = ref(false);
const voirRoulette = ref(false);
const ajoutPrive = ref(false);
const voirMoules = ref(false); const voirCalcul = ref(false);
function ouvrirCarte(quoi, id) { const v = quoi === 'moules' ? voirMoules : voirCalcul; v.value = !v.value; menuOuvert.value = false; if (v.value) nextTick(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }
function ouvrirAjout() {
  voirAjout.value = true; menuOuvert.value = false;
  nextTick(() => document.getElementById('card-ajout-recette')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
}   // case « Recette privée » du formulaire d'ajout
watch(onglet, o => { ajoutPrive.value = o === 'prive'; });

// ---------- Liste des recettes ----------
const toutesRecettes = ref([]);
const listePrete = ref(false);   // « Chargement... » tant que la liste n'a pas été affichée une fois
const erreurListe = ref('');
const recherche = ref('');

async function chargerRecettes() {
  const { data, error } = await db()
    .from('recettes')
    .select('*')
    .eq('atelier', atelier)
    .eq('prive', false)
    .order('nom', { ascending: true });
  if (error) { erreurListe.value = error.message; return; }
  toutesRecettes.value = data || [];
  if (estPrive) {
    const { data: privees } = await db().from('recettes').select('*').eq('prive', true).order('nom', { ascending: true });
    recettesPrivees.value = privees || [];
  }
  afficherRecettes();
  ouvrirDepuisLien();
}
function afficherRecettes() { listePrete.value = true; erreurListe.value = ''; }

const filtre = computed(() => sansAccent(recherche.value.trim()));
const base = computed(() => onglet.value === 'prive' ? recettesPrivees.value : toutesRecettes.value);
const liste = computed(() => base.value.filter(r => !filtre.value || sansAccent(r.nom).includes(filtre.value)).sort((a, b) => sansAccent(a.nom).localeCompare(sansAccent(b.nom))));
// Une lettre au-dessus de chaque groupe (A, B, C…)
// Glisser pour supprimer : toute mise à jour de la liste referme la ligne ouverte
const { vGlisse, fermerOuverte } = creerGlisse(estChef && estPrive ? 220 : 110);
watch(liste, fermerOuverte);

const listeAvecLettres = computed(() => {
  let lettre = '';
  return liste.value.map(r => {
    const l = sansAccent(r.nom).charAt(0).toUpperCase() || '#';
    const titre = l !== lettre ? l : '';
    lettre = l;
    return { r, titre };
  });
});
const compte = computed(() => {
  const n = base.value.length;
  if (!listePrete.value || !n) return '';
  return filtre.value ? liste.value.length + ' sur ' + n + ' recettes' : n + ' recette' + (n > 1 ? 's' : '');
});

// Carte du chef : combien de recettes ont déjà leur calcul
const avecPdf = computed(() => toutes.value.filter(r => r.pdf_url));
const prets = computed(() => avecPdf.value.filter(r => r.calcul).length);
const reste = computed(() => avecPdf.value.length - prets.value);

// Lien depuis une tâche : recettes.html?ouvrir=<id>&q=10&u=kg|bacs|pains
let lienDejaOuvert = false;
function ouvrirDepuisLien() {
  if (lienDejaOuvert) return;
  const p = new URLSearchParams(location.search);
  const id = p.get('ouvrir');
  if (!id) return;
  lienDejaOuvert = true;
  const r = toutes.value.find(x => x.id === id);
  if (!r) return;
  if (r.prive) onglet.value = 'prive';
  if (!r.calcul) { if (r.pdf_url) voirPdf(r.pdf_url); return; }
  const q = nombreSaisi(p.get('q') || '');
  ouvrirCalculateur(r, q === null ? null : { q, u: p.get('u') });
}

// Le PDF s'ouvre dans la visionneuse du navigateur : toutes les pages, zoom, partage
function voirPdf(url) {
  const w = window.open(url, '_blank');
  if (!w) window.location.href = url;
}
function ouvrirLigne(id) {
  const r = toutes.value.find(x => x.id === id);
  if (!r) return;
  if (r.calcul) ouvrirCalculateur(r); else if (r.pdf_url) voirPdf(r.pdf_url);
}

// ---------- Message en bas (erreurs) ----------
const toast = reactive({ texte: '', visible: false, couleur: '#B00020' });
function toastRecette(t) {
  toast.texte = t; toast.visible = true;
  clearTimeout(toastRecette.t);
  toastRecette.t = setTimeout(() => { toast.visible = false; }, 8000);
}

// ---------- Suppression (recette ou moule) : panneau du bas ----------
const sup = reactive({ affiche: false, on: false, titre: '', texte: 'La recette et son PDF seront supprimés pour de bon.', coche: false });
let aSupprimer = null;
function ouvrirFeuilleSup() {
  sup.coche = false;
  sup.affiche = true;
  requestAnimationFrame(() => { sup.on = true; });
}
// Glisser → « Privé » : range la recette dans l'onglet Privé (ou la remet dans l'atelier)
async function basculerPrive(r) {
  fermerOuverte();
  const prive = !r.prive;
  const { error } = await db().from('recettes').update({ prive }).eq('id', r.id);
  if (error) { toastRecette('Erreur : ' + error.message); return; }
  await chargerRecettes();
  toastOk(prive ? '« ' + r.nom + ' » est rangée dans Privé.' : '« ' + r.nom + ' » est remise dans les recettes de l’atelier.');
}
function supprimerRecette(id, nom, pdfUrl) {
  if (props.profil.role !== 'chef') return;
  aSupprimer = { id, nom, pdfUrl };
  sup.texte = 'La recette et son PDF seront supprimés pour de bon.';
  sup.titre = 'Supprimer « ' + nom + ' » ?';
  ouvrirFeuilleSup();
}
function fermerSup() {
  sup.on = false;
  setTimeout(() => { sup.affiche = false; }, 200);
  aSupprimer = null;
}
async function confirmerSup() {
  if (!aSupprimer || !sup.coche) return;
  if (aSupprimer.moule) { const id = aSupprimer.moule; fermerSup(); return confirmerSupMoule(id); }
  const { id, pdfUrl } = aSupprimer;
  fermerSup();
  const { error } = await db().from('recettes').delete().eq('id', id);
  if (error) { toastRecette('Erreur : ' + error.message); return; }
  // On supprime aussi le fichier PDF stocké
  if (pdfUrl) {
    const marque = '/Recettes/';
    const i = pdfUrl.indexOf(marque);
    if (i !== -1) {
      const nomFichier = decodeURIComponent(pdfUrl.slice(i + marque.length).split('?')[0]);
      await db().storage.from('Recettes').remove([nomFichier]);
    }
  }
  chargerRecettes();
}

// ---------- Panneau plein écran (calculateur, lecture du PDF, vérification) ----------
const elPanneau = ref(null);
// vue : { type: 'calc', r, lien } | { type: 'lecture', r, etat: 'lecture' | 'surcharge' | 'erreur', erreur } | { type: 'editeur' }
const panneau = reactive({ affiche: false, on: false, barre: false, vue: null, n: 0 });
let jetonLecture = 0; // change à chaque fermeture : une lecture en cours ne rouvre plus le panneau
function fermerPanneau() {
  jetonLecture++;
  panneau.on = false;
  panneau.barre = false;
  document.body.style.overflow = '';
  setTimeout(() => { if (!panneau.on) panneau.affiche = false; }, 250);
}
function ouvrirPanneau(vue) {
  panneau.vue = vue;
  panneau.n++;
  panneau.barre = !(vue.type === 'lecture' && vue.etat !== 'erreur');
  const dejaOuvert = panneau.on;
  panneau.affiche = true;
  document.body.style.overflow = 'hidden';
  nextTick(() => { elPanneau.value.scrollTop = 0; });
  if (!dejaOuvert) requestAnimationFrame(() => requestAnimationFrame(() => { panneau.on = true; }));
}

// Photo agrandie
const loupe = reactive({ visible: false, url: '' });
function agrandir(url) { loupe.url = url; loupe.visible = true; }
function fermerLoupe() { loupe.visible = false; }

let recetteCalc = null;
function ouvrirCalculateur(r, lien = null) {
  recetteCalc = r;
  ouvrirPanneau({ type: 'calc', r, lien });
}

// --- Lecture du PDF + vérification (chef) ---
const fileLecture = ref([]);
const posFile = ref(0);
let editeur = null;
const enteteFile = computed(() => 'Recette ' + (posFile.value + 1) + ' sur ' + fileLecture.value.length);
function demarrerFile() {
  fileLecture.value = toutes.value.filter(r => r.pdf_url && !r.calcul).map(r => r.id);
  posFile.value = 0;
  suivante();
}
function suivante() {
  if (posFile.value >= fileLecture.value.length) { fermerPanneau(); toastRecette('Terminé.'); toast.couleur = '#2E7D32'; return; }
  lireEtVerifier(toutes.value.find(r => r.id === fileLecture.value[posFile.value]));
}
function passer() { posFile.value++; suivante(); }
function blobVers64(b) { return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(String(f.result).split(',')[1]); f.onerror = () => rej(new Error('Fichier illisible')); f.readAsDataURL(b); }); }
// Envoie le PDF à la fonction « lire-document » et met les ingrédients en g / pièce
async function lireRecettePDF(r) {
  const rep = await fetch(r.pdf_url);
  if (!rep.ok) throw new Error('PDF introuvable');
  const blob = await rep.blob();
  if (blob.size > 8e6) throw new Error('PDF trop lourd (8 Mo maximum)');
  const appel = db().functions.invoke('lire-document', { body: { fichiers: [{ data: await blobVers64(blob), mime: 'application/pdf' }], mode: 'recette' } });
  const delai = new Promise((_, rej) => setTimeout(() => rej(new Error('La lecture a pris trop de temps')), 150000));
  const { data, error } = await Promise.race([appel, delai]);
  if (error) {
    let detail = error.message || 'erreur';
    try { const j = await error.context.json(); if (j && j.erreur) detail = j.erreur; } catch (e) {}
    throw new Error(detail);
  }
  if (!data || data.erreur) throw new Error((data && data.erreur) || 'réponse vide');
  const lignes = (data.ingredients || []).map(i => {
    const u = i.unite, q = Number(i.quantite) || 0;
    if (u === 'kg' || u === 'L') return { nom: i.nom, quantite: q * 1000, unite: 'g' };
    if (u === 'g' || u === 'mL') return { nom: i.nom, quantite: q, unite: 'g' };
    if (u === 'pièce') return { nom: i.nom, quantite: q, unite: 'pièce' };
    return { nom: i.nom, quantite: q, unite: 'g', doute: true };
  });
  return { lignes, nombre_unites: data.nombre_unites || null, poids_unite_g: data.poids_unite_g || null, methode: Array.isArray(data.methode) ? data.methode : [] };
}
async function lireEtVerifier(r) {
  const jeton = ++jetonLecture;
  ouvrirPanneau({ type: 'lecture', r, etat: 'lecture' });
  try {
    let calcul;
    try { calcul = await lireRecettePDF(r); }
    catch (e) {
      if (!/surcharg/i.test(e.message)) throw e;
      // Google surchargé : on patiente un peu et on réessaie une fois tout seul
      ouvrirPanneau({ type: 'lecture', r, etat: 'surcharge' });
      await new Promise(ok => setTimeout(ok, 10000));
      if (jeton !== jetonLecture) return;
      ouvrirPanneau({ type: 'lecture', r, etat: 'lecture' });
      calcul = await lireRecettePDF(r);
    }
    if (jeton !== jetonLecture) return;
    if (!calcul.lignes.length) throw new Error('aucun ingrédient trouvé');
    editeur = null;
    ouvrirEditeur(r, calcul, true);
  } catch (e) {
    if (jeton !== jetonLecture) return;
    ouvrirPanneau({ type: 'lecture', r, etat: 'erreur', erreur: e.message });
  }
}
function reessayer(r) { lireEtVerifier(toutes.value.find(x => x.id === r.id)); }
function corrigerCalcul() { editeur = null; ouvrirEditeur(recetteCalc, JSON.parse(JSON.stringify(recetteCalc.calcul)), false); }
function ouvrirEditeur(r, calcul, enFile) {
  editeur = reactive({ r, calcul, enFile, moule_id: r.moule_id || null });
  ouvrirPanneau({ type: 'editeur', ed: editeur });
}
function apresEnregistrement() {
  afficherRecettes();
  if (editeur.enFile) passer(); else ouvrirCalculateur(editeur.r);
}

// ---------- Moules ----------
const moules = ref([]);
const moulesCharges = ref(false);
const mouleAjout = ref(null);
function mouleDe(r) { return r && r.moule_id ? moules.value.find(m => m.id === r.moule_id) || null : null; }
async function chargerMoules() {
  const { data } = await db().from('moules').select('*').order('nom', { ascending: true });
  moules.value = data || [];
  moulesCharges.value = true;
  afficherRecettes();
}
async function photoVersStockage(f, prefixe) {
  const url = URL.createObjectURL(f);
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('Photo illisible')); i.src = url; });
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.85));
  const nom = prefixe + '-' + Date.now() + '.jpg';
  const { error } = await db().storage.from('Recettes').upload(nom, blob, { contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  return db().storage.from('Recettes').getPublicUrl(nom).data.publicUrl;
}
const nomMoule = ref('');
const champPhotoMoule = ref(null);
const photoPrete = ref(false);
const msgMoule = reactive({ texte: '', couleur: '', sablier: false });
function messageMoule(texte, couleur, sablier = false) { Object.assign(msgMoule, { texte, couleur, sablier }); }
const ajouterMoule = unSeulAppui(async function() {
  const nom = nomMoule.value.trim();
  const f = champPhotoMoule.value.files[0];
  if (!nom) { messageMoule('Donne un nom au moule.', '#B00020'); return; }
  messageMoule('Enregistrement…', '', true);
  try {
    const photo_url = f ? await photoVersStockage(f, 'moule') : null;
    const { error } = await db().from('moules').insert([{ nom, photo_url }]);
    if (error) throw new Error(error.message);
    nomMoule.value = '';
    champPhotoMoule.value.value = '';
    photoPrete.value = false;
    messageMoule('Moule ajouté.', '#2E7D32');
    chargerMoules();
  } catch (e) { messageMoule(e.message, '#B00020'); }
});
function supprimerMoule(id) {
  const m = moules.value.find(x => x.id === id);
  if (!m) return;
  aSupprimer = { moule: id };
  sup.titre = 'Retirer « ' + m.nom + ' » ?';
  sup.texte = 'Les recettes qui l\'utilisent n\'auront plus de moule.';
  ouvrirFeuilleSup();
}
async function confirmerSupMoule(id) {
  const { error } = await db().from('moules').delete().eq('id', id);
  if (error) { toastRecette('Erreur : ' + error.message); return; }
  toutesRecettes.value.forEach(r => { if (r.moule_id === id) r.moule_id = null; });
  chargerMoules();
}

// ---------- Ajout d'une recette (chef) ----------
const nomRecette = ref('');
const champPdfRecette = ref(null);
const ajoutEnCours = ref(false);
const msgRecette = reactive({ texte: '', couleur: '' });
function messageRecette(t, bon) { msgRecette.texte = t; msgRecette.couleur = bon ? '#2E7D32' : '#B00020'; }
const ajouterRecette = unSeulAppui(async function() {
  if (!peutAjouter) {
    messageRecette('Seul le chef peut ajouter une recette.', false);
    return;
  }
  const prive = !estChef || ajoutPrive.value;   // Lola n'ajoute que des recettes privées
  const nom = nomRecette.value.trim();
  const fichier = champPdfRecette.value.files[0];
  if (!nom) { messageRecette('Merci de donner un nom à la recette.', false); return; }

  ajoutEnCours.value = true;
  let pdf_url = null;
  if (fichier) {
    const nomFichier = Date.now() + '-' + nettoyerNomFichier(fichier.name);
    const { error: erreurUpload } = await db().storage.from('Recettes').upload(nomFichier, fichier);
    if (erreurUpload) {
      messageRecette("Erreur lors de l'envoi du PDF : " + erreurUpload.message, false);
      ajoutEnCours.value = false;
      return;
    }
    const { data: urlData } = db().storage.from('Recettes').getPublicUrl(nomFichier);
    pdf_url = urlData.publicUrl;
  }

  const { error } = await db().from('recettes').insert([
    { nom, atelier, pdf_url, moule_id: mouleAjout.value || null, prive }
  ]);
  ajoutEnCours.value = false;
  if (error) { messageRecette('Erreur : ' + error.message, false); return; }

  messageRecette(prive ? 'Recette ajoutée dans Privé.' : 'Recette ajoutée.', true);
  if (prive) onglet.value = 'prive';
  nomRecette.value = '';
  champPdfRecette.value.value = '';
  mouleAjout.value = null;
  chargerRecettes();
});

onMounted(() => {
  chargerMoules();
  chargerRecettes();
  db()
    .channel('recettes-' + atelier)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'recettes' }, chargerRecettes)
    .subscribe();
});
</script>

<template>
  <!-- Onglets : recettes de l'atelier / Privé (Hugo et Lola) -->
  <div v-if="estPrive" class="onglets-recettes" role="tablist">
    <button role="tab" :aria-selected="onglet === 'atelier'" :class="{ on: onglet === 'atelier' }" @click="onglet = 'atelier'">{{ atelier === 'patisserie' ? 'Pâtisserie' : 'Boulangerie' }}</button>
    <button role="tab" :aria-selected="onglet === 'prive'" :class="{ on: onglet === 'prive' }" @click="onglet = 'prive'"><svg class="ico" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg> Privé</button>
  </div>

  <details v-if="peutAjouter && voirAjout" class="repli" id="card-ajout-recette" open>
    <summary><span class="t-ico"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Ajouter une recette</span></summary>
    <div class="corps">
      <label>Nom de la recette</label>
      <input id="nom" v-model="nomRecette" placeholder="ex: Pain de campagne">
      <label>Moule (facultatif)</label>
      <div id="choix-moule-ajout"><ChoixMoules v-if="moulesCharges" :moules="moules" :choisi="mouleAjout" @choisir="mouleAjout = $event" /></div>
      <label>Fiche recette (PDF)</label>
      <input id="pdf-recette" ref="champPdfRecette" type="file" accept="application/pdf">
      <label v-if="estChef && estPrive" class="case-prive"><input v-model="ajoutPrive" type="checkbox"> Recette privée (seulement Hugo et Lola)</label>
      <p v-else-if="!estChef" class="aide-glisse" style="margin:10px 0 0;">Elle sera rangée dans Privé.</p>
      <button class="primary" id="btn-ajouter-recette" :disabled="ajoutEnCours" @click="ajouterRecette">{{ ajoutEnCours ? 'Enregistrement...' : 'Ajouter la recette' }}</button>
      <div id="msg-recette" :style="{ color: msgRecette.couleur }">{{ msgRecette.texte }}</div>
    </div>
  </details>

  <details v-if="estChef && voirMoules" class="repli" id="card-moules" style="display:block;" open>
    <summary><span class="t-ico"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="2"/><path d="M7 9V7h10v2"/></svg>Nos moules <small id="nb-moules" style="font-weight:500;color:var(--texte-2, #6B5B52);font-size:13px;">{{ moules.length ? '\u00a0· ' + moules.length : '' }}</small></span></summary>
    <div class="corps">
      <div class="grille-moules" id="grille-moules">
        <template v-if="moulesCharges">
          <div v-for="m in moules" :key="m.id" class="moule">
            <img v-if="m.photo_url" :src="m.photo_url" alt="">
            <div v-else style="height:96px;display:flex;align-items:center;justify-content:center;color:var(--texte-2, #8a7d74);"><svg class="ico" width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="2"/><path d="M7 9V7h10v2"/></svg></div>{{ m.nom }}
            <button class="sup" @click="supprimerMoule(m.id)" aria-label="Supprimer ce moule"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>
          </div>
          <p v-if="!moules.length" class="empty">Aucun moule pour l'instant.</p>
        </template>
      </div>
      <label>Nom du moule</label>
      <input id="nom-moule" v-model="nomMoule" placeholder="ex : Moule rond Ø 18 cm">
      <div style="display:flex; gap:10px; align-items:center; margin-top:10px;">
        <button class="btn-s" style="margin:0;" @click="champPhotoMoule.click()"><span class="t-ico"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>Choisir la photo</span></button>
        <span id="photo-moule-nom" style="font-size:14px; color:var(--texte-2, #6B5B52);">{{ photoPrete ? 'Photo prête' : '' }}</span>
        <input type="file" id="photo-moule" ref="champPhotoMoule" accept="image/*" style="display:none;" @change="photoPrete = !!$event.target.files[0]">
      </div>
      <button class="primary" @click="ajouterMoule">Ajouter ce moule</button>
      <div id="msg-moule" style="text-align:center;font-weight:600;margin-top:10px;min-height:20px;" :style="{ color: msgMoule.couleur }"><template v-if="msgMoule.sablier"><Icone e="⏳" /> </template>{{ msgMoule.texte }}</div>
    </div>
  </details>

  <details v-show="estChef && listePrete && voirCalcul" class="repli" id="card-calcul-chef" style="display:block;" open>
    <summary><span class="t-ico"><svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/></svg>Calcul des quantités <small id="etat-calcul" style="font-weight:500;color:var(--texte-2, #6B5B52);font-size:13px;">{{ '\u00a0· ' + prets + ' prête' + (prets > 1 ? 's' : '') + ' sur ' + avecPdf.length }}</small></span></summary>
    <div class="corps">
      <p style="margin:0 0 4px; font-size:15px; color:var(--texte-2, #6B5B52);">Je lis les ingrédients et la méthode de chaque PDF, tu vérifies les quantités, puis tes boulangers tapent « combien de kilos » et tout se recalcule.</p>
      <button v-show="reste" class="primary" id="btn-lire-tout" style="display:block;" @click="demarrerFile">{{ 'Lire les ' + reste + ' recette' + (reste > 1 ? 's' : '') + ' restante' + (reste > 1 ? 's' : '') }}</button>
    </div>
  </details>

  <!-- Roulette : seulement pour le chef, en boulangerie -->
 <Roulette v-if="voirRoulette && estChef && atelier === 'boulangerie' && listePrete && onglet === 'atelier'" :recettes="toutesRecettes.slice().sort((a, b) => sansAccent(a.nom).localeCompare(sansAccent(b.nom)))" @voir="ouvrirLigne" />

  <div class="recherche barre-recherche">
    <input id="recherche" v-model="recherche" type="search" placeholder="Chercher une recette" aria-label="Chercher une recette">
    <button v-if="peutAjouter" class="btn-plus-menu" aria-label="Plus d'options" :aria-expanded="menuOuvert" @click="menuOuvert = true">
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>
    </button>
  </div>
  <div class="compte" id="compte">{{ compte }}</div>
  <p v-if="estChef && liste.length" class="aide-glisse">Glisse une recette vers la gauche pour {{ estPrive ? 'la ranger dans Privé ou la supprimer' : 'la supprimer' }}.</p>
  <div id="liste-recettes">
    <p v-if="erreurListe" class="empty">Erreur de chargement : {{ erreurListe }}</p>
    <p v-else-if="!listePrete" class="empty">Chargement...</p>
    <p v-else-if="!toutesRecettes.length" class="empty">Aucune recette pour l'instant.</p>
    <p v-else-if="!liste.length" class="empty">Aucune recette ne correspond.</p>
    <template v-else v-for="{ r, titre } in listeAvecLettres" :key="r.id">
      <div v-if="titre" class="lettre">{{ titre }}</div>
      <!-- Chef : la ligne glisse vers la gauche au-dessus du bouton rouge « Supprimer » -->
      <div class="ligne-recette" :class="{ glisse: estChef }">
        <button v-if="estChef && estPrive" class="prive-ligne" tabindex="-1" @click="basculerPrive(r)">{{ r.prive ? 'Remettre' : 'Privé' }}</button>
        <button v-if="estChef" class="sup-ligne" tabindex="-1" @click="supprimerRecette(r.id, r.nom, r.pdf_url || '')">Supprimer</button>
        <div v-if="r.pdf_url || r.calcul" v-glisse="estChef" class="recette" role="button" tabindex="0" @click="ouvrirLigne(r.id)" @keydown="$event.key === 'Enter' && ouvrirLigne(r.id)">
          <div class="nom">{{ r.nom }}<span v-if="mouleDe(r)" class="moule-txt">Moule : {{ mouleDe(r).nom }}</span></div>
          <span v-if="r.calcul" class="pdf calc">Calculer</span><span v-else class="pdf">Ouvrir</span>
        </div>
        <div v-else v-glisse="estChef" class="recette">
          <div class="nom">{{ r.nom }}<span v-if="mouleDe(r)" class="moule-txt">Moule : {{ mouleDe(r).nom }}</span></div>
          <span class="pdf aucun">Pas de PDF</span>
        </div>
      </div>
    </template>
  </div>

  <Teleport to="body">
    <div id="panneau" ref="elPanneau" :class="{ on: panneau.on }" :style="{ display: panneau.affiche ? 'block' : 'none' }">
      <div class="in" id="panneau-in">
        <template v-if="panneau.vue">
          <Calculateur v-if="panneau.vue.type === 'calc'" :key="panneau.n" :r="panneau.vue.r" :moule="mouleDe(panneau.vue.r)" :est-chef="estChef" :barre="panneau.barre" :lien="panneau.vue.lien" :toutes="toutesRecettes"
            @fermer="fermerPanneau" @corriger="corrigerCalcul" @agrandir="agrandir" @voir-pdf="voirPdf" />
          <Editeur v-else-if="panneau.vue.type === 'editeur'" :key="panneau.n" :ed="panneau.vue.ed" :entete="panneau.vue.ed.enFile ? enteteFile : 'Corriger'" :moules="moules" :barre="panneau.barre"
            @fermer="fermerPanneau" @passer="passer" @annuler="ouvrirCalculateur(panneau.vue.ed.r)" @enregistre="apresEnregistrement" @pdf-joint="afficherRecettes" @voir-pdf="voirPdf" />
          <template v-else>
            <div class="haut"><span style="font-size:14px;color:var(--texte-2, #6B5B52);">{{ enteteFile }}</span><button class="x" @click="fermerPanneau" aria-label="Fermer">✕</button></div>
            <h2>{{ panneau.vue.r.nom }}</h2>
            <p v-if="panneau.vue.etat === 'lecture'" class="sous"><Icone e="⏳" /> Lecture du PDF en cours… (jusqu'à 2 minutes)</p>
            <p v-else-if="panneau.vue.etat === 'surcharge'" class="sous"><Icone e="⏳" /> Le service est chargé, nouvel essai dans 10 secondes…</p>
            <p v-else class="sous" style="color:var(--rouge-texte, #B00020);">Lecture impossible : {{ panneau.vue.erreur }}</p>
          </template>
        </template>
      </div>
    </div>
    <div v-if="panneau.barre && panneau.vue && panneau.vue.type === 'lecture'" class="barre-panneau" id="barre-panneau" style="display:flex;">
      <button @click="passer">Passer</button><button class="go" @click="reessayer(panneau.vue.r)">Réessayer</button>
    </div>
    <div id="loupe" :style="{ display: loupe.visible ? 'flex' : 'none' }" @click="fermerLoupe" role="dialog" aria-label="Photo agrandie"><img id="loupe-img" :src="loupe.url || null" alt=""><button @click="fermerLoupe" aria-label="Fermer">✕</button></div>
    <div id="toast-r" role="alert" :style="{ display: toast.visible ? 'block' : 'none', color: toast.couleur }">{{ toast.texte }}</div>
    <div v-if="menuOuvert" class="voile-menu-rec" role="dialog" aria-modal="true" aria-label="Options des recettes" @click.self="menuOuvert = false">
      <div class="menu-rec">
        <button @click="ouvrirAjout">
          <svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg> Ajouter une recette{{ onglet === 'prive' ? ' privée' : '' }}
        </button>
        <button v-if="estChef && atelier === 'boulangerie' && onglet === 'atelier'" @click="voirRoulette = !voirRoulette; menuOuvert = false">
          <svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3v9l6 6"/></svg> {{ voirRoulette ? 'Cacher la roulette' : 'Roulette des recettes' }}
        </button>
        <button v-if="estChef" @click="ouvrirCarte('moules', 'card-moules')">
          <svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="9" width="16" height="10" rx="2"/><path d="M7 9V7h10v2"/></svg> {{ voirMoules ? 'Cacher nos moules' : 'Nos moules' }}
        </button>
        <button v-if="estChef && listePrete" @click="ouvrirCarte('calcul', 'card-calcul-chef')">
          <svg class="ico" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/></svg> {{ voirCalcul ? 'Cacher le calcul des quantités' : 'Calcul des quantités' }}
        </button>
        <button class="annuler-menu" @click="menuOuvert = false">Annuler</button>
      </div>
    </div>
    <div id="feuille-sup" :class="{ on: sup.on }" :style="{ display: sup.affiche ? 'flex' : 'none' }" @click.self="fermerSup">
      <div class="f">
        <h2 id="sup-titre" style="margin:0 0 4px; font-family:'Fraunces',serif; font-size:20px;">{{ sup.titre }}</h2>
        <p id="sup-texte" style="margin:0; color:var(--texte-2, #6B5B52); font-size:15px;">{{ sup.texte }}</p>
        <label class="case-sup"><input v-model="sup.coche" type="checkbox"> Oui, je veux supprimer</label>
        <button class="rouge" :disabled="!sup.coche" @click="confirmerSup">Supprimer</button>
        <button @click="fermerSup">Annuler</button>
      </div>
    </div>
  </Teleport>
</template>

<style>
/* En-tête (comme l'ancienne page) */
header a { color: #fff; opacity: .7; text-decoration: none; font-size: 13px; }
label { display: block; font-size: 13px; opacity: .7; margin: 10px 0 4px; }
input, textarea { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 15px; font-family: inherit; }
textarea { min-height: 80px; resize: vertical; }
button.primary:active { transform: scale(0.98); }
svg.ico { fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; vertical-align: -3px; flex: none; }
.t-ico { display: inline-flex; align-items: center; gap: 10px; }

/* Recherche et liste */
.recherche { position: relative; margin: 4px 0 14px; }
.recherche input { height: 52px; border-radius: 16px; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); padding: 0 16px 0 46px; font-size: 17px; }
.recherche::before { content: ''; position: absolute; left: 17px; top: 50%; width: 18px; height: 18px; transform: translateY(-50%); background: no-repeat center/contain url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236B5B52' stroke-width='2' stroke-linecap='round'%3E%3Ccircle cx='11' cy='11' r='7'/%3E%3Cpath d='M20 20l-4-4'/%3E%3C/svg%3E"); }
.compte { font-size: 14px; color: var(--texte-2, #6B5B52); margin: 0 4px 10px; }
.lettre { font-family: 'Fraunces', serif; font-size: 15px; font-weight: 700; color: var(--accent-dark); margin: 16px 4px 6px; }
.recette { display: flex; align-items: center; gap: 12px; background: var(--surface, #fff); border-radius: 16px; padding: 0 8px 0 18px; min-height: 64px; margin-bottom: 8px; box-shadow: 0 1px 2px rgba(42,29,24,.06); cursor: pointer; }
.recette:active { transform: scale(.99); }
.recette .nom { flex: 1; font-size: 17px; font-weight: 600; padding: 12px 0; }
.recette .pdf { font-size: 13px; font-weight: 600; color: var(--accent-dark); background: var(--rose-clair, #FBE4F0); border-radius: 99px; padding: 7px 12px; white-space: nowrap; }
.recette .pdf.aucun { color: var(--texte, #241A14); background: var(--surface-2, #F0E9E0); font-weight: 500; }
.recette .pdf.calc { color: #fff; background: var(--accent); }
/* Glisser une recette vers la gauche pour la supprimer (chef) */
.ligne-recette { position: relative; margin-bottom: 8px; border-radius: 16px; }
.ligne-recette > .recette { position: relative; margin-bottom: 0; }
.ligne-recette.glisse { overflow: hidden; }
/* le rouge n'apparaît que pendant le glissé (sinon il dépasse en fin liseré sur les coins arrondis) */
.ligne-recette .sup-ligne { visibility: visible; }
.ligne-recette:not(:has(> .recette.tire, > .recette[data-ouvert="1"])) .sup-ligne { visibility: hidden; transition: visibility 0s .25s; }
.ligne-recette.glisse > .recette { touch-action: pan-y; user-select: none; -webkit-user-select: none; transition: transform .25s cubic-bezier(.2,.8,.2,1); }
.ligne-recette.glisse > .recette.tire { transition: none; }
.sup-ligne { position: absolute; right: 0; top: 0; bottom: 0; width: 110px; border: none; background: #C62828; color: #fff; font: 700 15px 'Inter', sans-serif; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .ligne-recette.glisse > .recette { transition: none; } }
.aide-glisse { font-size: 13px; color: var(--texte-2, #6B5B52); margin: -4px 4px 10px; }
.recette .moule-txt { display: block; font-size: 13px; font-weight: 500; color: var(--texte-2, #6B5B52); margin-top: 2px; }

/* Blocs repliables */
.repli { background: var(--surface, #fff); border-radius: 18px; margin-bottom: 14px; box-shadow: 0 1px 2px rgba(42,29,24,.06); }
.repli > summary { list-style: none; min-height: 60px; padding: 0 22px; display: flex; align-items: center; justify-content: space-between; font-size: 17px; font-weight: 600; cursor: pointer; }
.repli > summary::-webkit-details-marker { display: none; }
.repli > summary::after { content: '⌄'; font-size: 22px; color: var(--texte-2, #6B5B52); transition: transform .2s; }
.repli[open] > summary::after { transform: rotate(180deg); }
.repli > .corps { padding: 0 22px 20px; }
#msg-recette { text-align: center; font-weight: 600; margin-top: 10px; min-height: 22px; }

/* Message en bas, panneau de suppression, photo agrandie */
#toast-r { position: fixed; left: 20px; right: 20px; bottom: 24px; z-index: 50; max-width: 660px; margin: 0 auto; text-align: center; font-weight: 600; border-radius: 14px; padding: 12px; display: none; background: var(--surface, #fff); box-shadow: 0 6px 20px rgba(0,0,0,.15); color: var(--rouge-texte, #B00020); }
.onglets-recettes { display: flex; gap: 8px; margin: 0 0 12px; }
.onglets-recettes button { flex: 1; min-height: 44px; border-radius: 999px; border: 1px solid var(--bordure, #e0d6cc); background: var(--surface, #fff); color: var(--texte, #241A14); font: 700 15px 'Inter', sans-serif; display: flex; align-items: center; justify-content: center; gap: 6px; }
.onglets-recettes button.on { background: var(--sombre, #2A1D17); color: #fff; border-color: transparent; }
.barre-recherche { display: flex; gap: 8px; align-items: center; }
.barre-recherche input { flex: 1; min-width: 0; }
.btn-plus-menu { flex: none; width: 48px; height: 48px; border-radius: 14px; border: 1px solid var(--bordure, #e0d6cc); background: var(--surface, #fff); color: var(--texte, #241A14); display: flex; align-items: center; justify-content: center; }
.btn-plus-menu:active { transform: scale(.96); }
.voile-menu-rec { position: fixed; inset: 0; z-index: 70; background: rgba(36,26,20,.4); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
.menu-rec { width: 100%; max-width: 480px; background: var(--surface, #fff); border-radius: 22px; padding: 10px; padding-bottom: calc(10px + env(safe-area-inset-bottom)); box-shadow: 0 20px 60px rgba(0,0,0,.3); animation: monte-menu-rec .28s cubic-bezier(.2,.8,.2,1); }
.menu-rec button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 0 16px; border: none; border-radius: 14px; background: none; color: var(--texte, #241A14); font: 600 17px 'Inter', sans-serif; text-align: left; }
.menu-rec button:active { background: var(--surface-2, #F6F1EC); }
.menu-rec .annuler-menu { justify-content: center; color: var(--texte-2, #6B5B52); font-weight: 500; }
@keyframes monte-menu-rec { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .menu-rec { animation: none; } }
.case-prive, .case-sup { display: flex; align-items: center; gap: 10px; margin: 14px 0 4px; font-size: 16px; font-weight: 600; min-height: 44px; }
.case-prive input, .case-sup input { width: 22px; height: 22px; flex: none; }
#feuille-sup button.rouge:disabled { opacity: .4; }
.ligne-recette .prive-ligne { position: absolute; right: 110px; top: 0; bottom: 0; width: 110px; border: none; background: #5E35B1; color: #fff; font: 700 15px 'Inter', sans-serif; cursor: pointer; }
.ligne-recette:not(:has(> .recette.tire, > .recette[data-ouvert="1"])) .prive-ligne { visibility: hidden; transition: visibility 0s .25s; }
#feuille-sup { position: fixed; inset: 0; z-index: 60; background: rgba(36,26,20,.4); display: none; align-items: flex-end; justify-content: center; opacity: 0; transition: opacity .2s; }
#feuille-sup.on { opacity: 1; }
#feuille-sup .f { background: var(--surface, #fff); width: 100%; max-width: 700px; border-radius: 24px 24px 0 0; padding: 22px 20px calc(24px + env(safe-area-inset-bottom)); transform: translateY(30px); transition: transform .25s; }
#feuille-sup.on .f { transform: none; }
#feuille-sup button { width: 100%; height: 54px; border-radius: 14px; font-size: 17px; font-weight: 600; margin-top: 10px; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); color: var(--ink); }
#feuille-sup button.rouge { background: #B00020; border-color: #B00020; color: #fff; }
@media (prefers-reduced-motion: reduce) { #feuille-sup, #feuille-sup .f { transition: none; } }
#loupe { position: fixed; inset: 0; z-index: 90; background: rgba(20,14,10,.88); display: none; align-items: center; justify-content: center; padding: 20px; }
#loupe img { max-width: 100%; max-height: 100%; border-radius: 12px; }
#loupe button { position: absolute; top: calc(16px + env(safe-area-inset-top)); right: 16px; width: 48px; height: 48px; border-radius: 50%; border: none; background: var(--surface, #fff); font-size: 20px; padding: 0; color: var(--ink); }

/* Panneau plein écran */
#panneau { position: fixed; inset: 0; z-index: 70; background: var(--bg); overflow-y: auto; display: none; -webkit-overflow-scrolling: touch; opacity: 0; transform: translateY(24px); transition: opacity .22s ease, transform .3s cubic-bezier(.2,.8,.2,1); }
#panneau.on { opacity: 1; transform: none; }
@media (prefers-reduced-motion: reduce) { #panneau { transform: none; transition: opacity .15s; } }
#panneau .in { max-width: 700px; margin: 0 auto; padding: 16px 20px 120px; }
#panneau .haut { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
#panneau .x { width: 48px; height: 48px; border-radius: 50%; border: none; background: var(--surface, #fff); font-size: 20px; box-shadow: 0 1px 2px rgba(42,29,24,.12); color: var(--ink); padding: 0; }
#panneau h2 { font-family: 'Fraunces', serif; font-size: 26px; margin: 6px 0 4px; }
#panneau .sous { color: var(--texte-2, #6B5B52); font-size: 14px; margin: 0 0 14px; }
.barre-panneau { position: fixed; left: 0; right: 0; bottom: 0; z-index: 71; display: none; padding: 14px 20px calc(18px + env(safe-area-inset-bottom)); background: linear-gradient(to top,var(--fond, #FAF7F2) 70%,rgba(250,247,242,0)); max-width: 700px; margin: 0 auto; gap: 10px; }
.barre-panneau button { height: 56px; border-radius: 18px; font-size: 17px; font-weight: 600; margin: 0; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); color: var(--ink); padding: 0 20px; white-space: nowrap; }
@media (max-width: 520px) { .barre-panneau { padding-left: 14px; padding-right: 14px; gap: 8px; } .barre-panneau button { padding: 0 12px; font-size: 15px; } }
.barre-panneau button.go { flex: 1; border: none; background: var(--accent); color: #fff !important; font-weight: 700; box-shadow: 0 8px 20px rgba(216,27,123,.28); }

/* Calculateur */
.saisie-kg { background: var(--sombre, #2A1D18); color: #F7F2EC; border-radius: 20px; padding: 18px 20px; margin-bottom: 12px; }
.saisie-kg label { color: #F7F2EC; opacity: .85; font-size: 14px; font-weight: 600; margin: 0 0 8px; }
.saisie-kg .ligne { display: flex; align-items: center; gap: 12px; }
.saisie-kg input { width: 150px; height: 64px; text-align: center; font-size: 34px; font-weight: 700; font-family: 'Fraunces', serif; border-radius: 16px; border: none; background: var(--surface, #fff); color: var(--ink); padding: 0; }
.saisie-kg .unite { font-size: 22px; font-weight: 600; }
.puces { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
.puces button { min-width: 56px; height: 44px; border-radius: 99px; border: 1px solid rgba(255,255,255,.35); background: transparent; color: #F7F2EC; font-size: 16px; font-weight: 600; padding: 0 16px; }
.puces button.on { background: var(--accent); border-color: var(--accent); }
.ingr { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 13px 0; border-top: 1px solid var(--bordure, #F0E9E0); font-size: 18px; }
.ingr:first-child { border-top: none; }
.ingr .q { font-weight: 700; white-space: nowrap; text-align: right; }
.ingr .q small { display: block; font-weight: 500; font-size: 13px; color: var(--texte-2, #6B5B52); }
.total-ligne { display: flex; justify-content: space-between; padding: 14px 0 4px; border-top: 2px solid var(--bordure, #E2D8CD); font-weight: 700; font-size: 17px; }
.etape { display: flex; gap: 12px; padding: 11px 0; border-top: 1px solid var(--bordure, #F0E9E0); font-size: 16px; line-height: 1.4; }
.etape:first-of-type { border-top: none; }
.etape .num { flex: none; width: 28px; height: 28px; border-radius: 50%; background: var(--rose-clair, #FBE4F0); color: var(--accent-dark); font-weight: 700; font-size: 14px; display: flex; align-items: center; justify-content: center; }
.photo-moule { display: block; width: 100%; max-height: 340px; object-fit: contain; background: var(--surface, #fff); border-radius: 18px; margin: 0 0 12px; box-shadow: 0 1px 2px rgba(42,29,24,.06); cursor: zoom-in; }

/* Vérification par le chef */
.edit-l { display: grid; grid-template-columns: 1fr 100px 84px 44px; gap: 8px; margin-bottom: 8px; align-items: center; }
.edit-l input, .edit-l select { height: 48px; border-radius: 12px; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); font-size: 16px; padding: 0 10px; font-family: inherit; width: 100%; color: var(--ink); }
.edit-l .rm { height: 44px; width: 44px; border: none; background: none; font-size: 18px; opacity: .6; padding: 0; }
.edit-l.doute input, .edit-l.doute select { border-color: #E08A00; background: var(--jaune-clair, #FFF6DD); }
.alerte-verif { background: var(--jaune-clair, #FFF6DD); border-radius: 14px; padding: 12px 14px; font-size: 14px; margin-bottom: 14px; }
.btn-s { height: 48px; border-radius: 14px; border: 1px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); font-size: 15px; font-weight: 600; padding: 0 16px; color: var(--ink); margin: 0 8px 8px 0; }

/* Moules */
.photo-edit { display: flex; align-items: center; gap: 12px; margin: 6px 0; }
.photo-edit img { width: 96px; height: 96px; object-fit: cover; border-radius: 14px; background: var(--surface, #fff); }
.choix-moules { display: flex; gap: 10px; overflow-x: auto; padding: 4px 2px 8px; -webkit-overflow-scrolling: touch; }
.choix-moules button { flex: none; width: 104px; border-radius: 16px; border: 2px solid var(--bordure, #E2D8CD); background: var(--surface, #fff); padding: 6px; text-align: center; font-size: 13px; font-weight: 600; color: var(--ink); font-family: inherit; }
.choix-moules button.on { border-color: var(--accent); background: var(--rose-clair, #FBE4F0); }
.choix-moules .vig { width: 88px; height: 70px; border-radius: 10px; background: var(--surface-2, #F0E9E0) center/cover no-repeat; margin: 0 auto 6px; display: flex; align-items: center; justify-content: center; font-size: 24px; color: var(--texte-2, #8a7d74); }
.grille-moules { display: grid; grid-template-columns: repeat(auto-fill,minmax(130px,1fr)); gap: 10px; margin-bottom: 12px; }
.moule { position: relative; background: var(--fond, #FBF6F0); border-radius: 16px; padding: 8px; text-align: center; font-size: 14px; font-weight: 600; }
.moule img { width: 100%; height: 96px; object-fit: cover; border-radius: 12px; display: block; margin-bottom: 6px; background: var(--surface, #fff); }
.moule .sup { position: absolute; top: 2px; right: 2px; width: 44px; height: 44px; border: none; border-radius: 50%; background: rgba(255,255,255,.85); font-size: 15px; padding: 0; }
.vig-moule { display: flex; align-items: center; gap: 10px; margin-top: 8px; background: var(--fond, #FBF6F0); border-radius: 12px; padding: 6px 10px 6px 6px; width: max-content; max-width: 100%; font-size: 14px; font-weight: 600; cursor: zoom-in; }
.vig-moule img { width: 56px; height: 56px; object-fit: cover; border-radius: 8px; background: var(--surface, #fff); flex: none; }
</style>
