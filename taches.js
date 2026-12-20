// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// ============================================================
// Tâches partagées (page labo + page apprenti)
// - les tâches à faire restent tant qu'elles ne sont pas cochées
// - une tâche cochée reste en vert jusqu'à minuit (on peut la décocher)
// - une tâche peut être liée à une recette (avec une quantité lue dans le texte)
// ============================================================

let recettesTaches = [];

function echapTache(t) { return String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function sansAccentTache(t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

async function chargerRecettesTaches(atelier) {
  const { data } = await supabaseClient.from('recettes').select('id, nom, atelier').eq('atelier', atelier);
  recettesTaches = data || [];
}

// Mots d'un texte, sans accents, sans pluriel (« Baguettes » = « baguette »)
function motsTache(texte) {
  return sansAccentTache(texte).replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .filter(Boolean).map(m => (m.length > 3 && /[sx]$/.test(m)) ? m.slice(0, -1) : m);
}
// Mots qu'on n'a pas besoin d'écrire : « Complet » trouve « Pain complet »,
// « Graines » trouve « Tradition graines », « Pavé avoine » trouve « Pavé d'avoine »
const MOTS_FACULTATIFS = new Set(['pain', 'tradition', 'de', 'd', 'du', 'des', 'la', 'le', 'l', 'au', 'aux', 'a', 'et', 'en']);
function motsRecette(nom) {
  const tous = motsTache(nom);
  const utiles = tous.filter(m => !MOTS_FACULTATIFS.has(m));
  return utiles.length ? utiles : tous;
}

// Recettes dont le nom apparaît dans le texte. Si « Tradition » et « Tradition graines »
// correspondent toutes les deux, on garde la plus précise.
function recettesDansTexte(texte) {
  const t = new Set(motsTache(texte));
  const trouvees = recettesTaches
    .map(r => ({ r, mots: motsRecette(r.nom), tous: motsTache(r.nom) }))
    .filter(x => x.mots.length && x.mots.every(m => t.has(m)));
  return trouvees
    .filter(x => !trouvees.some(y => y !== x && y.tous.length > x.tous.length && x.tous.every(m => y.tous.includes(m))))
    .map(x => x.r)
    .sort((a, b) => b.nom.length - a.nom.length);
}

// « 10 kg », « 4 bacs », « 20 pains » → { q: 10, u: 'kg' }
function quantiteDansTexte(texte) {
  const m = String(texte).match(/(\d+(?:[.,]\d+)?)\s*(kg|kilos?|bacs?|pains?)\b/i);
  if (!m) return null;
  const u = m[2].toLowerCase();
  return { q: m[1].replace(',', '.'), u: u.startsWith('k') ? 'kg' : u.startsWith('b') ? 'bacs' : 'pains' };
}

function lienRecetteTache(t) {
  if (!t.recette_id) return '';
  const r = recettesTaches.find(x => x.id === t.recette_id);
  const qte = quantiteDansTexte(t.description);
  let url = 'recettes.html?atelier=' + encodeURIComponent((r && r.atelier) || 'boulangerie') + '&ouvrir=' + t.recette_id;
  if (qte) url += '&q=' + qte.q + '&u=' + qte.u;
  return `<a class="btn-recette-tache" href="${url}" onclick="event.stopPropagation()">Recette${r ? ' · ' + echapTache(r.nom) : ''}</a>`;
}

const STYLE_TACHES = `
  .tache{display:flex; align-items:center; gap:14px; padding:12px 0; border-top:1px solid var(--bordure, #F0E9E0);}
  .tache:first-child{border-top:none;}
  .tache .coche{flex:none; width:44px; height:44px; border-radius:50%; border:2px solid var(--bordure, #D8CCBF); background:var(--surface, #fff); display:flex; align-items:center; justify-content:center; padding:0; cursor:pointer; transition:background .2s, border-color .2s;}
  .tache .coche svg{opacity:0; transition:opacity .2s;}
  .tache .txt{flex:1; min-width:0; font-size:17px; line-height:1.3;}
  .tache .txt small{display:block; font-size:13px; color:var(--texte-2, #6B5B52); margin-top:2px;}
  .tache.faite{background:var(--vert-clair, #E6F4E7); border-radius:14px; padding:12px 10px; margin:6px 0; border-top:none;}
  .tache.faite + .tache.faite{margin-top:0;}
  .tache.faite .coche{background:#2E7D32; border-color:#2E7D32;}
  .tache.faite .coche svg{opacity:1;}
  .tache.faite .txt{color:var(--vert-texte, #1B5E20);}
  .btn-recette-tache{display:inline-flex; align-items:center; min-height:36px; margin-top:6px; padding:0 14px; border-radius:99px; background:var(--rose-clair, #FBE4F0); color:var(--accent-texte, #A8135E); font-size:14px; font-weight:600; text-decoration:none;}
  .titre-faites{font-size:13px; font-weight:700; color:var(--texte-2, #6B5B52); text-transform:uppercase; letter-spacing:.04em; margin:14px 0 2px;}
  .suggestion-recette{display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin:8px 0 0; font-size:14px; color:var(--texte-2, #6B5B52);}
  .suggestion-recette button{min-height:40px; border-radius:99px; border:1.5px solid var(--bordure, #E2D8CD); background:var(--surface, #fff); padding:0 14px; font-size:14px; font-weight:600; color:var(--texte, #241A14); font-family:inherit;}
  .suggestion-recette button.on{border-color:#D81B7B; background:var(--rose-clair, #FBE4F0); color:var(--accent-texte, #A8135E);}
`;
(function () { const s = document.createElement('style'); s.textContent = STYLE_TACHES; document.head.appendChild(s); })();

const COCHE_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

// options : { atelier, pour: nom de l'apprenti (ses tâches + celles de personne) ou null (toutes), vide }
async function afficherTaches(conteneur, options) {
  // Recharge les recettes à chaque fois : une recette ajoutée depuis l'ouverture de la page est connue
  await chargerRecettesTaches(options.atelier);
  const aujourdhui = dateLocale();
  const debutJour = new Date(); debutJour.setHours(0, 0, 0, 0);
  let req = supabaseClient.from('taches').select('*').eq('atelier', options.atelier)
    .or(`and(fait.eq.false,date_tache.lte.${aujourdhui}),and(fait.eq.true,termine_a.gte.${debutJour.toISOString()})`)
    .order('created_at', { ascending: true });
  const { data: brut, error } = await req;
  if (error) { conteneur.innerHTML = `<p class="empty">Erreur : ${echapTache(error.message)}</p>`; return; }
  const data = (brut || []).filter(t => !options.pour || !t.assigne_a || t.assigne_a === options.pour);
  const aFaire = data.filter(t => !t.fait), faites = data.filter(t => t.fait);
  if (!aFaire.length && !faites.length) { conteneur.innerHTML = `<p class="empty">${options.vide || 'Aucune tâche pour le moment.'}</p>`; return; }
  const ligne = t => `
    <div class="tache ${t.fait ? 'faite' : ''}">
      <button class="coche" onclick="cocherTache('${t.id}', ${!t.fait})" aria-label="${t.fait ? 'Décocher' : 'Marquer comme faite'}">${COCHE_SVG}</button>
      <div class="txt">${echapTache(t.description)}
        ${!options.pour && t.assigne_a ? `<small>Assignée à ${echapTache(t.assigne_a)}</small>` : ''}
        ${t.fait && t.termine_a ? `<small>Faite à ${new Date(t.termine_a).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</small>` : ''}
        ${!t.fait && t.date_tache && t.date_tache < aujourdhui ? `<small>Depuis le ${t.date_tache.split('-').reverse().slice(0, 2).join('/')}</small>` : ''}
        ${lienRecetteTache(t)}
      </div>
    </div>`;
  conteneur.innerHTML = (aFaire.length ? aFaire.map(ligne).join('') : '<p class="empty">Tout est fait pour aujourd\'hui.</p>')
    + (faites.length ? '<div class="titre-faites">Fait aujourd\'hui</div>' + faites.map(ligne).join('') : '');
}

async function cocherTache(id, fait) {
  const { error } = await supabaseClient.from('taches')
    .update({ fait, termine_a: fait ? new Date().toISOString() : null })
    .eq('id', id);
  if (error) { alert('Erreur : ' + error.message); return; }
  if (window.rechargerTaches) window.rechargerTaches();
}

// ---------- Suggestion de recette pendant l'écriture (chef) ----------
let recetteChoisieTache = null, recetteRefuseeTache = false;
function majSuggestionRecette() {
  const zone = document.getElementById('suggestion-recette');
  if (!zone) return;
  const texte = document.getElementById('description-tache').value;
  const trouvees = recettesDansTexte(texte);
  if (recetteChoisieTache && !trouvees.some(r => r.id === recetteChoisieTache)) recetteChoisieTache = null;
  if (!trouvees.length) { zone.innerHTML = ''; recetteChoisieTache = null; recetteRefuseeTache = false; return; }
  if (!recetteChoisieTache && !recetteRefuseeTache && trouvees.length === 1) recetteChoisieTache = trouvees[0].id;
  const qte = quantiteDansTexte(texte);
  zone.innerHTML = 'Recette liée :' + trouvees.map(r => `<button type="button" class="${r.id === recetteChoisieTache ? 'on' : ''}" onclick="choisirRecetteTache('${r.id}')">${echapTache(r.nom)}</button>`).join('')
    + `<button type="button" class="${!recetteChoisieTache ? 'on' : ''}" onclick="choisirRecetteTache(null)">Aucune</button>`
    + (qte && recetteChoisieTache ? `<span>· s'ouvrira pour ${qte.q.replace('.', ',')} ${qte.u}</span>` : '');
}
// La liste se recharge toute seule quand on rallume l'écran ou revient sur la page,
// et chaque minute (au cas où la connexion en direct a été coupée par la mise en veille)
function rechargerSiVisible() { if (!document.hidden && window.rechargerTaches) window.rechargerTaches(); }
document.addEventListener('visibilitychange', rechargerSiVisible);
window.addEventListener('pageshow', (e) => { if (e.persisted) rechargerSiVisible(); });
window.addEventListener('online', rechargerSiVisible);
setInterval(rechargerSiVisible, 60000);

function choisirRecetteTache(id) { recetteChoisieTache = id; recetteRefuseeTache = !id; majSuggestionRecette(); }
function reinitialiserSuggestionRecette() { recetteChoisieTache = null; recetteRefuseeTache = false; majSuggestionRecette(); }
