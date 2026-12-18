import { demarrerPage, parametre } from '@/lib/base.js';
import Temperatures from './Temperatures.vue';

demarrerPage(Temperatures, parametre('atelier') === 'patisserie' ? 'patisserie' : 'boulangerie');
