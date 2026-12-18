// Mode clair / sombre, choisi sur chaque appareil (bouton sur l'accueil).
// Chargé tout en haut de chaque page pour éviter un flash blanc au chargement.
(function () {
  const CLE = 'bm_apparence';
  function appliquer(mode) {
    const sombre = mode === 'sombre';
    document.documentElement.dataset.theme = sombre ? 'sombre' : 'clair';
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
    meta.content = sombre ? '#0B0807' : '#241A14';
  }
  let mode = 'clair';
  try { mode = localStorage.getItem(CLE) || 'clair'; } catch (e) { /* stockage indisponible : mode clair */ }
  appliquer(mode);
  window.apparence = () => document.documentElement.dataset.theme;
  window.changerApparence = (nouveau) => {
    try { localStorage.setItem(CLE, nouveau); } catch (e) { /* tant pis, le choix ne sera pas gardé */ }
    appliquer(nouveau);
  };
})();
