import { demarrerPage } from '@/lib/base.js';
import Congelateur from './Congelateur.vue';

// Après 5 minutes sans toucher l'écran : retour à l'accueil (au lieu d'effacer le profil)
window.INACTIVITE_RETOUR_ACCUEIL = true;
// Pas de filtre de service : Maxence, Mathieu et le chef viennent de tablettes différentes
demarrerPage(Congelateur);
