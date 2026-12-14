// Empêche de zoomer sur le site (pincer, double toucher, zoom auto sur les champs)
(function () {
  const bloquer = (e) => e.preventDefault();
  document.addEventListener('gesturestart', bloquer, { passive: false });
  document.addEventListener('gesturechange', bloquer, { passive: false });
  document.addEventListener('gestureend', bloquer, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let dernier = 0;
  document.addEventListener('touchend', (e) => {
    const t = Date.now();
    if (t - dernier < 300 && !e.target.closest('input, textarea, select')) e.preventDefault();
    dernier = t;
  }, { passive: false });
  const s = document.createElement('style');
  s.textContent = 'html{touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%;}';
  document.head.appendChild(s);
})();
