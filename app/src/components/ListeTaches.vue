<!-- Liste des tâches (labo et apprenti) : cases rondes, vert jusqu'à minuit une fois faites, lien vers la recette.
     Se recharge seule au retour sur la page, au retour du réseau et chaque minute. -->
<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { dateLocale } from '@/lib/base.js';
import { chargerTaches, cocherTache, lienRecette } from '@/lib/taches.js';
import { toastErreur } from '@/lib/notif.js';
import Icone from '@/components/Icone.vue';

const props = defineProps({ atelier: String, pour: String, vide: { type: String, default: 'Aucune tâche pour le moment.' } });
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

async function cocher(t) {
  const { error } = await cocherTache(t.id, !t.fait);
  if (error) { toastErreur('Erreur : ' + error.message); return; }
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
        <div v-for="t in groupe" :key="t.id" class="tache" :class="{ faite: t.fait }">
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
      </template>
    </template>
  </div>
</template>

<style>
.tache { display: flex; align-items: center; gap: 14px; padding: 12px 0; border-top: 1px solid var(--bordure, #F0E9E0); }
.tache:first-child { border-top: none; }
.tache .coche { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--bordure, #D8CCBF); background: var(--surface, #fff); display: flex; align-items: center; justify-content: center; padding: 0; cursor: pointer; transition: background .2s, border-color .2s; }
.tache .coche svg { opacity: 0; transition: opacity .2s; }
.tache .txt { flex: 1; min-width: 0; font-size: 17px; line-height: 1.3; }
.tache .txt small { display: block; font-size: 13px; color: var(--texte-2, #6B5B52); margin-top: 2px; }
.tache.faite { background: var(--vert-clair, #E6F4E7); border-radius: 14px; padding: 12px 10px; margin: 6px 0; border-top: none; }
.tache.faite + .tache.faite { margin-top: 0; }
.tache.faite .coche { background: #2E7D32; border-color: #2E7D32; }
.tache.faite .coche svg { opacity: 1; }
.tache.faite .txt { color: var(--vert-texte, #1B5E20); }
.btn-recette-tache { display: inline-flex; align-items: center; min-height: 36px; margin-top: 6px; padding: 0 14px; border-radius: 99px; background: var(--rose-clair, #FBE4F0); color: var(--accent-texte, #A8135E); font-size: 14px; font-weight: 600; text-decoration: none; }
.titre-faites { font-size: 13px; font-weight: 700; color: var(--texte-2, #6B5B52); text-transform: uppercase; letter-spacing: .04em; margin: 14px 0 2px; }
</style>
