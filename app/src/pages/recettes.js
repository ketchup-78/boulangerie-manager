import { demarrerPage, parametre } from '@/lib/base.js';
import Recettes from './Recettes.vue';

// Atelier depuis l'adresse : recettes.html?atelier=patisserie (boulangerie par défaut)
const atelier = parametre('atelier') === 'patisserie' ? 'patisserie' : 'boulangerie';
document.getElementById('titre-page').textContent = atelier === 'patisserie' ? 'Recettes — Pâtisserie' : 'Recettes — Boulangerie';

demarrerPage(Recettes, atelier);
