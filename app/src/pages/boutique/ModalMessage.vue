<!-- Fenêtre « Message pour le labo » : un petit mot affiché au labo pâtisserie ou boulangerie -->
<script setup>
import { avertir } from '@/lib/notif.js';
import { getProfil } from '@/lib/profil.js';
import { unSeulAppui } from '@/lib/unSeulAppui.js';
import { ref } from 'vue';
import { db } from '@/lib/base.js';
import Icone from '@/components/Icone.vue';

const emit = defineEmits(['fermer']);
const atelier = ref('patisserie');
const message = ref('');

const envoyerMessage = unSeulAppui(async function() {
  const texte = message.value.trim();
  const auteur = getProfil() ? getProfil().nom : null;
  if (!texte) { avertir('Merci d\'écrire un message.'); return; }

  const { error } = await db().from('messages_jour').insert([{ atelier: atelier.value, message: texte, auteur }]);
  if (error) { avertir('Erreur : ' + error.message); return; }
  emit('fermer');
});
</script>

<template>
  <Teleport to="body">
    <div id="overlay-message" style="position:fixed;inset:0;background:rgba(36,26,20,.6);display:flex;align-items:center;justify-content:center;z-index:9998;padding:20px;">
      <div style="background:var(--surface, #fff);border-radius:18px;padding:24px;max-width:380px;width:100%;">
        <h2 style="font-family:'Fraunces',serif;margin-top:0;"><Icone e="💬" /> Message pour le labo</h2>
        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Concerne</label>
        <select id="atelier-message" v-model="atelier" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">
          <option value="patisserie">Pâtisserie</option>
          <option value="boulangerie">Boulangerie</option>
        </select>
        <label style="display:block;font-size:13px;opacity:.7;margin:10px 0 4px;">Message</label>
        <input id="texte-message" v-model="message" :placeholder="atelier === 'patisserie' ? 'ex: Plus de chouquettes aujourd\'hui' : 'ex: Moins de pains spéciaux aujourd\'hui'" style="width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:15px;">
        <button class="primary" @click="envoyerMessage">Envoyer</button>
        <button style="width:100%;border:none;background:none;color:var(--texte-2, #999);padding:10px;margin-top:6px;font-size:14px;" @click="emit('fermer')">Annuler</button>
      </div>
    </div>
  </Teleport>
</template>
