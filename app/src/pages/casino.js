// Page client : pas de profil employé, pas de base.js (ses styles communs changeraient l'apparence de la page)
import { createApp } from 'vue';
import '@/lib/notif.js';
import '@/lib/sans-zoom.js';
import CommandeClient from './CommandeClient.vue';

createApp(CommandeClient, { boutique: 'casino' }).mount('#app');
