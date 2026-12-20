// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// Bandeau d'information des boutiques clients
(function () {
  const css = document.createElement('style');
  css.textContent = `
  .bandeau-info{display:flex;gap:12px;align-items:flex-start;border-radius:14px;padding:14px 16px;margin:0 0 16px;font-size:16px;line-height:1.35;font-weight:600;}
  .bandeau-info .pic{flex:0 0 auto;font-size:20px;line-height:1.2;}
  .bandeau-info.info{background:var(--rose-clair, #FBE4F0);color:var(--accent-texte, #8C1250);}
  .bandeau-info.ouvert{background:var(--vert-clair, #DFF3E4);color:var(--vert-texte, #14602F);}
  .bandeau-info.ferme{background:var(--rouge-clair, #FDE3E3);color:var(--rouge-texte, #9B1C1C);}
  .info-admin .etat{line-height:1.6;}
  .info-admin textarea{width:100%;min-height:76px;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;font-family:inherit;box-sizing:border-box;}
  .info-admin .rang{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap;}
  .info-admin .rang button.cible,.info-admin .rang button.type{flex:1;min-width:90px;border:2px solid var(--bordure, #ddd);background:var(--surface, #fff);border-radius:10px;padding:10px 6px;font-size:14px;font-weight:600;cursor:pointer;}
  .info-admin .rang button.cible.sel,.info-admin .rang button.type.sel{border-color:#D81B7B;background:var(--rose-clair, #FBE4F0);}
  .info-admin label{display:block;font-size:13px;opacity:.7;margin:10px 0 4px;}
  .info-admin input[type=date]{width:100%;padding:12px;border-radius:10px;border:1px solid var(--bordure, #ddd);font-size:16px;box-sizing:border-box;}
  .info-admin .boutons{display:flex;gap:8px;margin-top:12px;}
  .info-admin .boutons button{flex:1;border:none;border-radius:12px;padding:14px;font-size:16px;font-weight:700;cursor:pointer;}
  .info-admin .pub{background:#D81B7B;color:#fff;} .info-admin .ret{background:var(--surface-2, #eee);color:var(--texte, #2A1D18);}
  .info-admin .etat{margin:0 0 10px;font-size:14px;font-weight:600;}`;
  document.head.appendChild(css);

  const ICONES = { info: 'ℹ️', ouvert: '✅', ferme: '⛔' };
  const echap = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const aujourdhui = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const visible = (r) => r && r.actif && (r.message || '').trim() && (!r.jusqu_au || r.jusqu_au >= aujourdhui());

  // Côté client : affiche le bandeau en haut de la boutique
  window.afficherInfoClient = async function (boutique) {
    try {
      const zone = document.getElementById('bandeau-info');
      if (!zone) return;
      const { data } = await supabaseClient.from('infos_boutique').select('*').eq('boutique', boutique);
      const r = (data || [])[0];
      if (!visible(r)) { zone.innerHTML = ''; return; }
      const t = ICONES[r.type] ? r.type : 'info';
      zone.innerHTML = '<div class="bandeau-info ' + t + '"><span class="pic">' + ICONES[t] + '</span><span>' + echap(r.message).replace(/\n/g, '<br>') + '</span></div>';
    } catch (e) {}
  };

  // Côté boulangerie : une seule carte pour régler le bandeau (tous les clients, Casino ou L'Escale)
  const NOMS = { casino: 'Casino', escale: "L'Escale" };
  window.initInfoClients = async function (zoneId) {
    const zone = document.getElementById(zoneId);
    if (!zone) return;
    const { data } = await supabaseClient.from('infos_boutique').select('*');
    const lignes = {}; (data || []).forEach(r => { lignes[r.boutique] = r; });
    const modele = [lignes.casino, lignes.escale].find(visible) || lignes.casino || lignes.escale || { message: '', type: 'info', jusqu_au: null };
    let type = ICONES[modele.type] ? modele.type : 'info';
    let cible = 'tous';
    zone.innerHTML = `<div class="card info-admin"><h2>Bandeau d'information</h2>
      <p class="etat" id="ib-etat"></p>
      <label style="margin-top:0">Pour qui ?</label>
      <div class="rang">
        <button type="button" class="cible" data-c="tous">👥 Tous</button>
        <button type="button" class="cible" data-c="casino">Casino</button>
        <button type="button" class="cible" data-c="escale">L'Escale</button>
      </div>
      <textarea id="ib-msg" placeholder="Ex : Exceptionnellement ouvert dimanche 14 décembre, commande possible jusqu'à vendredi.">${echap(modele.message || '')}</textarea>
      <div class="rang">
        <button type="button" class="type" data-t="info">ℹ️ Information</button>
        <button type="button" class="type" data-t="ouvert">✅ Ouvert</button>
        <button type="button" class="type" data-t="ferme">⛔ Fermé</button>
      </div>
      <label>Afficher jusqu'au (facultatif)</label>
      <input type="date" id="ib-fin" value="${modele.jusqu_au || ''}">
      <div class="boutons"><button type="button" class="ret" id="ib-retirer">Retirer</button><button type="button" class="pub" id="ib-publier">Publier</button></div>
      <p id="ib-ok" style="text-align:center;font-weight:600;margin:10px 0 0;min-height:20px;"></p></div>`;
    const etat = () => {
      document.getElementById('ib-etat').innerHTML = Object.keys(NOMS).map(k =>
        (visible(lignes[k]) ? '🟢' : '⚪') + ' ' + NOMS[k] + ' : ' + (visible(lignes[k]) ? 'affiché' : 'non affiché')).join('<br>');
    };
    const marquer = () => {
      zone.querySelectorAll('button.type').forEach(b => b.classList.toggle('sel', b.dataset.t === type));
      zone.querySelectorAll('button.cible').forEach(b => b.classList.toggle('sel', b.dataset.c === cible));
    };
    zone.querySelectorAll('button.type').forEach(b => b.onclick = () => { type = b.dataset.t; marquer(); });
    zone.querySelectorAll('button.cible').forEach(b => b.onclick = () => { cible = b.dataset.c; marquer(); });
    marquer(); etat();
    const enregistrer = async (actif) => {
      const message = document.getElementById('ib-msg').value.trim();
      const ok = document.getElementById('ib-ok');
      if (actif && !message) { ok.style.color = '#B00020'; ok.textContent = "Écris un message d'abord."; return; }
      const boutiques = cible === 'tous' ? Object.keys(NOMS) : [cible];
      const fin = document.getElementById('ib-fin').value || null;
      const rows = boutiques.map(boutique => ({ boutique, message, type, actif, jusqu_au: fin, updated_at: new Date().toISOString() }));
      const { error } = await supabaseClient.from('infos_boutique').upsert(rows, { onConflict: 'boutique' });
      if (error) { ok.style.color = '#B00020'; ok.textContent = 'Erreur : ' + error.message; return; }
      rows.forEach(r => { lignes[r.boutique] = r; });
      etat();
      const qui = cible === 'tous' ? 'chez tous tes clients' : 'chez ' + NOMS[cible];
      ok.style.color = '#2E7D32'; ok.textContent = actif ? '✅ Publié ' + qui : 'Bandeau retiré ' + qui;
    };
    document.getElementById('ib-publier').onclick = () => enregistrer(true);
    document.getElementById('ib-retirer').onclick = () => enregistrer(false);
  };
})();
