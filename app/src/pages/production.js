import { demarrerPage } from '@/lib/base.js';
import Production from './Production.vue';

// Après 5 minutes sans toucher l'écran : retour à l'accueil (et pas « Qui es-tu ? »)
window.INACTIVITE_RETOUR_ACCUEIL = true;

// Pas de filtre de service : on reprend celui de la tablette (comme avant)
demarrerPage(Production);
