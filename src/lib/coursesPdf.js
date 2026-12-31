import { money, monthLabel } from './format.js';
import { LIEUX, totaux, fumage, reel, qteTxt, uniteTxt } from './courses.js';
import { deliver } from './export.js';

const T = (v) => String(v).replace(/œ/g, 'oe').replace(/Œ/g, 'Oe').replace(/[\u202F\u00A0]/g, ' ');

// Liste à imprimer ou à envoyer : cases à cocher et colonne vide pour le prix payé
export async function pdfCourses(mk, lignes, t, lieu) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const navy = [140, 15, 46];
  const lieux = LIEUX.filter((l) => (!lieu || l.k === lieu) && lignes.some((x) => x.lieu === l.k));
  doc.setFillColor(...navy); doc.rect(0, 0, 210, 24, 'F');
  doc.setTextColor(255); doc.setFontSize(17); doc.text(T(`Courses de ${monthLabel(mk)}`), 12, 15);
  let y = 30;
  for (const L of lieux) {
    const ls = lignes.filter((l) => l.lieu === L.k);
    if (y > 250) { doc.addPage(); y = 14; }
    autoTable(doc, {
      startY: y, theme: 'grid', margin: { left: 12, right: 12 }, rowPageBreak: 'avoid',
      head: [['', T(L.nom), 'Qté', 'Prévu', 'Payé']],
      body: ls.map((l) => ['', T(l.nom + (l.fume ? ` (à fumer : ${money(fumage(l, t))})` : '')), T(`${qteTxt(l.rq ?? l.q)} ${uniteTxt(l.rq ?? l.q, l.u)}`), reel(l) ? T(money(reel(l))) : '', l.ok ? T(money(reel(l))) : '']),
      foot: [['', 'Total', '', T(money(ls.reduce((x, l) => x + reel(l), 0))), '']],
      showFoot: 'lastPage',
      headStyles: { fillColor: navy, textColor: 255 }, footStyles: { fillColor: [252, 233, 236], textColor: navy },
      styles: { fontSize: 10.5, cellPadding: 1.7, textColor: 20 },
      columnStyles: { 0: { cellWidth: 9 }, 2: { cellWidth: 30 }, 3: { cellWidth: 28, halign: 'right' }, 4: { cellWidth: 30, halign: 'right' } },
      didParseCell: (d) => { if (d.section !== 'body' && d.column.index >= 3) d.cell.styles.halign = 'right'; },
      didDrawCell: (d) => {
        if (d.section !== 'body' || d.column.index !== 0) return;
        const x = d.cell.x + 2.5, yy = d.cell.y + d.cell.height / 2 - 2;
        doc.setDrawColor(60); doc.setLineWidth(0.35); doc.rect(x, yy, 4, 4);
        if (ls[d.row.index].ok) { doc.line(x + 0.8, yy + 2, x + 1.7, yy + 3.1); doc.line(x + 1.7, yy + 3.1, x + 3.3, yy + 0.8); }
      },
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  if (!lieu) {
    const tt = totaux(lignes, t);
    const body = [];
    if (tt.fum.nb) body.push(['Fumage', T(money(tt.fum.paye + tt.fum.reste))]);
    body.push(['Panier de la ménagère', T(money(t.panier))], [T(`Total courses + panier (budget ${money(t.budget)})`), T(money(tt.nour.paye + tt.nour.reste + t.panier))]);
    if (tt.toil.nb) body.push(['Produits de toilette (budget à part)', T(money(tt.toil.paye + tt.toil.reste))]);
    if (y > 255) { doc.addPage(); y = 14; }
    autoTable(doc, { startY: y, theme: 'grid', margin: { left: 12, right: 12 }, body, styles: { fontSize: 11, fontStyle: 'bold', textColor: navy }, columnStyles: { 1: { halign: 'right', cellWidth: 45 } } });
  }
  const nom = lieu ? `_${lieu}` : '';
  await deliver(doc.output('datauristring').split(',')[1], `Courses_${mk}${nom}.pdf`, 'application/pdf');
}
