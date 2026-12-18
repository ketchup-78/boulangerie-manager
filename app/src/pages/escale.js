// Page client : pas de profil employé, pas de base.js (ses styles communs changeraient l'apparence de la page)
import { createApp } from 'vue';
import CommandeClient from './CommandeClient.vue';

const app = createApp(CommandeClient, { boutique: 'escale' });
app.config.globalProperties.window = window; // pour <Icone>
app.mount('#app');
