<!-- Liste des tâches (labo et apprenti) : cases rondes, vert jusqu'à minuit une fois faites, lien vers la recette.
     Se recharge seule au retour sur la page, au retour du réseau et chaque minute. -->
<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { dateLocale } from '@/lib/base.js';
import { chargerTaches, cocherTache, lienRecette } from '@/lib/taches.js';
import { toastErreur, toastOk } from '@/lib/notif.js';
import Icone from '@/components/Icone.vue';
import { creerGlisse } from '@/lib/glisse.js';
import { db } from '@/lib/supabase.js';

const props = defineProps({ atelier: String, pour: String, supprimable: Boolean, vide: { type: String, default: 'Aucune tâche pour le moment.' } });
const emit = defineEmits(['compte']);

const etat = ref({ chargement: true });
const aujourdhui = () => dateLocale();

async function recharger() {
  try {
    const { aFaire, faites } = await chargerTaches(props.atelier, props.pour);
    etat.value = { aFaire, faites };
    emit('compte', { faites: faites.length, total: aFaire.length + faites.length });
  } catch (e) {
    etat.value = { erreur: e.message };
  }
}
defineExpose({ recharger });

// Glisser une tâche vers la gauche → « Attribuer » et « Supprimer » (le chef seulement), avec « Annuler » dans la bulle
const { vGlisse, fermerOuverte } = creerGlisse(220);

// Attribuer : choisir quelqu'un de l'atelier, ou tout le monde
const aAttribuer = ref(null);
const equipe = ref([]);
async function ouvrirAttribuer(t) {
  fermerOuverte();
  aAttribuer.value = t;
  if (!equipe.value.length) {
    const { data } = await db().from('employes').select('nom').eq('service', props.atelier || 'boulangerie').order('nom');
    equipe.value = (data || []).map(e => e.nom);
  }
}
async function attribuer(nom) {
  const t = aAttribuer.value; aAttribuer.value = null;
  if (!t || (t.assigne_a || null) === nom) return;
  const avant = t.assigne_a || null;
  const { error } = await db().from('taches').update({ assigne_a: nom }).eq('id', t.id);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  recharger();
  toastOk(nom ? 'Tâche attribuée à ' + nom + '.' : 'Tâche pour tout le monde.', 'Annuler', async () => {
    await db().from('taches').update({ assigne_a: avant }).eq('id', t.id);
    recharger();
  });
}
async function supprimer(t) {
  fermerOuverte();
  const { error } = await db().from('taches').delete().eq('id', t.id);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  recharger();
  toastOk('Tâche supprimée.', 'Annuler', async () => {
    const { error: e } = await db().from('taches').insert([t]);
    if (e) toastErreur('Erreur : ' + e.message);
    recharger();
  });
}

async function cocher(t) {
  const { error, fiche } = await cocherTache(t, !t.fait);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
  if (fiche) {
    const kg = String(fiche.kg).replace('.', ',') + ' kg';
    const q = fiche.pieces ? fiche.pieces.replace('.', ',') + ' pièces (' + kg + ')' : kg;
    if (fiche.erreur) toastErreur('Tâche cochée, mais la fiche production n\'a pas été mise à jour : ' + fiche.erreur.message);
    else toastOk(fiche.ajoute ? fiche.produit + ' : ' + q + ' ajouté à la fiche production.' : fiche.produit + ' : ' + q + ' retiré de la fiche production.');
  }
  recharger();
}

const heure = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const depuis = (d) => d.split('-').reverse().slice(0, 2).join('/');
// Emojis tapés dans une tâche : affichés en icône sobre
const morceaux = (texte) => String(texte ?? '').split(/(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*\uFE0F?)/u);

const siVisible = () => { if (!document.hidden) recharger(); };
const surRetour = (e) => { if (e.persisted) siVisible(); };
let minuteur = null;
onMounted(() => {
  recharger();
  document.addEventListener('visibilitychange', siVisible);
  window.addEventListener('pageshow', surRetour);
  window.addEventListener('online', siVisible);
  minuteur = setInterval(siVisible, 60000);
});
onUnmounted(() => {
  document.removeEventListener('visibilitychange', siVisible);
  window.removeEventListener('pageshow', surRetour);
  window.removeEventListener('online', siVisible);
  clearInterval(minuteur);
});
</script>

<template>
  <div id="liste-taches">
    <p v-if="etat.chargement" class="empty">Chargement...</p>
    <p v-else-if="etat.erreur" class="empty">Erreur : {{ etat.erreur }}</p>
    <p v-else-if="!etat.aFaire.length && !etat.faites.length" class="empty">{{ vide }}</p>
    <template v-else>
      <p v-if="!etat.aFaire.length" class="empty">Tout est fait pour aujourd'hui.</p>
      <template v-for="(groupe, g) in [etat.aFaire, etat.faites]" :key="g">
        <div v-if="g === 1 && groupe.length" class="titre-faites">Fait aujourd'hui</div>
        <div v-for="t in groupe" :key="t.id" class="ligne-tache" :class="{ glisse: supprimable, 'ligne-faite': t.fait }">
        <button v-if="supprimable" class="att-ligne" tabindex="-1" @click="ouvrirAttribuer(t)">Attribuer</button>
        <button v-if="supprimable" class="sup-ligne" tabindex="-1" @click="supprimer(t)">Supprimer</button>
        <div v-glisse="supprimable" class="tache" :class="{ faite: t.fait }">
          <button class="coche" :aria-label="t.fait ? 'Décocher' : 'Marquer comme faite'" @click="cocher(t)">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>
          </button>
          <div class="txt">
            <template v-for="(m, i) in morceaux(t.description)" :key="i"><Icone v-if="i % 2" :e="m" /><template v-else>{{ m }}</template></template>
            <small v-if="!pour && t.assigne_a">Assignée à {{ t.assigne_a }}</small>
            <small v-if="t.fait && t.termine_a">Faite à {{ heure(t.termine_a) }}</small>
            <small v-if="!t.fait && t.date_tache && t.date_tache < aujourdhui()">Depuis le {{ depuis(t.date_tache) }}</small>
            <a v-if="lienRecette(t)" class="btn-recette-tache" :href="lienRecette(t).url" @click.stop>Recette{{ lienRecette(t).nom ? ' · ' + lienRecette(t).nom : '' }}</a>
          </div>
        </div>
        </div>
      </template>
    </template>
  </div>
  <Teleport to="body">
    <div v-if="aAttribuer" class="voile-att" role="dialog" aria-modal="true" aria-label="Attribuer la tâche" @click.self="aAttribuer = null">
      <div class="fenetre-att">
        <h3>Attribuer à…</h3>
        <p class="quoi">{{ aAttribuer.description }}</p>
        <button class="choix" :class="{ actuel: !aAttribuer.assigne_a }" @click="attribuer(null)">Tout le monde</button>
        <button v-for="n in equipe" :key="n" class="choix" :class="{ actuel: aAttribuer.assigne_a === n }" @click="attribuer(n)">{{ n }}</button>
        <button class="fermer-att" @click="aAttribuer = null">Annuler</button>
      </div>
    </div>
  </Teleport>
</template>

<style>
.tache { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--bordure, #F0E9E0); }
.ligne-tache:first-child > .tache { border-top: none; }
.ligne-tache { position: relative; }
.ligne-tache.glisse { overflow: hidden; }
.ligne-tache.glisse > .tache { background: var(--surface, #fff); touch-action: pan-y; user-select: none; -webkit-user-select: none; transition: transform .25s cubic-bezier(.2,.8,.2,1); }
.ligne-tache.glisse > .tache.faite { background: var(--vert-clair, #E6F4E7); }
.ligne-tache.glisse > .tache.tire { transition: none; }
.ligne-tache.ligne-faite { border-radius: 14px; margin: 6px 0; }
.ligne-tache.ligne-faite > .tache.faite { margin: 0; }
.ligne-tache .att-ligne { position: absolute; right: 110px; top: 0; bottom: 0; width: 110px; border: none; background: #1565C0; color: #fff; font: 700 15px 'Inter', sans-serif; cursor: pointer; }
.ligne-tache:not(:has(> .tache.tire, > .tache[data-ouvert="1"])) .att-ligne { visibility: hidden; transition: visibility 0s .25s; }
.voile-att { position: fixed; inset: 0; z-index: 1000; background: rgba(20,12,8,.5); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
.fenetre-att { width: 100%; max-width: 480px; max-height: 80vh; overflow-y: auto; background: var(--surface, #fff); color: var(--texte, #241A14); border-radius: 22px; padding: 18px 16px calc(14px + env(safe-area-inset-bottom)); box-shadow: 0 20px 60px rgba(0,0,0,.35); animation: monte-att .3s cubic-bezier(.2,.8,.2,1); }
.fenetre-att h3 { margin: 0 0 4px; font-size: 20px; }
.fenetre-att .quoi { margin: 0 0 12px; font-size: 14px; color: var(--texte-2, #6B5B52); }
.fenetre-att .choix { display: block; width: 100%; min-height: 50px; margin-bottom: 8px; border-radius: 14px; border: 1px solid var(--bordure, #e0d6cc); background: var(--surface, #fff); color: inherit; font: 600 17px 'Inter', sans-serif; text-align: left; padding: 0 16px; }
.fenetre-att .choix.actuel { border: 2px solid var(--accent, #D81B78); background: var(--rose-clair, #FCE4EF); }
.fenetre-att .fermer-att { width: 100%; min-height: 48px; border: none; background: none; color: var(--texte-2, #6B5B52); font-size: 16px; }
@keyframes monte-att { from { transform: translateY(40px); opacity: 0; } to { transform: none; opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .fenetre-att { animation: none; } }
.ligne-tache .sup-ligne { position: absolute; right: 0; top: 0; bottom: 0; width: 110px; border: none; background: #C62828; color: #fff; font: 700 15px 'Inter', sans-serif; cursor: pointer; }
.ligne-tache:not(:has(> .tache.tire, > .tache[data-ouvert="1"])) .sup-ligne { visibility: hidden; transition: visibility 0s .25s; }
@media (prefers-reduced-motion: reduce) { .ligne-tache.glisse > .tache { transition: none; } }
.tache .coche { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--bordure, #D8CCBF); background: var(--surface, #fff); display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; transition: background .2s, border-color .2s; }
.tache .coche svg { opacity: 0; transition: opacity .2s; }
.tache .txt { flex: 1; min-width: 0; font-size: 17px; line-height: 1.3; }
.tache .txt small { display: block; font-size: 13px; color: var(--texte-2, #6B5B52); margin-top: 2px; }
.tache.faite { background: var(--vert-clair, #E6F4E7); border-radius: 14px; padding: 12px 10px; margin: 6px 0; border-top: none; }
.ligne-faite + .ligne-faite { margin-top: 0; }
.tache.faite .coche { background: #2E7D32; border-color: #2E7D32; }
.tache.faite .coche svg { opacity: 1; }
.tache.faite .txt { color: var(--vert-texte, #1B5E20); }
.btn-recette-tache { display: inline-flex; align-items: center; min-height: 36px; margin-top: 6px; padding: 0 14px; border-radius: 99px; background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #A8135E); font-size: 14px; font-weight: 600; text-decoration: none; }
.titre-faites { font-size: 13px; font-weight: 700; color: var(--texte-2, #6B5B52); text-transform: uppercase; letter-spacing: .04em; margin: 14px 0 2px; }
</style>
