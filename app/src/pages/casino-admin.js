import { createApp } from 'vue';
import '@/lib/base.js';
import CasinoAdmin from './CasinoAdmin.vue';

// Page réservée au chef et à Mathieu : les autres voient seulement le message « réservée »
window.initProfil((profil) => {
  const estChef = profil.role === 'chef';
  const estMathieu = (profil.nom || '').trim().toLowerCase() === 'mathieu';
  if (!estChef && !estMathieu) { document.getElementById('verrou').style.display = 'block'; return; }
  const app = createApp(CasinoAdmin, { profil });
  app.config.globalProperties.window = window;
  app.mount('#app');
});
