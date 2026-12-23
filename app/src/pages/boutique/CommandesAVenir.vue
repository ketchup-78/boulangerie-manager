<!-- « Commandes à venir » : la semaine jour par jour, une carte par client et par heure de retrait -->
<script setup>
import { toastErreur, toastOk, avertir } from '@/lib/notif.js';
import { ref, computed } from 'vue';
import { db, dateLocale } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';
import ChoixProduitEdition from './ChoixProduitEdition.vue';
import ModalEdition from './ModalEdition.vue';

const decalageSemaine = ref(0);      // 0 = les 7 prochains jours, 1 = les 7 suivants…
const afficherRecuperees = ref(false);
const jours = ref([]);               // [{ iso: '2026-12-18', date: Date }]
const commandesSemaine = ref([]);
const jourSelectionne = ref(null);
const chargement = ref(true);
const erreur = ref('');

const lignesAModifier = ref(null);   // fenêtre « Quel produit modifier ? »
const commandeAModifier = ref(null); // fenêtre « Modifier la commande »

const libelleSemaine = ref('');
const jjmm = (iso) => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const libelleStatut = (s) => ({ a_faire: 'À faire', pret: 'Prêt', annule: 'Annulée' }[s] || s);
const nbDuJour = (iso) => commandesSemaine.value.filter(c => c.date_retrait === iso).length;

// Commandes du jour choisi, regroupées par client + heure de retrait
const groupes = computed(() => {
  const g = {};
  commandesSemaine.value.filter(c => c.date_retrait === jourSelectionne.value).forEach(c => {
    const cle = c.client + '|' + (c.heure_retrait ? c.heure_retrait.slice(0, 5) : '');
    (g[cle] ??= []).push(c);
  });
  return Object.entries(g).map(([cle, lignes]) => {
    // Statut du groupe : annulé si tout est annulé, prêt si tout le reste est prêt, sinon à faire
    let statut;
    if (lignes.every(c => c.statut === 'annule')) statut = 'annule';
    else if (lignes.filter(c => c.statut !== 'annule').every(c => c.statut === 'pret')) statut = 'pret';
    else statut = 'a_faire';
    return { cle, lignes, premiere: lignes[0], ids: lignes.map(c => c.id), statut };
  });
});

async function charger() {
  const aujourdhui = new Date();
  const liste = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(aujourdhui);
    d.setDate(aujourdhui.getDate() + decalageSemaine.value * 7 + i);
    liste.push({ iso: dateLocale(d), date: d });
  }
  libelleSemaine.value = jjmm(liste[0].iso) + ' - ' + jjmm(liste[6].iso);

  let requete = db()
    .from('commandes')
    .select('*')
    .gte('date_retrait', liste[0].iso)
    .lte('date_retrait', liste[6].iso)
    .or('client.neq."Casino Shop",produit.in.("Bûcheron","Complet")')
    .order('heure_retrait', { ascending: true });
  if (!afficherRecuperees.value) requete = requete.eq('recupere', false);

  const { data: brut, error } = await requete;
  chargement.value = false;
  if (error) { erreur.value = error.message; return; }
  erreur.value = '';
  jours.value = liste;
  // Les commandes du site annulées par le client ne s'affichent plus en boutique
  commandesSemaine.value = (brut || []).filter(c => !(c.statut === 'annule' && (c.notes || '').startsWith('Commande en ligne')));
  jourSelectionne.value = liste[0].iso;
}

function changerSemaine(direction) {
  decalageSemaine.value += direction;
  charger();
}

async function changerStatutGroupe(ids, statut) {
  const { error } = await db().from('commandes').update({ statut }).in('id', ids);
  if (error) avertir('Erreur : ' + error.message);
}

async function recupererCommande(ids) {
  // Fait tout de suite, avec « Annuler » pendant 5 secondes
  const { error } = await db().from('commandes').update({ recupere: true }).in('id', ids);
  if (error) { toastErreur(error.message); return; }
  charger();
  toastOk('Commande récupérée', 'Annuler', async () => {
    const { error: e2 } = await db().from('commandes').update({ recupere: false }).in('id', ids);
    if (e2) { toastErreur(e2.message); return; }
    charger();
  });
}

function ouvrirEdition(commande) {
  lignesAModifier.value = null;
  commandeAModifier.value = commande;
}

function apresModification() {
  lignesAModifier.value = null;
  commandeAModifier.value = null;
  charger();
}

defineExpose({ charger });
</script>

<template>
  <div class="card">
    <h2>Commandes à venir</h2>
    <div style="display:flex; align-items:center; gap:8px; margin-bottom:10px;">
      <button class="fleche-semaine" style="border:none; background:var(--rose-clair, #FBE4F0); border-radius:8px; padding:8px 14px; font-size:16px; color:var(--texte, #241A14);" @click="changerSemaine(-1)">◀</button>
      <span id="label-semaine-commandes" style="flex:1; text-align:center; font-size:13px; opacity:.7;">{{ libelleSemaine }}</span>
      <button class="fleche-semaine" style="border:none; background:var(--rose-clair, #FBE4F0); border-radius:8px; padding:8px 14px; font-size:16px; color:var(--texte, #241A14);" @click="changerSemaine(1)">▶</button>
    </div>
    <label style="display:flex; align-items:center; gap:8px; font-size:14px; opacity:.8; margin-bottom:10px;">
      <input id="toggle-recuperees" type="checkbox" style="width:auto;" :checked="afficherRecuperees" @change="afficherRecuperees = $event.target.checked; charger()">
      Voir aussi les commandes déjà récupérées
    </label>
    <div id="liste-commandes">
      <p v-if="chargement" class="empty">Chargement...</p>
      <p v-else-if="erreur" class="empty">Erreur de chargement : {{ erreur }}</p>
      <template v-else>
        <!-- Une tuile par jour avec le nombre de commandes -->
        <div style="display:flex; gap:8px; overflow-x:auto; padding-bottom:6px;">
          <div v-for="j in jours" :key="j.iso" :style="{ cursor: 'pointer', textAlign: 'center', padding: '10px 6px', borderRadius: '10px', background: jourSelectionne === j.iso ? 'var(--accent)' : 'var(--surface-2, #f7f4ee)', border: jourSelectionne === j.iso ? '2px solid var(--accent-dark)' : '2px solid transparent', minWidth: '58px', flexShrink: 0, transform: jourSelectionne === j.iso ? 'scale(1.05)' : 'none' }" @click="jourSelectionne = j.iso">
            <div :style="{ fontSize: '12px', opacity: jourSelectionne === j.iso ? '.85' : '.6', textTransform: 'capitalize', color: jourSelectionne === j.iso ? '#fff' : 'inherit', fontWeight: jourSelectionne === j.iso ? '700' : '400' }">{{ j.date.toLocaleDateString('fr-FR', { weekday: 'short' }) }}</div>
            <div :style="{ fontSize: '13px', fontWeight: 700, color: jourSelectionne === j.iso ? '#fff' : 'inherit' }">{{ jjmm(j.iso) }}</div>
            <div :style="{ fontSize: '16px', fontWeight: 700, color: jourSelectionne === j.iso ? '#fff' : 'var(--accent-dark)', marginTop: '4px' }">{{ nbDuJour(j.iso) }}</div>
          </div>
        </div>
        <div style="margin-top:14px;">
          <p v-if="!groupes.length" class="empty">Aucune commande ce jour-là.</p>
          <div v-for="g in groupes" :key="g.cle" class="commande" :style="g.statut === 'annule' ? 'background:var(--rouge-clair, #fdeaea); border-radius:10px; padding:10px; margin-bottom:6px;' : ''">
            <div class="commande-top" style="margin-bottom:6px;">
              <div>
                <strong>{{ g.premiere.client }}</strong> <button aria-label="Modifier la commande" style="border:1px solid var(--bordure, #ddd); background:var(--surface, #fff); border-radius:10px; min-width:44px; min-height:44px; padding:0 8px; font-size:13px; margin:-10px 0 -10px 6px; vertical-align:middle;" @click="lignesAModifier = g.lignes"><Icone e="✏️" /></button>
                <br>
                <small>{{ g.premiere.heure_retrait ? g.premiere.heure_retrait.slice(0, 5) : 'Heure non précisée' }}<template v-if="g.premiere.telephone"> · <Icone e="📞" /> {{ g.premiere.telephone }}</template>{{ g.premiere.prise_par ? ' · prise par ' + g.premiere.prise_par : '' }}</small>
              </div>
              <span class="statut" :class="g.statut">{{ libelleStatut(g.statut) }}</span>
            </div>
            <select class="statut-select" @change="changerStatutGroupe(g.ids, $event.target.value)">
              <option value="a_faire" :selected="g.statut === 'a_faire'">À faire</option>
              <option v-if="g.statut === 'pret'" value="pret" selected disabled>Prêt</option>
              <option value="annule" :selected="g.statut === 'annule'">Annulée</option>
            </select>
            <!-- « Récupéré » seulement quand le labo a tout préparé -->
            <button :disabled="g.statut !== 'pret'" :style="{ width: '100%', border: '1px solid var(--bordure, #ddd)', background: 'var(--surface, #fff)', color: g.statut === 'pret' ? 'var(--ink)' : '#bbb', padding: '12px 10px', minHeight: '44px', borderRadius: '10px', fontSize: '15px', marginTop: '8px', cursor: g.statut !== 'pret' ? 'not-allowed' : undefined }" @click="recupererCommande(g.ids)"><Icone e="✅" /> Récupéré par le client</button>
            <div v-for="c in g.lignes" :key="c.id" style="padding:8px 0; border-top:1px solid var(--bordure, #eee);">
              <span>{{ c.produit }} (x{{ c.quantite }})<template v-if="c.notes"><br><small>{{ c.notes }}</small></template></span>
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>

  <ChoixProduitEdition v-if="lignesAModifier" :lignes="lignesAModifier" @fermer="lignesAModifier = null" @modifier="ouvrirEdition" @ajoute="apresModification" />
  <ModalEdition v-if="commandeAModifier" :commande="commandeAModifier" @fermer="commandeAModifier = null" @enregistre="apresModification" />
</template>
