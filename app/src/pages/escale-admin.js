import { createApp } from 'vue';
import '@/lib/base.js';
import EscaleAdmin from './EscaleAdmin.vue';

// Page réservée au chef et à Mathieu : les autres voient seulement le message « réservée »
window.initProfil((profil) => {
  if (profil.role !== 'chef' && (profil.nom || '').trim().toLowerCase() !== 'mathieu') { document.getElementById('verrou').style.display = 'block'; return; }
  const app = createApp(EscaleAdmin, { profil });
  app.config.globalProperties.window = window;
  app.mount('#app');
});
