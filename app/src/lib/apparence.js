// Mode clair / sombre de cet appareil (le petit script apparence.js dans <head> l'applique avant l'affichage)
const CLE = 'bm_apparence';
export const apparence = () => document.documentElement.dataset.theme || 'clair';
export function changerApparence(mode) {
  try { localStorage.setItem(CLE, mode); } catch (e) { /* le choix ne sera pas gardé */ }
  document.documentElement.dataset.theme = mode === 'sombre' ? 'sombre' : 'clair';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = mode === 'sombre' ? '#0B0807' : '#241A14';
}
