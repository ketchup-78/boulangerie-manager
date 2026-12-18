// Page de l'apprenti : ses tâches, les recettes, la traçabilité.
// Un profil qui n'est pas apprenti est renvoyé à l'accueil (comme avant).
import { createApp } from 'vue';
import '@/lib/base.js';
import Apprenti from './Apprenti.vue';

window.initProfil((profil) => {
  window.profilActuel = profil;
  if (!window.estApprenti(profil)) { location.href = 'index.html'; return; }
  const app = createApp(Apprenti, { profil });
  app.config.globalProperties.window = window;
  app.mount('#app');
}, 'boulangerie');
