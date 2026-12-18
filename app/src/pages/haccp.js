import { demarrerPage, parametre } from '@/lib/base.js';
import Haccp from './Haccp.vue';

// ?atelier=patisserie → bibliothèque de la pâtisserie, sinon celle de la boulangerie
demarrerPage(Haccp, parametre('atelier') === 'patisserie' ? 'patisserie' : 'boulangerie');
