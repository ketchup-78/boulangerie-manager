import { monter, preparerEntete } from '@/lib/base.js';
import { demanderProfil } from '@/lib/profil.js';
import EscaleAdmin from './EscaleAdmin.vue';

// Page réservée au chef et à Mathieu : les autres voient seulement le message « réservée »
preparerEntete();
demanderProfil().then((profil) => {
  if (profil.role !== 'chef' && (profil.nom || '').trim().toLowerCase() !== 'mathieu') { document.getElementById('verrou').style.display = 'block'; return; }
  monter(EscaleAdmin, { profil });
});
