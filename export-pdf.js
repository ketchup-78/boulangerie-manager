// ANCIEN FICHIER, plus utilisé par le site (remplacé par app/src/). Gardé quelques jours pour les pages encore en mémoire sur les téléphones, puis à supprimer.
// Téléchargement des listes en PDF (facile à lire et à imprimer).
// Si le PDF ne peut pas être fabriqué (pas de connexion), on télécharge un fichier Excel à la place.
function bmChargerScript(src) {
  return new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => ko(new Error('chargement'));
    document.head.appendChild(s);
  });
}
function bmTexte(v) { return String(v == null ? '' : v).replace(/[  ]/g, ' ').replace(/[^\x09\x0A\x0D\x20-\x7E -ÿ’€]/g, ''); }

async function telechargerPDF(nomFichier, titre, entetes, lignes, infos) {
  infos = infos || [];
  try {
    if (!window.jspdf) await bmChargerScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    if (!(window.jspdf && window.jspdf.jsPDF.API.autoTable)) await bmChargerScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
    const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    const largeur = doc.internal.pageSize.getWidth();
    // bandeau
    doc.setFillColor(42, 29, 24); doc.rect(0, 0, largeur, 22, 'F');
    doc.setFillColor(216, 27, 123); doc.rect(0, 22, largeur, 1.2, 'F');
    doc.setTextColor(255, 255, 255); doc.setFont('helvetica', 'bold'); doc.setFontSize(15);
    doc.text(bmTexte('Pâtisserie Desauw Daniel'), 14, 14);
    doc.setTextColor(42, 29, 24); doc.setFontSize(16);
    doc.text(bmTexte(titre), 14, 34);
    let y = 40;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90, 80, 75);
    infos.forEach(t => { doc.text(bmTexte(t), 14, y); y += 5.5; });
    doc.autoTable({
      startY: y + 2,
      head: [entetes.map(bmTexte)],
      body: lignes.map(l => l.map(bmTexte)),
      theme: 'striped',
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 2.6, textColor: [42, 29, 24] },
      headStyles: { fillColor: [216, 27, 123], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [251, 228, 240] },
      margin: { left: 14, right: 14, bottom: 16 },
      didDrawPage: () => {
        const h = doc.internal.pageSize.getHeight();
        doc.setFontSize(8); doc.setTextColor(140, 130, 125);
        doc.text('Édité le ' + new Date().toLocaleDateString('fr-FR') + ' - page ' + doc.internal.getNumberOfPages(), 14, h - 8);
      },
    });
    doc.save(nomFichier.replace(/\.(csv|pdf)$/i, '') + '.pdf');
  } catch (e) {
    // secours : fichier Excel
    const toutes = [entetes].concat(lignes);
    const csv = toutes.map(l => l.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(';')).join('\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a'); a.href = url; a.download = nomFichier.replace(/\.(csv|pdf)$/i, '') + '.csv';
    document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(url);
    alert('Le PDF n\'a pas pu être fabriqué (connexion ?). Un fichier Excel a été téléchargé à la place.');
  }
}
