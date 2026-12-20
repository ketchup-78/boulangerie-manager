// Accueil : choix du poste de la tablette. Pas de profil demandé sur cette page (comme avant).
import { monter, preparerEntete } from '@/lib/base.js';
import Accueil from './Accueil.vue';

preparerEntete();
monter(Accueil);
