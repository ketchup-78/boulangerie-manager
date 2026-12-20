import { demarrerPage } from '@/lib/base.js';
import Congelateur from './Congelateur.vue';

// Après 5 minutes sans toucher l'écran : retour à l'accueil (au lieu d'effacer le profil)
// Pas de filtre de service : Maxence, Mathieu et le chef viennent de tablettes différentes
demarrerPage(Congelateur, undefined, { retourAccueil: true });
