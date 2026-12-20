import { monter, preparerEntete } from '@/lib/base.js';
import { demanderProfil } from '@/lib/profil.js';
import CasinoAdmin from './CasinoAdmin.vue';

// Page réservée au chef et à Mathieu : les autres voient seulement le message « réservée »
preparerEntete();
demanderProfil().then((profil) => {
  const estChef = profil.role === 'chef';
  const estMathieu = (profil.nom || '').trim().toLowerCase() === 'mathieu';
  if (!estChef && !estMathieu) { document.getElementById('verrou').style.display = 'block'; return; }
  monter(CasinoAdmin, { profil });
});
