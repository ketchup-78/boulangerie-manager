import { demarrerPage, parametre } from '@/lib/base.js';
import Labo from './Labo.vue';

const atelier = parametre('atelier') === 'patisserie' ? 'patisserie' : 'boulangerie';

// Titre du bandeau (hors Vue) : theme.js le place sous le bandeau et enlève l'emoji
document.getElementById('titre-page').textContent = atelier === 'patisserie' ? '🧁 Labo — Pâtisserie' : '🍞 Labo — Boulangerie';

// La liste « Qui es-tu ? » ne montre que les personnes de cet atelier
demarrerPage(Labo, atelier);
