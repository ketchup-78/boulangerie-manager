<!-- Page de l'apprenti : tâches du jour (cases vertes de taches.js), liens vers les recettes et la traçabilité -->
<script setup>
import { ref, onMounted } from 'vue';
import { db, jourLong } from '@/lib/base.js';

const props = defineProps({ profil: Object });
const zoneTaches = ref(null);
const compte = ref('');

// La liste est dessinée par afficherTaches() de taches.js (partagé avec le labo) :
// tâches de l'apprenti + tâches sans personne assignée, cochables
async function chargerMesTaches() {
  const zone = zoneTaches.value;
  await window.afficherTaches(zone, { atelier: 'boulangerie', pour: props.profil.nom, vide: 'Pas de tâche pour le moment.' });
  iconiserEmojis(zone);
  const reste = zone.querySelectorAll('.tache:not(.faite)').length, faites = zone.querySelectorAll('.tache.faite').length;
  compte.value = (reste + faites) ? faites + ' / ' + (reste + faites) + ' faites' : '';
}

// Emojis tapés dans une tâche : remplacés par une icône (theme.js ne passe plus dans les zones Vue)
function iconiserEmojis(zone) {
  const marcheur = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT);
  const textes = [];
  while (marcheur.nextNode()) if (/\p{Extended_Pictographic}/u.test(marcheur.currentNode.nodeValue)) textes.push(marcheur.currentNode);
  textes.forEach(t => {
    const span = document.createElement('span');
    span.innerHTML = t.nodeValue.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
      .replace(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*\uFE0F?/gu,
        e => '<span class="ico-txt" aria-hidden="true">' + window.iconeSvg(e) + '</span>');
    t.replaceWith(...span.childNodes);
  });
}

onMounted(async () => {
  window.rechargerTaches = chargerMesTaches; // appelé par taches.js après un clic sur une case, au retour sur la page…
  document.getElementById('bonjour').textContent = 'Bonjour ' + (props.profil.nom || '').split(' ')[0];
  await window.chargerRecettesTaches('boulangerie');
  chargerMesTaches();
  db().channel('taches-apprenti').on('postgres_changes', { event: '*', schema: 'public', table: 'taches' }, chargerMesTaches).subscribe();
});
</script>

<template>
  <p class="date">{{ jourLong() }}</p>

  <div class="card">
    <h2>Tâches du jour <small>{{ compte }}</small></h2>
    <div id="liste-taches" ref="zoneTaches"><p class="empty">Chargement...</p></div>
  </div>

  <a class="lien" href="recettes.html?atelier=boulangerie">
    <span class="ico"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h11a4 4 0 0 1 4 4v10H8a4 4 0 0 1-4-4z"/><path d="M8 9h7"/></svg></span>
    <span class="t">Recettes<small>Quantités et méthode</small></span><span class="fl">›</span>
  </a>
  <a class="lien" href="reception.html">
    <span class="ico"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/></svg></span>
    <span class="t">Traçabilité<small>Étiquettes, lots et DLC</small></span><span class="fl">›</span>
  </a>
</template>

<style>
/* !important : cette page n'a jamais suivi responsive.css (largeur et marges fixes, même sur tablette) */
main { padding: 20px 20px 60px !important; max-width: 620px !important; margin: auto; }
.date { color: var(--texte-2, #6B5B52); margin: -6px 4px 18px; font-size: 15px; }
.card { background: var(--surface, #fff); padding: 8px 20px 14px; margin-bottom: 14px; box-shadow: 0 1px 3px rgba(42,29,24,.07); }
.card h2 { font-family: 'Fraunces', serif; font-size: 21px; margin: 14px 0 6px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.card h2 small { font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600; color: var(--texte-2, #6B5B52); }
.empty { color: var(--texte-2, #8a7d74); font-size: 15px; padding: 8px 0; opacity: 1; }
.lien { display: flex; align-items: center; gap: 16px; min-height: 72px; background: var(--surface, #fff); border-radius: 20px; padding: 0 20px; margin-bottom: 12px; text-decoration: none; color: inherit; box-shadow: 0 1px 3px rgba(42,29,24,.07); }
.lien:active { transform: scale(.99); }
.lien .ico { width: 44px; height: 44px; border-radius: 12px; background: var(--rose-clair, #FBE4F0); color: var(--accent-dark); display: flex; align-items: center; justify-content: center; flex: none; }
.lien .t { flex: 1; font-size: 18px; font-weight: 600; }
.lien .t small { display: block; font-size: 13px; font-weight: 500; color: var(--texte-2, #6B5B52); margin-top: 2px; }
.lien .fl { font-size: 24px; color: var(--texte-2, #6B5B52); }
</style>
