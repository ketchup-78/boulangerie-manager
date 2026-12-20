// Empêche de zoomer sur le site (pincer, double toucher, zoom auto sur les champs)
const bloquer = (e) => e.preventDefault();
['gesturestart', 'gesturechange', 'gestureend'].forEach(evt => document.addEventListener(evt, bloquer, { passive: false }));
document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
// Le double toucher est bloqué par « touch-action » (sans gêner les touches rapides sur les boutons)
document.documentElement.style.touchAction = 'manipulation';
document.documentElement.style.webkitTextSizeAdjust = '100%';
document.documentElement.style.textSizeAdjust = '100%';
