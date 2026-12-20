// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// Petit bloc facultatif « Un produit a manqué ou été en trop ? » (pages d'Adel et de Mathieu).
// Il écrit dans la fiche de production du jour (colonnes manque, manque_heure, trop) sans toucher aux quantités.
const PRODUITS_SIGNALEMENT = [
  ['Baguettes', 'kg'], ['Tradition', 'pièce'], ['Graines', 'pièce'], ['Héritage', 'pièce'],
  ['Bûcheron', 'kg'], ['Viennoise', 'kg'], ['Complet', 'kg'], ['Viking', 'kg'], ['Seigle', 'kg'],
  ['Triple alliance', 'kg'], ["Pavé d'avoine", 'kg'], ['Pain marin', 'kg'], ["Brique d'épeautre", 'kg'], ['Pains au maïs', 'kg'],
  ['Pain de mie', 'pièce'], ['Pain de mie rond', 'pièce'], ['Seigle figue', 'kg'], ['Seigle noix', 'kg'],
  ['Seigle raisin', 'kg'], ['Châtaigne figue', 'kg'], ['Punchy', 'kg']
];

function installerSignalement(idCarte) {
  const carte = document.getElementById(idCarte);
  if (!carte) return;
  let type = null;
  carte.style.display = 'block';
  carte.innerHTML = `
    <h2>⚠️ Un produit a manqué ou été en trop ?</h2>
    <p style="margin:0 0 12px;font-size:14px;opacity:.7;">Facultatif. Ça sert à mieux prévoir les prochaines fois.</p>
    <select id="sig-produit" style="width:100%;padding:14px;border-radius:12px;border:1px solid var(--bordure, #ddd);font-size:17px;margin-bottom:10px;"></select>
    <div style="display:flex;gap:8px;margin-bottom:10px;">
      <button type="button" id="sig-btn-manque" style="flex:1;padding:14px 8px;border-radius:12px;border:2px solid var(--bordure, #ddd);background:var(--surface, #fff);font-size:16px;font-weight:600;">Ça a manqué</button>
      <button type="button" id="sig-btn-trop" style="flex:1;padding:14px 8px;border-radius:12px;border:2px solid var(--bordure, #ddd);background:var(--surface, #fff);font-size:16px;font-weight:600;">Il y en a eu trop</button>
    </div>
    <label id="sig-ligne-heure" style="display:none;align-items:center;gap:10px;margin-bottom:10px;font-size:16px;">Vers quelle heure ?
      <input type="time" id="sig-heure" style="width:auto;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:17px;"></label>
    <button type="button" class="primary" id="sig-noter">Noter</button>
    <p id="sig-retour" style="text-align:center;font-weight:600;min-height:22px;margin:10px 0 0;"></p>
    <div id="sig-liste"></div>`;
  const select = document.getElementById('sig-produit');
  PRODUITS_SIGNALEMENT.forEach(([nom]) => { const o = document.createElement('option'); o.value = nom; o.textContent = nom; select.appendChild(o); });

  const choisir = (t) => {
    type = t;
    document.getElementById('sig-btn-manque').style.borderColor = t === 'manque' ? '#D81B7B' : '#ddd';
    document.getElementById('sig-btn-trop').style.borderColor = t === 'trop' ? '#D81B7B' : '#ddd';
    document.getElementById('sig-ligne-heure').style.display = t === 'manque' ? 'flex' : 'none';
  };
  document.getElementById('sig-btn-manque').onclick = () => choisir('manque');
  document.getElementById('sig-btn-trop').onclick = () => choisir('trop');

  const retour = document.getElementById('sig-retour');
  const dire = (txt, bon) => { retour.style.color = bon ? '#2E7D32' : '#B00020'; retour.textContent = txt; };

  async function lister() {
    const { data } = await supabaseClient.from('production_jour').select('id, produit, manque, manque_heure, trop')
      .eq('atelier', 'boulangerie').eq('date_production', dateLocale()).or('manque.eq.true,trop.eq.true');
    const zone = document.getElementById('sig-liste');
    zone.innerHTML = '';
    (data || []).forEach(l => {
      const morceaux = [];
      if (l.manque) morceaux.push('manqué' + (l.manque_heure ? ' vers ' + l.manque_heure.replace(':', 'h') : ''));
      if (l.trop) morceaux.push('trop');
      const ligne = document.createElement('div');
      ligne.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-top:1px solid var(--bordure, #eee);font-size:15px;';
      const txt = document.createElement('span');
      txt.textContent = l.produit + ' : ' + morceaux.join(' · ');
      const retirer = document.createElement('button');
      retirer.type = 'button'; retirer.textContent = 'Retirer';
      retirer.style.cssText = 'border:1px solid var(--bordure, #ddd);background:var(--surface, #fff);border-radius:10px;padding:10px 14px;font-size:14px;min-height:44px;flex-shrink:0;';
      retirer.onclick = async () => {
        const { error } = await supabaseClient.from('production_jour').update({ manque: false, manque_heure: null, trop: false }).eq('id', l.id);
        if (error) dire('⚠️ Pas retiré : ' + error.message, false); else lister();
      };
      ligne.appendChild(txt); ligne.appendChild(retirer); zone.appendChild(ligne);
    });
  }

  document.getElementById('sig-noter').onclick = async () => {
    if (!type) { dire('⚠️ Choisis « Ça a manqué » ou « Il y en a eu trop ».', false); return; }
    const produit = select.value;
    const unite = (PRODUITS_SIGNALEMENT.find(p => p[0] === produit) || [, 'pièce'])[1];
    const date = dateLocale();
    const champs = type === 'manque' ? { manque: true, manque_heure: document.getElementById('sig-heure').value || null } : { trop: true };
    const nom = window.profilActuel ? window.profilActuel.nom : '';
    const { data: ex, error: e1 } = await supabaseClient.from('production_jour').select('id')
      .eq('produit', produit).eq('atelier', 'boulangerie').eq('date_production', date).maybeSingle();
    if (e1) { dire('⚠️ Pas noté : ' + e1.message, false); return; }
    const { error } = ex
      ? await supabaseClient.from('production_jour').update(champs).eq('id', ex.id)
      : await supabaseClient.from('production_jour').insert([{ produit, unite, quantite: 0, date_production: date, atelier: 'boulangerie', enregistre_par: nom + ' (signalement)', ...champs }]);
    if (error) { dire('⚠️ Pas noté : ' + error.message, false); return; }
    dire('✅ Noté : ' + produit + (type === 'manque' ? ' a manqué' : ' en trop'), true);
    lister();
  };
  lister();
}
