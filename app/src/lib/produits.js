// Produits de la fiche de production (boulangerie)
// unite « kg » = kilos de farine ; « pièce » = nombre de pains
import { db, dateLocale, sansAccent } from '@/lib/base.js';

export const PRODUITS_BOULANGERIE = [
  { nom: 'Baguettes', unite: 'kg' },
  { nom: 'Tradition', unite: 'pièce' },
  { nom: 'Graines', unite: 'pièce' },
  { nom: 'Héritage', unite: 'pièce' },
  { nom: 'Bûcheron', unite: 'kg' },
  { nom: 'Viennoise', unite: 'kg' },
  { nom: 'Complet', unite: 'kg' },
  { nom: 'Viking', unite: 'kg' },
  { nom: 'Seigle', unite: 'kg' },
  { nom: 'Triple alliance', unite: 'kg' },
  { nom: "Pavé d'avoine", unite: 'kg' },
  { nom: 'Pain marin', unite: 'kg' },
  { nom: "Brique d'épeautre", unite: 'kg' },
  { nom: 'Pains au maïs', unite: 'kg' }
];
// Produits de fêtes (Noël, 31) : dans la fiche, en dessous des produits habituels
export const PRODUITS_FETES = [
  { nom: 'Pain de mie', unite: 'pièce' },
  { nom: 'Pain de mie rond', unite: 'pièce' },
  { nom: 'Seigle figue', unite: 'kg' },
  { nom: 'Seigle noix', unite: 'kg' },
  { nom: 'Seigle raisin', unite: 'kg' },
  { nom: 'Châtaigne figue', unite: 'kg' },
  { nom: 'Punchy', unite: 'kg' }
];

// Produit de la fiche qui correspond à une recette : les pains spéciaux comptés en kg (pas les baguettes).
// Noms comparés sans accents, sans pluriel et sans les petits mots (« Pain au maïs » = « Pains au maïs »,
// « Pain complet » = « Complet », « Seigle figues » = « Seigle figue »). « Viennoise de Noël » ≠ « Viennoise ».
const PETITS_MOTS = new Set(['pain', 'de', 'd', 'du', 'des', 'la', 'le', 'l', 'au', 'aux', 'a', 'et', 'en']);
const cle = (nom) => sansAccent(nom).replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
  .map(m => (m.length > 3 && /[sx]$/.test(m)) ? m.slice(0, -1) : m).filter(m => m && !PETITS_MOTS.has(m)).join(' ');
export function produitDeRecette(nomRecette) {
  const n = cle(nomRecette);
  return PRODUITS_BOULANGERIE.concat(PRODUITS_FETES).find(p => p.unite === 'kg' && p.nom !== 'Baguettes' && cle(p.nom) === n) || null;
}

// Ajoute (ou retire, si kg est négatif) des kilos de farine à la fiche de production du jour
export async function ajouterALaFiche(produit, kg, date = dateLocale()) {
  const { data, error } = await db().from('production_jour').select('quantite')
    .eq('produit', produit.nom).eq('atelier', 'boulangerie').eq('date_production', date);
  if (error) return { error };
  const avant = data && data[0] ? parseFloat(data[0].quantite) || 0 : 0;
  const quantite = Math.max(0, Math.round((avant + kg) * 100) / 100);
  return db().from('production_jour').upsert([{ produit: produit.nom, unite: produit.unite, quantite, date_production: date, atelier: 'boulangerie' }], { onConflict: 'produit,atelier,date_production' });
}
