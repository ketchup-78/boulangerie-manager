// Tâches partagées (page labo + page apprenti)
// - les tâches à faire restent tant qu'elles ne sont pas cochées
// - une tâche cochée reste en vert jusqu'à minuit (on peut la décocher)
// - une tâche peut être liée à une recette (avec une quantité lue dans le texte : « 10 kg », « 4 bacs », « 20 pains »)
import { db, dateLocale, sansAccent } from '@/lib/base.js';
import { produitDeRecette, ajouterALaFiche } from '@/lib/produits.js';

// Recettes de l'atelier (rechargées à chaque affichage : une recette ajoutée entre-temps est connue)
let recettes = [];
export async function chargerRecettes(atelier) {
  const { data } = await db().from('recettes').select('id, nom, atelier').eq('atelier', atelier).eq('prive', false);
  recettes = data || [];
  return recettes;
}

// Mots d'un texte, sans accents, sans pluriel (« Baguettes » = « baguette »)
function mots(texte) {
  return sansAccent(texte).replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
    .filter(Boolean).map(m => (m.length > 3 && /[sx]$/.test(m)) ? m.slice(0, -1) : m);
}
// Mots qu'on n'a pas besoin d'écrire : « Complet » trouve « Pain complet », « Graines » trouve « Tradition graines »
const MOTS_FACULTATIFS = new Set(['pain', 'tradition', 'de', 'd', 'du', 'des', 'la', 'le', 'l', 'au', 'aux', 'a', 'et', 'en']);
function motsRecette(nom) {
  const tous = mots(nom);
  const utiles = tous.filter(m => !MOTS_FACULTATIFS.has(m));
  return utiles.length ? utiles : tous;
}

// Recettes dont le nom apparaît dans le texte (si « Tradition » et « Tradition graines » vont, on garde la plus précise)
export function recettesDansTexte(texte) {
  const t = new Set(mots(texte));
  const trouvees = recettes
    .map(r => ({ r, mots: motsRecette(r.nom), tous: mots(r.nom) }))
    .filter(x => x.mots.length && x.mots.every(m => t.has(m)));
  return trouvees
    .filter(x => !trouvees.some(y => y !== x && y.tous.length > x.tous.length && x.tous.every(m => y.tous.includes(m))))
    .map(x => x.r)
    .sort((a, b) => b.nom.length - a.nom.length);
}

// « 10 kg », « 4 bacs », « 20 pains » → { q: '10', u: 'kg' }
export function quantiteDansTexte(texte) {
  const m = String(texte).match(/(\d+(?:[.,]\d+)?)\s*(kg|kilos?|bacs?|pains?|pots?)\b/i);
  if (!m) return null;
  const u = m[2].toLowerCase();
  return { q: m[1].replace(',', '.'), u: u.startsWith('k') ? 'kg' : u.startsWith('b') ? 'bacs' : u.startsWith('po') ? 'pots' : 'pains' };
}

// Lien vers la recette d'une tâche, ouverte à la bonne quantité
export function lienRecette(t) {
  if (!t.recette_id) return null;
  const r = recettes.find(x => x.id === t.recette_id);
  const qte = quantiteDansTexte(t.description);
  let url = 'recettes.html?atelier=' + encodeURIComponent((r && r.atelier) || 'boulangerie') + '&ouvrir=' + t.recette_id;
  if (qte) url += '&q=' + qte.q + '&u=' + qte.u;
  return { url, nom: r ? r.nom : null };
}

// Tâches à afficher : pas faites (jusqu'à aujourd'hui) + faites aujourd'hui.
// pour : nom de l'apprenti (ses tâches + celles de personne) ou rien (toutes)
export async function chargerTaches(atelier, pour) {
  await chargerRecettes(atelier);
  const aujourdhui = dateLocale();
  const debutJour = new Date(); debutJour.setHours(0, 0, 0, 0);
  const { data, error } = await db().from('taches').select('*').eq('atelier', atelier)
    .or(`and(fait.eq.false,date_tache.lte.${aujourdhui}),and(fait.eq.true,termine_a.gte.${debutJour.toISOString()})`)
    .order('created_at', { ascending: true });
  if (error) throw error;
  const liste = (data || []).filter(t => !pour || !t.assigne_a || t.assigne_a === pour);
  return { aFaire: liste.filter(t => !t.fait), faites: liste.filter(t => t.fait) };
}

// Cocher / décocher une tâche.
// Pain spécial de la boulangerie avec des kilos de farine (« Pavé d'avoine 3,91 kg de farine (16 pains) ») :
// cochée, la quantité s'ajoute à la fiche de production du jour ; décochée, elle est retirée.
export async function cocherTache(t, fait) {
  const res = await db().from('taches').update({ fait, termine_a: fait ? new Date().toISOString() : null }).eq('id', t.id);
  if (res.error) return res;
  const r = t.recette_id && t.atelier === 'boulangerie' ? recettes.find(x => x.id === t.recette_id) : null;
  const produit = r && produitDeRecette(r.nom);
  const qte = quantiteDansTexte(t.description);
  if (!produit || !qte || qte.u !== 'kg' || /kg\s*de\s*p[âa]te/i.test(t.description)) return res;
  const kg = parseFloat(qte.q);
  const fiche = await ajouterALaFiche(produit, fait ? kg : -kg);
  const pieces = (String(t.description).match(/\((\d+(?:[.,]\d+)?)\s*pains?\)/i) || [])[1];
  return { error: null, fiche: { produit: produit.nom, kg, pieces, ajoute: fait, erreur: fiche.error } };
}
