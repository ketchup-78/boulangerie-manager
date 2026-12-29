<!-- Écran « Qui es-tu ? » : choix de la personne sur cet appareil (code PIN pour un chef qui en a un) -->
<script setup>
import { ref, nextTick, onMounted } from 'vue';
import { db } from '@/lib/supabase.js';

const props = defineProps({ service: String });
const emit = defineEmits(['choisi']);
// Petit rappel affiché sous la case du code, pour certains profils
const INDICES = { guillaume: 'Code de la carte Métro' };

const employes = ref(null);
const erreur = ref('');
const rester = ref((() => { try { return localStorage.getItem('bm_rester_connecte') === '1'; } catch (e) { return false; } })());
const pinPour = ref(null);
const pin = ref('');
const erreurPin = ref('');
const champPin = ref(null);

onMounted(async () => {
  const { data, error } = await db().from('employes').select('*').order('nom');
  if (error) { erreur.value = error.message; employes.value = []; return; }
  // Un chef n'apparaît que sur la tablette de son propre service
  employes.value = props.service ? (data || []).filter(e => e.service === props.service) : (data || []);
});

function choisir(e) {
  if (e.role === 'chef' && e.code_pin) { pinPour.value = e; pin.value = ''; erreurPin.value = ''; nextTick(() => champPin.value?.focus()); return; }
  emit('choisi', e, rester.value);
}
function validerPin() {
  if (pin.value === pinPour.value.code_pin) { const e = pinPour.value; pinPour.value = null; emit('choisi', e, rester.value); return; }
  erreurPin.value = 'Code incorrect'; pin.value = ''; champPin.value?.focus();
}
</script>

<template>
  <div id="overlay-profil">
    <div v-if="employes && !employes.length" class="vide-profil">
      <p>Impossible de charger la liste des employés.</p>
      <p class="petit">{{ erreur || "Ajoute d'abord des employés dans Supabase (table employes)." }}</p>
    </div>
    <div v-else-if="employes" class="boite-profil">
      <h2>Qui es-tu ?</h2>
      <div class="liste-profils">
        <button v-for="e in employes" :key="e.id" class="btn-profil" :data-id="e.id" @click="choisir(e)">
          <span class="initiale">{{ e.nom.charAt(0).toUpperCase() }}</span>
          <span class="nom-profil">{{ e.nom }}</span>
        </button>
      </div>
      <label class="rester">
        <input id="rester-connecte" v-model="rester" type="checkbox">
        C'est mon téléphone : me garder connecté
      </label>
      <p class="petit">Ne coche pas sur une tablette partagée.</p>
    </div>
  </div>

  <div v-if="pinPour" id="overlay-pin">
    <div class="boite-pin">
      <h2>Code de {{ pinPour.nom }}</h2>
      <input id="saisie-pin" ref="champPin" v-model="pin" type="password" inputmode="numeric" maxlength="6" @keydown.enter="validerPin">
      <p v-if="INDICES[(pinPour.nom || '').trim().toLowerCase()]" class="indice-pin">{{ INDICES[(pinPour.nom || '').trim().toLowerCase()] }}</p>
      <p id="erreur-pin">{{ erreurPin }}</p>
      <button id="btn-valider-pin" @click="validerPin">Valider</button>
      <button id="btn-annuler-pin" @click="pinPour = null">Annuler</button>
    </div>
  </div>
</template>

<style>
#overlay-profil { position: fixed; inset: 0; background: var(--fond, #FAF7F2); display: flex; align-items: center; justify-content: center; z-index: 9999; padding: 20px; }
.vide-profil { text-align: center; max-width: 320px; }
.boite-profil { background: var(--surface, #fff); border-radius: 18px; padding: 28px 20px; max-width: 440px; width: 100%; box-shadow: 0 4px 20px rgba(0,0,0,.1); text-align: center; }
.boite-profil h2, .boite-pin h2 { font-family: 'Fraunces', serif; margin-top: 0; }
.liste-profils { display: flex; flex-wrap: wrap; gap: 12px; justify-content: center; margin-top: 14px; }
.btn-profil { display: flex; flex-direction: column; align-items: center; gap: 10px; width: 118px; padding: 20px 8px; border: none; border-radius: 16px; background: var(--fond, #FAF7F2); cursor: pointer; font-family: inherit; transition: transform .1s ease; }
.btn-profil:active { transform: scale(.94); }
.btn-profil .initiale { width: 56px; height: 56px; border-radius: 50%; background: #D81B7B; color: #fff; display: flex; align-items: center; justify-content: center; font-size: 24px; font-weight: 700; font-family: 'Fraunces', serif; }
.btn-profil .nom-profil { font-size: 16px; font-weight: 600; color: var(--texte, #241A14); }
.rester { display: flex; align-items: center; justify-content: center; gap: 10px; margin-top: 20px; font-size: 15px; color: var(--texte, #241A14); cursor: pointer; }
.rester input { width: 22px; height: 22px; accent-color: #D81B7B; }
.petit { margin: 6px 0 0; font-size: 12px; color: var(--texte-2, #6B5B52); }
.vide-profil .petit { font-size: 14px; }
#overlay-pin { position: fixed; inset: 0; background: rgba(36,26,20,.7); display: flex; align-items: center; justify-content: center; z-index: 10001; padding: 20px; }
.boite-pin { background: var(--surface, #fff); border-radius: 18px; padding: 28px; max-width: 320px; width: 100%; text-align: center; }
.indice-pin { margin: 8px 0 0; text-align: center; font-size: 15px; color: var(--texte-2, #6B5B52); }
#saisie-pin { width: 100%; padding: 14px; border-radius: 10px; border: 1px solid var(--bordure, #ddd); font-size: 22px; text-align: center; letter-spacing: 6px; }
#erreur-pin { color: var(--rouge-texte, #B00020); font-size: 13px; height: 16px; margin: 8px 0 0; }
#btn-valider-pin { width: 100%; border: none; background: #D81B7B; color: #fff; padding: 14px; border-radius: 12px; font-size: 16px; font-weight: 600; margin-top: 10px; }
#btn-annuler-pin { width: 100%; border: none; background: none; color: var(--texte-2, #999); padding: 10px; margin-top: 4px; }
</style>
