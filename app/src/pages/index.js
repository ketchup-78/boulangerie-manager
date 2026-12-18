// Accueil : choix du poste de la tablette. Pas de profil demandé sur cette page
// (comme avant : l'accueil n'appelle pas initProfil).
import { createApp } from 'vue';
import '@/lib/base.js';
import Accueil from './Accueil.vue';

const app = createApp(Accueil);
app.config.globalProperties.window = window; // pour <Icone>
app.mount('#app');
