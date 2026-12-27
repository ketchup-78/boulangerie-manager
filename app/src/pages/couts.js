import { monter, preparerEntete } from '@/lib/base.js';
import { demanderProfil } from '@/lib/profil.js';
import Couts from './Couts.vue';

// Page réservée à Hugo : les autres voient seulement le message « réservée »
preparerEntete();
demanderProfil().then((profil) => {
  if ((profil.nom || '').trim().toLowerCase() !== 'hugo') { document.getElementById('verrou').style.display = 'block'; return; }
  monter(Couts, { profil, atelier: undefined });
});
