<!-- Vérification / correction d'une recette par le chef : ingrédients, PDF, moule, méthode, pièces -->
<script setup>
import { ref, computed } from 'vue';
import { db } from '@/lib/base.js';
import { fmtN, nombreSaisi, totalPateG, nettoyerNomFichier } from './calcul.js';
import ChoixMoules from './ChoixMoules.vue';

const props = defineProps({
  ed: Object,       // { r, calcul, enFile, moule_id } (modifié directement, comme avant)
  entete: String,   // « Recette 2 sur 5 » ou « Corriger »
  moules: Array,
  barre: Boolean
});
const emit = defineEmits(['fermer', 'passer', 'annuler', 'enregistre', 'pdfJoint', 'voirPdf']);

const calcul = computed(() => props.ed.calcul);
const total = computed(() => fmtN(totalPateG(calcul.value) / 1000, 2) + ' kg');
const decouper = (t) => t.split('\n').map(x => x.trim()).filter(Boolean);

// Ce qui est tapé est aussi gardé dans « instantane » : sinon, à chaque lettre, Vue remettait l'ancienne valeur dans la case.
// Comme avant, la fiche est « redessinée » quand on ajoute/retire une ligne ou change de moule :
// les cases reprennent alors les valeurs enregistrées et les messages s'effacent.
const version = ref(0);
const instantane = ref(null);
const msg = ref('');
const etatPdf = ref({ texte: '', couleur: '#6B5B52' });
function redessiner() {
  const c = calcul.value, r = props.ed.r;
  instantane.value = {
    noms: c.lignes.map(l => l.nom),
    quantites: c.lignes.map(l => l.quantite ? fmtN(l.quantite, 2).replace(/\u202f|\u00a0/g, '') : ''),   // nouvelle ligne : case vide, pas « 0 »
    lots: (c.methodes_par_lot || []).map(l => (l.etapes || []).join('\n')),
    methode: (c.methode || []).join('\n'),
    nb: c.nombre_unites || '',
    poids: c.poids_unite_g || '',
    pdfUrl: r.pdf_url
  };
  msg.value = '';
  etatPdf.value = { texte: r.pdf_url ? 'Un PDF est joint.' : 'Aucun PDF joint.', couleur: '#6B5B52' };
  version.value++;
}
redessiner();

function saisirQuantite(l, texte) { const x = nombreSaisi(texte); l.quantite = x === null ? 0 : x; }
function retirerLigne(i) { calcul.value.lignes.splice(i, 1); redessiner(); }
function ajouterLigne() { calcul.value.lignes.push({ nom: '', quantite: 0, unite: 'g' }); redessiner(); }
function choisirMoule(id) { props.ed.moule_id = id; redessiner(); }

// Joindre ou remplacer le PDF de la recette
const champPdf = ref(null);
async function joindrePdf(e) {
  const input = e.target;
  const f = input.files && input.files[0];
  input.value = '';
  if (!f) return;
  if (f.size > 20e6) { etatPdf.value = { texte: 'PDF trop lourd (20 Mo maximum).', couleur: '#B00020' }; return; }
  etatPdf.value = { texte: 'Envoi du PDF…', couleur: '#6B5B52' };
  const r = props.ed.r;
  const nomFichier = Date.now() + '-' + nettoyerNomFichier(f.name);
  const { error: e1 } = await db().storage.from('Recettes').upload(nomFichier, f, { contentType: 'application/pdf' });
  if (e1) { etatPdf.value = { texte: 'PDF non envoyé : ' + e1.message, couleur: '#B00020' }; return; }
  const url = db().storage.from('Recettes').getPublicUrl(nomFichier).data.publicUrl;
  const { error: e2 } = await db().from('recettes').update({ pdf_url: url }).eq('id', r.id);
  if (e2) { etatPdf.value = { texte: 'Erreur : ' + e2.message, couleur: '#B00020' }; return; }
  r.pdf_url = url;
  etatPdf.value = { texte: 'PDF joint.', couleur: '#2E7D32' };
  emit('pdfJoint');
}

async function enregistrer() {
  const { r } = props.ed, c = calcul.value;
  const lignes = c.lignes.map(l => ({ nom: String(l.nom || '').trim(), quantite: Number(l.quantite) || 0, unite: l.unite === 'pièce' ? 'pièce' : 'g' })).filter(l => l.nom);
  if (!lignes.length) { msg.value = 'Ajoute au moins un ingrédient.'; return; }
  if (lignes.some(l => l.quantite <= 0)) { msg.value = 'Une quantité est à 0 : corrige-la ou retire la ligne.'; return; }
  if (!lignes.some(l => l.unite === 'g')) { msg.value = 'Il faut au moins un ingrédient en g.'; return; }
  const propre = { lignes, nombre_unites: c.nombre_unites || null, poids_unite_g: c.poids_unite_g || null, methode: (c.methode || []).map(x => String(x).trim()).filter(Boolean) };
  if ((c.methodes_par_lot || []).length) propre.methodes_par_lot = c.methodes_par_lot.map(l => ({ min_kg: l.min_kg, etapes: (l.etapes || []).map(x => String(x).trim()).filter(Boolean) }));
  const { error } = await db().from('recettes').update({ calcul: propre, moule_id: props.ed.moule_id || null }).eq('id', r.id);
  if (error) { msg.value = 'Erreur : ' + error.message; return; }
  r.calcul = propre;
  r.moule_id = props.ed.moule_id || null;
  emit('enregistre');
}
</script>

<template>
  <div :key="version">
    <div class="haut"><span style="font-size:14px;color:var(--texte-2, #6B5B52);">{{ entete }}</span><button class="x" @click="emit('fermer')" aria-label="Fermer">✕</button></div>
    <h2>{{ ed.r.nom }}</h2>
    <div class="alerte-verif">Vérifie les quantités et la méthode avec le PDF avant d'enregistrer. En <b>g</b>, tout est compté (eau et lait aussi : 1 mL = 1 g). Les lignes en orange sont à regarder de près.</div>
    <button v-if="instantane.pdfUrl" class="btn-s" @click="emit('voirPdf', instantane.pdfUrl)"><span class="t-ico"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>Voir le PDF</span></button>
    <div class="edit-l" style="margin-bottom:4px;opacity:.6;font-size:12px;"><span>Ingrédient</span><span style="text-align:right;">Quantité</span><span>Unité</span><span></span></div>
    <div v-for="(l, i) in calcul.lignes" :key="i" class="edit-l" :class="{ doute: l.doute }">
      <input :value="instantane.noms[i]" @input="instantane.noms[i] = l.nom = $event.target.value" aria-label="Ingrédient">
      <input :value="instantane.quantites[i]" inputmode="decimal" style="text-align:right;" @input="instantane.quantites[i] = $event.target.value; saisirQuantite(l, $event.target.value)" aria-label="Quantité">
      <select :value="l.unite === 'pièce' ? 'pièce' : 'g'" @change="l.unite = $event.target.value" aria-label="Unité"><option value="g">g</option><option value="pièce">pièce</option></select>
      <button class="rm" @click="retirerLigne(i)" aria-label="Retirer">✕</button>
    </div>
    <button class="btn-s" @click="ajouterLigne"><span class="t-ico"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Ajouter un ingrédient</span></button>
    <div style="margin-top:10px; font-size:15px;"><b>Total pâte : <span id="tot-editeur">{{ total }}</span></b></div>
    <label style="margin-top:14px;">Fiche PDF</label>
    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
      <button class="btn-s" style="margin:0;" @click="champPdf.click()">{{ instantane.pdfUrl ? 'Remplacer le PDF' : 'Joindre le PDF' }}</button>
      <span id="etat-pdf" :style="{ fontSize: '14px', color: etatPdf.couleur }">{{ etatPdf.texte }}</span>
      <input ref="champPdf" type="file" id="pdf-joindre" accept="application/pdf" style="display:none;" @change="joindrePdf">
    </div>
    <label style="margin-top:14px;">Moule (facultatif)</label>
    <ChoixMoules :moules="moules" :choisi="ed.moule_id" @choisir="choisirMoule" />
    <template v-for="(l, k) in (calcul.methodes_par_lot || [])" :key="'lot' + k">
      <label style="margin-top:14px;">Procédé pour {{ fmtN(l.min_kg, 1) }} kg et plus (une étape par ligne)</label>
      <textarea style="min-height:140px; font-size:15px;" :value="instantane.lots[k]" @input="instantane.lots[k] = $event.target.value; l.etapes = decouper($event.target.value)"></textarea>
    </template>
    <label style="margin-top:14px;">{{ (calcul.methodes_par_lot || []).length ? 'Procédé pour les plus petits lots' : 'Méthode' }} (une étape par ligne)</label>
    <textarea style="min-height:160px; font-size:15px;" :value="instantane.methode" @input="instantane.methode = $event.target.value; calcul.methode = decouper($event.target.value)"></textarea>
    <label style="margin-top:14px;">Nombre de pièces que donne cette fiche (facultatif)</label>
    <input :value="instantane.nb" inputmode="decimal" placeholder="ex : 20" @input="instantane.nb = $event.target.value; calcul.nombre_unites = nombreSaisi($event.target.value) || null" style="width:140px;">
    <label>Poids d'une pièce en g (facultatif)</label>
    <input :value="instantane.poids" inputmode="decimal" placeholder="ex : 350" @input="instantane.poids = $event.target.value; calcul.poids_unite_g = nombreSaisi($event.target.value) || null" style="width:140px;">
    <div id="msg-editeur" style="color:var(--rouge-texte, #B00020);font-weight:600;margin-top:12px;min-height:20px;">{{ msg }}</div>
  </div>

  <Teleport to="body">
    <div v-if="barre" class="barre-panneau" style="display:flex;">
      <button v-if="ed.enFile" @click="emit('passer')">Passer</button>
      <button v-else @click="emit('annuler')">Annuler</button>
      <button class="go" @click="enregistrer">Enregistrer</button>
    </div>
  </Teleport>
</template>
