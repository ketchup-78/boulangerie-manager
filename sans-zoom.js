// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// Empêche de zoomer sur le site (pincer, double toucher, zoom auto sur les champs)
(function () {
  const bloquer = (e) => e.preventDefault();
  document.addEventListener('gesturestart', bloquer, { passive: false });
  document.addEventListener('gesturechange', bloquer, { passive: false });
  document.addEventListener('gestureend', bloquer, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // Le double toucher est bloqué par « touch-action » (sans gêner les touches rapides sur les boutons)
  const s = document.createElement('style');
  s.textContent = 'html{touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%;}';
  document.head.appendChild(s);
})();
