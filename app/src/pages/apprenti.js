// Page de l'apprenti : ses tâches, les recettes, la traçabilité.
// Un profil qui n'est pas apprenti est renvoyé à l'accueil (comme avant).
import { monter, preparerEntete } from '@/lib/base.js';
import { demanderProfil, estApprenti } from '@/lib/profil.js';
import Apprenti from './Apprenti.vue';

preparerEntete();
demanderProfil('boulangerie').then((profil) => {
  if (!estApprenti(profil)) { location.href = 'index.html'; return; }
  monter(Apprenti, { profil });
});
