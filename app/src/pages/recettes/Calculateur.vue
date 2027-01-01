<!-- Calculateur de quantités d'une recette : on tape les kilos (ou bacs, pains, kilos de pâte) et tout se recalcule -->
<script setup>
import { ref, computed, onMounted } from 'vue';
import { sansAccent } from '@/lib/base.js';
import { fmtN, fmtG, nombreSaisi, totalPateG, nomBase, farineG, libPuce, modeSaisie, methodeActive, etapeMoule } from './calcul.js';
import VignetteMoule from './VignetteMoule.vue';
import MettreEnTache from './MettreEnTache.vue';

// Quantité hors grammes : pièces, ou l'unité écrite sur la fiche (ex. « c. à café »)
const affAutre = (q, u) => fmtN(Math.round(q * 10) / 10, 1) + (!u || /^(pi[eè]ces?|u)$/i.test(u) ? ' pièce' + (q >= 2 ? 's' : '') : ' ' + u);
const props = defineProps({
  r: Object,          // la recette (avec r.calcul)
  moule: Object,      // son moule, ou null
  estChef: Boolean,
  barre: Boolean,     // barre du bas visible
  lien: Object,       // ouverture par lien : { q: 10, u: 'kg' | 'bacs' | 'pains' } ou null
  toutes: Array       // toutes les recettes de l'atelier (pour les pâtes à faire avant, ex. « Pâte de seigle »)
});
const emit = defineEmits(['fermer', 'corriger', 'agrandir', 'voirPdf']);

const c = computed(() => props.r.calcul);
const m = computed(() => modeSaisie(props.r));
const kgBase = computed(() => Math.round(m.value.baseG / m.value.gParUnite * 100) / 100);

// « Fiche de base : 2 bacs (14 kg de pâte) · 40 pains »
const sousTitre = computed(() => {
  const mm = m.value, base = mm.baseG, k = kgBase.value;
  return (mm.bacs ? fmtN(k, 2) + ' bac' + (k > 1 ? 's' : '') + ' (' + fmtN(base / 1000, 2) + ' kg de pâte)'
    : mm.pots ? fmtN(k, 2) + ' pot' + (k > 1 ? 's' : '') + ' de ' + mm.potLib + ' (' + fmtG(base) + ')'
    : fmtN(base / 1000, 2) + ' kg de ' + mm.quoi)
    + (mm.secNb ? ' · ' + fmtN(Math.round(mm.secNb * 10) / 10, 1) + ' ' + mm.secNom : '');
});
// Pour « Mettre en tâche » : la quantité de la case principale, et les pains/bacs en plus
const qteTache = computed(() => facteur.value === null ? '' : kgTexte.value.trim());
const quoiTache = computed(() => m.value.bacs ? 'bacs' : m.value.pots ? ((Number(String(qteTache.value).replace(',', '.')) || 0) > 1 ? m.value.quoi : 'pot de ' + m.value.potLib) : 'kg de ' + m.value.quoi);
const piecesTache = computed(() => facteur.value !== null && m.value.secNb && !m.value.bacs && nbTexte.value.trim() ? nbTexte.value.trim() + ' ' + m.value.secNom : '');
const ficheEnDonne = computed(() => fmtN(Math.round(m.value.secNb * 10) / 10, 1));

// Textes des cases (comme avant : chaque case met à jour les autres)
const kgTexte = ref('');
const nbTexte = ref('');
const pateTexte = ref('');
const champPate = ref(null);
const puceActive = ref(null);   // libellé du bouton rapide allumé
const facteur = ref(null);      // quantité voulue / quantité de la fiche (null = rien de valable tapé)
const note = ref('');

function afficherCalcul(f) {
  facteur.value = f;
  if (document.activeElement !== champPate.value) pateTexte.value = f === null ? '' : fmtN(Math.round(f * totalPateG(c.value) / 10) / 100, 2);
  if (f === null) return;
  const cc = c.value;
  note.value = m.value.secNom === 'pains' && cc.nombre_unites && cc.poids_unite_g ? `≈ ${fmtN(Math.round(cc.nombre_unites * f * 10) / 10, 1)} pièces de ${fmtN(cc.poids_unite_g, 0)} g` : '';
}
// Case principale (kilos de farine / pâte, ou bacs)
function majCalcul() {
  const mm = m.value, kg = nombreSaisi(kgTexte.value), base = mm.baseG / mm.gParUnite * 1000;
  if (mm.secNb) nbTexte.value = kg !== null && base ? fmtN(Math.round(kg * 1000 / base * mm.secNb * 10) / 10, 1) : '';
  puceActive.value = kg !== null ? libPuce(kg, mm) : null;
  afficherCalcul(kg === null || !base ? null : kg * 1000 / base);
}
// Case « combien de pains / bacs ? »
function majCalculPieces() {
  const mm = m.value, n = nombreSaisi(nbTexte.value);
  if (n === null || !mm.secNb) { afficherCalcul(null); return; }
  const kg = mm.baseG * (n / mm.secNb) / mm.gParUnite;
  kgTexte.value = fmtN(Math.round(kg * 100) / 100, 2);
  puceActive.value = null;
  afficherCalcul(n / mm.secNb);
}
// Case « combien de kilos de pâte ? » (seigle)
function majCalculPate() {
  const mm = m.value, p = nombreSaisi(pateTexte.value), tot = totalPateG(c.value);
  if (p === null || !tot) { afficherCalcul(null); return; }
  const f = p * 1000 / tot;
  kgTexte.value = fmtN(Math.round(f * mm.baseG / mm.gParUnite * 100) / 100, 2);
  if (mm.secNb) nbTexte.value = fmtN(Math.round(f * mm.secNb * 10) / 10, 1);
  puceActive.value = null;
  afficherCalcul(f);
}
function choisirKg(k) { kgTexte.value = fmtN(k, 2); majCalcul(); }

// Quantités pour la quantité voulue
const resultat = computed(() => {
  const f = facteur.value;
  if (f === null) return null;
  let tot = 0;
  const lignes = (c.value.lignes || []).map(l => {
    const q = (Number(l.quantite) || 0) * f;
    if (l.unite === 'g') tot += q;
    return {
      nom: l.nom,
      aff: l.unite === 'g' ? fmtG(q) : affAutre(q, l.unite),
      kg: l.unite === 'g' && q >= 1000 ? fmtN(q / 1000, 2) + ' kg' : ''
    };
  });
  return { lignes, total: fmtN(tot / 1000, 2) + ' kg' };
});

// Pâtes à faire avant : une ligne « Pâte de seigle » → la recette « Seigle », calculée pour la quantité demandée
const sousPates = computed(() => {
  const f = facteur.value;
  if (f === null || !props.toutes) return [];
  const cle = (t) => sansAccent(t).replace(/[^a-z0-9]+/g, ' ').trim().replace(/s$/, '');
  return (c.value.lignes || []).filter(l => l.unite === 'g').map(l => {
    const nomPate = (l.nom.match(/^\s*p[âa]te\s+(?:de\s+|d['’]\s*)(.+)$/i) || [])[1];
    if (!nomPate) return null;
    const sous = props.toutes.find(x => x.id !== props.r.id && x.calcul && cle(x.nom) === cle(nomPate));
    const tot = sous && totalPateG(sous.calcul);
    if (!tot) return null;
    const besoin = (Number(l.quantite) || 0) * f, g = besoin / tot;
    return {
      nom: l.nom, recette: sous.nom, total: fmtN(besoin / 1000, 2) + ' kg',
      lignes: sous.calcul.lignes.map(x => {
        const q = (Number(x.quantite) || 0) * g;
        return { nom: x.nom, aff: x.unite === 'g' ? fmtG(q) : affAutre(q, x.unite), kg: x.unite === 'g' && q >= 1000 ? fmtN(q / 1000, 2) + ' kg' : '' };
      })
    };
  }).filter(Boolean);
});

// Méthode (procédé selon la taille du lot) et étape où montrer le moule
const methode = computed(() => {
  const f = facteur.value, mm = m.value;
  const kg = f === null ? null : f * mm.baseG / 1000;
  const { titre, etapes } = methodeActive(c.value, mm.bacs ? null : kg);
  return { titre, etapes, im: etapeMoule(etapes, !!props.moule) };
});

onMounted(() => {
  kgTexte.value = fmtN(kgBase.value, 2);
  majCalcul();
  // Lien depuis une tâche : la quantité va dans la bonne case selon l'unité
  if (!props.lien) return;
  const { q, u } = props.lien, mm = m.value;
  if (u === mm.unite || (u === 'kg' && mm.unite === 'kg') || (u === 'bacs' && mm.bacs)) {
    kgTexte.value = fmtN(q, 2); majCalcul();
  } else if (mm.secNb && (u === mm.secNom || (u === 'pains' && mm.secNom === 'pains') || (u === 'bacs' && mm.secNom === 'bacs'))) {
    nbTexte.value = fmtN(q, 2); majCalculPieces();
  }
});
</script>

<template>
  <h2 style="margin-top:20px;">{{ r.nom }}</h2>
  <p class="sous">Fiche de base : {{ sousTitre }}</p>
  <img v-if="r.photo_url && !moule" class="photo-moule" :src="r.photo_url" :alt="'Photo : ' + r.nom" @click="emit('agrandir', $event.target.src)">
  <div class="saisie-kg">
    <label for="kg-voulu">{{ m.question }}</label>
    <div class="ligne"><input id="kg-voulu" type="text" inputmode="decimal" :value="kgTexte" @input="kgTexte = $event.target.value; majCalcul()" :aria-label="m.question"><span class="unite">{{ m.unite }}</span></div>
    <div class="puces puces-kg">
      <button v-for="k in m.puces" :key="k" type="button" :class="{ on: libPuce(k, m) === puceActive }" @click="choisirKg(k)">{{ libPuce(k, m) }}</button>
    </div>
    <div v-if="m.secNb" style="margin-top:16px;">
      <label for="nb-voulu">ou combien de {{ m.secNom }} ? <span style="opacity:.7;">(la fiche en donne {{ ficheEnDonne }})</span></label>
      <div class="ligne"><input id="nb-voulu" type="text" inputmode="decimal" placeholder="—" :value="nbTexte" @input="nbTexte = $event.target.value; majCalculPieces()" style="width:110px;height:52px;font-size:24px;" :aria-label="'Nombre de ' + m.secNom"><span class="unite" style="font-size:18px;">{{ m.secNom }}</span></div>
    </div>
    <div v-if="m.pateEnPlus" style="margin-top:16px;">
      <label for="pate-voulu">ou combien de kilos de pâte ?</label>
      <div class="ligne"><input id="pate-voulu" ref="champPate" type="text" inputmode="decimal" placeholder="—" :value="pateTexte" @input="pateTexte = $event.target.value; majCalculPate()" style="width:110px;height:52px;font-size:24px;" aria-label="Kilos de pâte"><span class="unite" style="font-size:18px;">kg de pâte</span></div>
    </div>
  </div>

  <div v-for="(sp, k) in sousPates" :key="sp.nom" class="card etape-pate">
    <h2>Étape {{ k + 1 }} : faire la {{ sp.nom.toLowerCase() }}</h2>
    <p class="pour">{{ sp.total }} de pâte, avec la recette « {{ sp.recette }} »</p>
    <div v-for="(l, i) in sp.lignes" :key="i" class="ingr"><span>{{ l.nom }}</span><span class="q">{{ l.aff }}<small v-if="l.kg">{{ l.kg }}</small></span></div>
    <div class="total-ligne"><span>Total pâte</span><span>{{ sp.total }}</span></div>
  </div>

  <div class="card" style="padding:6px 22px 16px;">
    <h2 v-if="sousPates.length" class="titre-etape">Étape {{ sousPates.length + 1 }} : {{ r.nom }}</h2>
    <div id="res-calcul">
      <p v-if="!resultat" class="empty">Tape un nombre.</p>
      <template v-else>
        <div v-for="(l, i) in resultat.lignes" :key="i" class="ingr"><span>{{ l.nom }}</span><span class="q">{{ l.aff }}<small v-if="l.kg">{{ l.kg }}</small></span></div>
        <div class="total-ligne"><span>{{ m.pots ? "Total" : "Total pâte" }}</span><span>{{ resultat.total }}</span></div>
      </template>
    </div>
  </div>
  <div id="note-calcul" style="font-size:13px; color:var(--texte-2, #6B5B52); margin:0 4px 14px;">{{ note }}</div>

  <MettreEnTache v-if="estChef" :r="r" :qte="qteTache" :quoi="quoiTache" :pieces="piecesTache" />

  <div id="zone-methode">
    <div v-if="methode.etapes.length" class="card" style="padding:8px 22px 18px;">
      <h2 style="margin:14px 0 4px;">Méthode</h2>
      <p v-if="methode.titre" style="margin:0 0 4px;font-size:14px;font-weight:600;color:var(--accent-dark);">{{ methode.titre }}</p>
      <p style="margin:0 0 6px;font-size:12px;color:var(--texte-2, #6B5B52);">Les chiffres écrits dans les étapes viennent de la fiche : ils ne sont pas recalculés.</p>
      <div v-for="(e, i) in methode.etapes" :key="i" class="etape"><span class="num">{{ i + 1 }}</span><span>{{ e }}<VignetteMoule v-if="i === methode.im" :moule="moule" @agrandir="emit('agrandir', $event)" /></span></div>
      <VignetteMoule v-if="methode.im === -2" :moule="moule" @agrandir="emit('agrandir', $event)" />
    </div>
    <div v-else-if="moule" class="card" style="padding:4px 22px 16px;"><VignetteMoule :moule="moule" @agrandir="emit('agrandir', $event)" /></div>
  </div>

  <Teleport to="body">
    <div v-if="barre" class="barre-panneau" style="display:flex;">
      <button v-if="r.pdf_url" @click="emit('voirPdf', r.pdf_url)"><span class="t-ico"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 13h6M9 17h6"/></svg>Fiche PDF</span></button>
      <button v-if="estChef" @click="emit('corriger')"><span class="t-ico"><svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>Corriger</span></button>
      <button class="go" @click="emit('fermer')">Fermer</button>
    </div>
  </Teleport>
</template>

<style>
.etape-pate { padding: 6px 22px 16px; border: 2px solid var(--accent, #D81B78); }
.etape-pate h2, .titre-etape { margin: 14px 0 4px; font-size: 18px; }
.etape-pate .pour { margin: 0 0 6px; font-size: 13px; color: var(--texte-2, #6B5B52); }
.etape-pate .pour + .ingr, .titre-etape + #res-calcul .ingr:first-child { border-top: none; }
</style>
