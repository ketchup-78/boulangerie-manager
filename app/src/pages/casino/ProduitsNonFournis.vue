<!-- Casino : signaler un produit commandé qu'on n'a pas pu fournir (en tout ou en partie).
     On note la quantité réellement fournie (commandes.quantite_fournie) : la facture de Casino en tient compte,
     et Casino le voit sur sa page. -->
<script setup>
import { toastErreur, toastOk, champManquant } from '@/lib/notif.js';
import { ref, computed, onMounted } from 'vue';
import { db, dateLocale, nombre } from '@/lib/base.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';

const jour = ref(dateLocale());
const lignes = ref([]);
const etat = ref('chargement');
const edition = ref(null);        // ligne en cours de correction
const saisie = ref('0');

async function charger() {
  etat.value = 'chargement';
  const { data, error } = await db().from('commandes').select('id, produit, quantite, quantite_fournie, heure_retrait, statut')
    .eq('client', 'Casino Shop').eq('date_retrait', jour.value).neq('statut', 'annule')
    .order('heure_retrait', { ascending: true }).order('produit', { ascending: true });
  if (error) { etat.value = 'erreur'; return; }
  lignes.value = data || [];
  etat.value = 'ok';
}

const manques = computed(() => lignes.value.filter(l => l.quantite_fournie !== null && l.quantite_fournie !== undefined));
const jourTexte = computed(() => new Date(jour.value + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }));

function ouvrir(l) { edition.value = l; saisie.value = String(l.quantite_fournie ?? 0); }

const enregistrer = unSeulAppui(async function () {
  const l = edition.value;
  const v = nombre(saisie.value);
  if (v === null || v < 0) { champManquant('Indique combien ont été fournis (0 si aucun).', document.getElementById('qte-fournie')); return; }
  if (v > l.quantite) { champManquant('Il n\'en a commandé que ' + l.quantite + '.', document.getElementById('qte-fournie')); return; }
  // tout fourni = on efface la correction
  const quantite_fournie = v === Number(l.quantite) ? null : v;
  const { error } = await db().from('commandes').update({ quantite_fournie }).eq('id', l.id);
  if (error) { toastErreur('Pas enregistré : ' + error.message, enregistrer); return; }
  edition.value = null;
  toastOk(quantite_fournie === null ? 'Remis comme fourni' : 'Noté : la facture de Casino est corrigée');
  charger();
});

const remettre = unSeulAppui(async function (l) {
  const { error } = await db().from('commandes').update({ quantite_fournie: null }).eq('id', l.id);
  if (error) { toastErreur('Pas enregistré : ' + error.message); return; }
  toastOk('Remis comme fourni');
  charger();
});

onMounted(charger);
</script>

<template>
  <details class="card repli-nf" id="card-non-fournis">
    <summary>
      <h2>Produit pas fourni ?</h2>
      <span v-if="manques.length" class="compte-nf">{{ manques.length }} ce jour</span>
    </summary>
    <p class="aide-nf">Si un produit commandé par Casino n'a pas pu être fourni, touche-le et indique combien il en a vraiment eu. Sa facture est corrigée et il le voit sur sa page.</p>
    <label for="jour-nf">Jour</label>
    <input id="jour-nf" v-model="jour" type="date" @change="charger">
    <p v-if="etat === 'chargement'" class="empty">Chargement…</p>
    <p v-else-if="etat === 'erreur'" class="empty">Impossible de charger les commandes.</p>
    <p v-else-if="!lignes.length" class="empty">Aucune commande de Casino le {{ jourTexte }}.</p>
    <div v-else class="liste-nf">
      <div v-for="l in lignes" :key="l.id" class="ligne-nf" :class="{ manque: l.quantite_fournie !== null && l.quantite_fournie !== undefined }">
        <div class="txt-nf">
          <b>{{ l.quantite }} × {{ l.produit }}</b>
          <span v-if="l.quantite_fournie === 0" class="etat-nf">Pas fourni</span>
          <span v-else-if="l.quantite_fournie !== null && l.quantite_fournie !== undefined" class="etat-nf">Fourni : {{ l.quantite_fournie }} sur {{ l.quantite }}</span>
        </div>
        <button v-if="l.quantite_fournie !== null && l.quantite_fournie !== undefined" class="btn-nf secondaire-nf" @click="remettre(l)">Annuler</button>
        <button v-else class="btn-nf" @click="ouvrir(l)">Pas fourni</button>
      </div>
    </div>
  </details>

  <Teleport to="body">
    <div v-if="edition" class="fond-nf" @click.self="edition = null">
      <div class="feuille-nf" role="dialog" aria-modal="true" aria-labelledby="titre-nf">
        <h3 id="titre-nf">{{ edition.produit }}</h3>
        <p>Casino en a commandé <b>{{ edition.quantite }}</b>. Combien ont vraiment été fournis ?</p>
        <div class="choix-rapide">
          <button :class="{ on: saisie === '0' }" @click="saisie = '0'">Aucun</button>
          <input id="qte-fournie" v-model="saisie" type="text" inputmode="decimal" aria-label="Quantité fournie" @focus="$event.target.select()">
        </div>
        <button class="primary" @click="enregistrer">Enregistrer</button>
        <button class="annuler-nf" @click="edition = null">Annuler</button>
      </div>
    </div>
  </Teleport>
</template>

<style>
.repli-nf > summary { list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; cursor: pointer; min-height: 44px; }
.repli-nf > summary::-webkit-details-marker { display: none; }
.repli-nf > summary h2 { margin: 0 !important; }
.repli-nf > summary::after { content: '⌄'; font-size: 22px; color: var(--texte-2, #6B5B52); transition: transform .2s; }
.repli-nf[open] > summary::after { transform: rotate(180deg); }
.compte-nf { margin-left: auto; padding: 2px 10px; border-radius: 99px; background: var(--rouge-clair, #fbe9ec); color: var(--rouge-texte, #B00020); font-size: 12px; font-weight: 700; }
.aide-nf { font-size: 14px; color: var(--texte-2, #6B5B52); margin: 10px 0 4px; }
.liste-nf { margin-top: 10px; }
.ligne-nf { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--bordure, #f0ebe3); }
.ligne-nf:first-child { border-top: none; }
.txt-nf { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.ligne-nf.manque b { text-decoration: line-through; opacity: .6; }
.etat-nf { font-size: 13px; font-weight: 700; color: var(--rouge-texte, #B00020); }
.btn-nf { min-height: 44px; padding: 0 14px; border: none; border-radius: 12px; background: var(--rouge-clair, #fbe9ec); color: var(--rouge-texte, #B00020); font: 700 14px 'Inter', sans-serif; cursor: pointer; }
.btn-nf.secondaire-nf { background: var(--surface-2, #f1e9da); color: var(--texte, #241A14); }
.fond-nf { position: fixed; inset: 0; z-index: 200; background: rgba(20,12,8,.5); display: flex; align-items: flex-end; justify-content: center; padding: 16px; }
.feuille-nf { width: 100%; max-width: 440px; background: var(--surface, #fff); color: var(--texte, #241A14); border-radius: 24px; padding: 22px 20px calc(16px + env(safe-area-inset-bottom)); box-shadow: 0 20px 50px rgba(0,0,0,.3); }
.feuille-nf h3 { margin: 0 0 6px; font-family: 'Fraunces', serif; font-size: 22px; }
.feuille-nf p { margin: 0 0 14px; color: var(--texte-2, #6B5B52); }
.choix-rapide { display: flex; gap: 10px; }
.choix-rapide button { min-height: 52px; padding: 0 18px; border: none; border-radius: 14px; background: var(--surface-2, #f1e9da); color: var(--texte, #241A14); font: 700 16px 'Inter', sans-serif; }
.choix-rapide button.on { background: var(--accent); color: #fff; }
.choix-rapide input { flex: 1; height: 52px; text-align: center; font-size: 20px; font-weight: 700; border-radius: 14px; }
.annuler-nf { display: block; width: 100%; min-height: 48px; margin-top: 6px; border: none; background: none; color: var(--texte-2, #6B5B52); font: 600 15px 'Inter', sans-serif; }
</style>
