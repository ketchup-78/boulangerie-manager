// Commandes récurrentes (ex. « Mme Dupont : 2 baguettes tous les mardis »)
import { db, dateLocale, nombre } from '@/lib/base.js';

export const NOMS_JOURS = { 1: 'Lun', 2: 'Mar', 3: 'Mer', 4: 'Jeu', 5: 'Ven', 6: 'Sam', 7: 'Dim' };

// Génère les commandes à venir pour les 14 prochains jours à partir des récurrences actives
export async function genererCommandesRecurrentes() {
  const { data: recurrences } = await db().from('commandes_recurrentes').select('*').eq('active', true);
  if (!recurrences || recurrences.length === 0) return;

  const jours = [];
  const aujourdhui = new Date();
  for (let i = 0; i < 14; i++) {
    const d = new Date(aujourdhui);
    d.setDate(aujourdhui.getDate() + i);
    const isoJour = d.getDay() === 0 ? 7 : d.getDay(); // lundi = 1 … dimanche = 7
    jours.push({ date: dateLocale(d), isoJour });
  }

  const nouvellesLignes = [];
  for (const r of recurrences) {
    const joursCorrespondants = jours.filter(j => r.jours_semaine.includes(j.isoJour));
    if (joursCorrespondants.length === 0) continue;

    // On ne recrée pas une commande déjà présente ce jour-là
    const { data: existantes } = await db()
      .from('commandes')
      .select('date_retrait')
      .eq('client', r.client)
      .eq('produit', r.produit)
      .in('date_retrait', joursCorrespondants.map(j => j.date));
    const datesExistantes = new Set((existantes || []).map(e => e.date_retrait));

    joursCorrespondants.forEach(j => {
      if (!datesExistantes.has(j.date)) {
        nouvellesLignes.push({
          client: r.client, produit: r.produit, atelier: r.atelier,
          quantite: r.quantite, heure_retrait: r.heure_retrait,
          date_retrait: j.date, notes: 'Récurrence automatique'
        });
      }
    });
  }

  if (nouvellesLignes.length > 0) {
    await db().from('commandes').insert(nouvellesLignes);
  }
}

// Mise en pause / suppression : on annule les commandes déjà créées par cette récurrence,
// à venir et pas encore préparées (on ne touche jamais celles déjà prêtes/passées)
export function annulerCommandesDeLaRecurrence(recurrence) {
  return db()
    .from('commandes')
    .update({ statut: 'annule' })
    .eq('client', recurrence.client)
    .eq('produit', recurrence.produit)
    .eq('statut', 'a_faire')
    .eq('notes', 'Récurrence automatique')
    .gte('date_retrait', dateLocale());
}

// Quantité tapée (« 3 », « 2,5 »…) → nombre entier, 1 si vide ou invalide
export const quantiteSaisie = (texte) => parseInt(nombre(texte)) || 1;
