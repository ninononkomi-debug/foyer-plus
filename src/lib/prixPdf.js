import { deliver } from './export.js';
import { grille, fraisTexte } from './prix.js';
const fr = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
export async function grillePdf(os, nb) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const X = 14, W = 182, w0 = 34, w = (W - w0) / os.length;
  doc.setFillColor(140, 15, 46); doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text('Grille tarifaire OrlyMarket', X, 12);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); doc.text(`Prix de vente d'une pièce, en F CFA. Frais partagés entre ${nb} pièce${nb > 1 ? 's' : ''}.`, X, 20);
  let y = 34;
  const row = (c, h, fill, bold) => {
    if (fill) { doc.setFillColor(...fill); doc.rect(X, y, W, h, 'F'); }
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    c.forEach((v, i) => doc.text(v, i ? X + w0 + w * i - 3 : X + 3, y + h / 2 + 1.6, i ? { align: 'right' } : {}));
    y += h;
  };
  doc.setTextColor(53, 6, 15); doc.setFontSize(12);
  row(["Prix d'achat", ...os.map((o) => o.nom)], 11, [250, 212, 218], true);
  grille(os, nb).forEach((l, i) => row(l.map((v) => (v === null ? '-' : fr(v))), 11, i % 2 ? [252, 244, 245] : null, false));
  y += 8; doc.setFontSize(10.5);
  os.forEach((o) => { doc.text(`${o.nom} : frais ${fraisTexte(o)}, gain voulu ${o.marge} %`, X, y); y += 6; });
  await deliver(doc.output('datauristring').split(',')[1], 'grille-tarifaire.pdf', 'application/pdf');
}
