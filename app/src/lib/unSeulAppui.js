// Évite les doublons quand on appuie deux fois vite sur « Enregistrer » / « Valider » :
// tant que l'enregistrement est en cours, les appuis suivants sont ignorés.
export function unSeulAppui(fn) {
  let enCours = false;
  return async function (...args) {
    if (enCours) return;
    enCours = true;
    try { return await fn.apply(this, args); } finally { enCours = false; }
  };
}
