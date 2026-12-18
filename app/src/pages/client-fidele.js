import { demarrerPage, parametre } from '@/lib/base.js';
import ClientFidele from './ClientFidele.vue';

// Titre selon l'atelier (?atelier=…) ou la page L'Escale (?client=escale)
const TITRES_PAGE = { boulangerie: '📒 Casino Shop', vente: '🐭 Clients réguliers', patisserie: '👤 Clients réguliers' };
const atelier = parametre('atelier');
const titre = document.getElementById('titre-page');
if (atelier && TITRES_PAGE[atelier]) titre.textContent = TITRES_PAGE[atelier];
if (parametre('client') === 'escale') titre.textContent = "📒 L'Escale";

// Comme avant : profil demandé sans filtre de service (initProfil reprend ?atelier lui-même)
demarrerPage(ClientFidele);
