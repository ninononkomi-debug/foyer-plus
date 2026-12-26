// Fabrique les images (PNG) envoyées aux clientes sur WhatsApp :
// facture et relevé des paiements.
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { isNative } from './security.js';
import { money, num, dateFr } from './format.js';
import { factTotals, LIV_LABEL, STATUT_LABEL, MODES } from './market.js';
import logoUrl from '../assets/orlymarket-logo.jpg';

const W = 1080;
const PAD = 64;
const C = {
  primary: '#D3145A', deep: '#A10A42', ink: '#18131A', muted: '#7A6F75', line: '#EFE7EA', soft: '#FCEBF1', bg: '#FFFFFF',
  green: '#0F8A55', greenBg: '#E8F6EF', amber: '#B7700A', amberBg: '#FFF4E0', blue: '#2563A8', blueBg: '#E8F1FC',
};
const F = (w, size) => `${w} ${size}px "Plus Jakarta Sans", Arial, sans-serif`;
const ST = { route: [C.amber, C.amberBg], dispo: [C.blue, C.blueBg], livre: [C.green, C.greenBg] };
const MODE_L = Object.fromEntries(MODES);

let logoImg = null;
function loadLogo() {
  if (logoImg) return Promise.resolve(logoImg);
  return new Promise((res) => {
    const i = new Image();
    i.onload = () => { logoImg = i; res(i); };
    i.onerror = () => res(null);
    i.src = logoUrl;
  });
}
async function fontsReady() {
  try {
    await Promise.all([600, 700, 800].map((w) => document.fonts.load(F(w, 20))));
    await document.fonts.ready;
  } catch (e) { /* police système */ }
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrap(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

// Mise en page en deux passes : mesure de la hauteur puis dessin.
function compose(draw) {
  const probe = document.createElement('canvas').getContext('2d');
  const h = draw(probe, false);
  const c = document.createElement('canvas');
  c.width = W; c.height = Math.ceil(h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, c.height);
  draw(ctx, true);
  return c;
}

function header(ctx, on, y, b, title, sub) {
  // bandeau
  if (on) {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, C.deep); g.addColorStop(1, C.primary);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 14);
  }
  y += 40;
  const L = 150;
  if (on && logoImg) {
    ctx.save(); ctx.beginPath(); ctx.arc(PAD + L / 2, y + L / 2, L / 2, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(logoImg, PAD, y, L, L); ctx.restore();
  }
  const x = PAD + L + 28;
  ctx.textBaseline = 'alphabetic';
  ctx.font = F(800, 44); if (on) { ctx.fillStyle = C.ink; ctx.fillText(b.nom || 'OrlyMarket', x, y + 52); }
  ctx.font = F(600, 24); if (on) { ctx.fillStyle = C.muted; ctx.fillText(b.slogan || 'Boutique en ligne', x, y + 88); }
  const info = [b.whatsapp && `WhatsApp ${b.whatsapp}`, b.adresse].filter(Boolean).join('  ·  ');
  ctx.font = F(600, 22); if (on && info) { ctx.fillStyle = C.muted; ctx.fillText(info, x, y + 122); }
  // titre du document à droite
  ctx.textAlign = 'right';
  ctx.font = F(800, 34); if (on) { ctx.fillStyle = C.primary; ctx.fillText(title, W - PAD, y + 52); }
  ctx.font = F(600, 24); if (on) { ctx.fillStyle = C.ink; sub.forEach((s, i) => ctx.fillText(s, W - PAD, y + 90 + i * 32)); }
  ctx.textAlign = 'left';
  y += L + 34;
  if (on) { ctx.fillStyle = C.line; ctx.fillRect(PAD, y, W - 2 * PAD, 2); }
  return y + 34;
}

function clientBlock(ctx, on, y, cliente) {
  ctx.font = F(700, 20); if (on) { ctx.fillStyle = C.muted; ctx.fillText('CLIENTE', PAD, y + 20); }
  ctx.font = F(800, 34); if (on) { ctx.fillStyle = C.ink; ctx.fillText(cliente.nom || 'Cliente', PAD, y + 62); }
  let yy = y + 62;
  const extra = [cliente.telephone, cliente.quartier].filter(Boolean).join('  ·  ');
  if (extra) { ctx.font = F(600, 24); if (on) { ctx.fillStyle = C.muted; ctx.fillText(extra, PAD, yy + 36); } yy += 36; }
  return yy + 36;
}

function pill(ctx, on, x, y, text, [fg, bg], align = 'left') {
  ctx.font = F(700, 20);
  const w = ctx.measureText(text).width + 28;
  const px = align === 'right' ? x - w : x;
  if (on) { ctx.fillStyle = bg; rr(ctx, px, y, w, 36, 18); ctx.fill(); ctx.fillStyle = fg; ctx.fillText(text, px + 14, y + 25); }
  return w;
}

function payBlock(ctx, on, y, b) {
  const lines = [];
  if (b.airtel) lines.push(`Airtel Money : ${b.airtel}`);
  if (b.moov) lines.push(`Moov Money : ${b.moov}`);
  if (!lines.length) return y;
  ctx.font = F(700, 20); if (on) { ctx.fillStyle = C.muted; ctx.fillText('POUR PAYER', PAD, y + 20); }
  y += 32;
  ctx.font = F(700, 26);
  for (const l of lines) { if (on) { ctx.fillStyle = C.ink; ctx.fillText(l, PAD, y + 26); } y += 38; }
  return y + 10;
}

function footer(ctx, on, y, b) {
  y += 10;
  if (on) { ctx.fillStyle = C.soft; ctx.fillRect(0, y, W, 120); }
  ctx.textAlign = 'center';
  ctx.font = F(700, 26); if (on) { ctx.fillStyle = C.deep; ctx.fillText(b.merci || 'Merci pour votre confiance !', W / 2, y + 54); }
  ctx.font = F(600, 20); if (on) { ctx.fillStyle = C.muted; ctx.fillText(`${b.nom || 'OrlyMarket'} · Fiable · Rapide · Sécurisé`, W / 2, y + 88); }
  ctx.textAlign = 'left';
  return y + 120;
}

function totalsBlock(ctx, on, y, rows, big) {
  const x0 = 360;
  for (const [l, v, color] of rows) {
    ctx.font = F(600, 26); if (on) { ctx.fillStyle = C.muted; ctx.fillText(l, x0, y + 28); }
    ctx.textAlign = 'right'; ctx.font = F(700, 26); if (on) { ctx.fillStyle = color || C.ink; ctx.fillText(v, W - PAD, y + 28); }
    ctx.textAlign = 'left';
    y += 44;
  }
  if (big) {
    y += 8;
    if (on) { ctx.fillStyle = big.paid ? C.greenBg : C.soft; rr(ctx, PAD, y, W - 2 * PAD, 108, 22); ctx.fill(); }
    ctx.font = F(800, 30); if (on) { ctx.fillStyle = big.paid ? C.green : C.deep; ctx.fillText(big.label, PAD + 32, y + 66); }
    ctx.textAlign = 'right'; ctx.font = F(800, 48); if (on) { ctx.fillStyle = big.paid ? C.green : C.primary; ctx.fillText(big.value, W - PAD - 32, y + 72); }
    ctx.textAlign = 'left';
    y += 130;
  }
  return y;
}

// ---------------- Montant en lettres ----------------
const U = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const D = ['', 'dix', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
function lt100(n) {
  if (n <= 16) return U[n];
  if (n < 20) return `dix-${U[n - 10]}`;
  if (n < 70) { const d = Math.floor(n / 10), u = n % 10; return u === 0 ? D[d] : u === 1 ? `${D[d]} et un` : `${D[d]}-${U[u]}`; }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${lt100(n - 60)}`;
  if (n === 80) return 'quatre-vingts';
  return `quatre-vingt-${lt100(n - 80)}`;
}
function lt1000(n) {
  const c = Math.floor(n / 100), r = n % 100;
  let s = c === 0 ? '' : c === 1 ? 'cent' : `${U[c]} cent${r === 0 ? 's' : ''}`;
  if (r) s = s ? `${s} ${lt100(r)}` : lt100(r);
  return s;
}
export function enLettres(n) {
  n = Math.round(Math.abs(n));
  if (n === 0) return 'zéro';
  const parts = [];
  const mds = Math.floor(n / 1e9), mns = Math.floor((n % 1e9) / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000;
  if (mds) parts.push(`${lt1000(mds)} milliard${mds > 1 ? 's' : ''}`);
  if (mns) parts.push(`${lt1000(mns)} million${mns > 1 ? 's' : ''}`);
  if (mil) parts.push(mil === 1 ? 'mille' : `${lt1000(mil).replace(/cents$/, 'cent').replace(/vingts$/, 'vingt')} mille`);
  if (r) parts.push(lt1000(r));
  return parts.join(' ');
}

// ---------------- Tableau ----------------
// cols : [{ t: titre, w: largeur, a: 'left'|'center'|'right' }]
function table(ctx, on, y, cols, rows, opt = {}) {
  const x0 = opt.x || PAD;
  const width = cols.reduce((x, c) => x + c.w, 0);
  const headH = 58;
  const pad = 18;
  if (on) {
    ctx.fillStyle = C.ink; ctx.fillRect(x0, y, width, headH);
    ctx.font = F(700, 20); ctx.fillStyle = '#fff';
    let x = x0;
    for (const c of cols) {
      ctx.textAlign = c.a || 'left';
      const tx = c.a === 'right' ? x + c.w - pad : c.a === 'center' ? x + c.w / 2 : x + pad;
      ctx.fillText(c.t, tx, y + 37);
      x += c.w;
    }
    ctx.textAlign = 'left';
  }
  let yy = y + headH;
  const groups = [];
  rows.forEach((r, ri) => {
    if (r.group) {
      const gh = 54;
      groups.push([yy, r]);
      if (on) {
        ctx.fillStyle = C.soft; ctx.fillRect(x0, yy, width, gh);
        ctx.font = F(800, 22); ctx.fillStyle = C.deep; ctx.fillText(r.group, x0 + pad, yy + 35);
        if (r.right) { ctx.textAlign = 'right'; ctx.fillText(r.right, x0 + width - pad, yy + 35); ctx.textAlign = 'left'; }
        ctx.fillStyle = C.line; ctx.fillRect(x0, yy + gh - 2, width, 2);
      }
      yy += gh;
      return;
    }
    // mesure de la hauteur de la ligne
    ctx.font = F(600, 25);
    const cells = r.cells.map((v, i) => wrap(ctx, String(v ?? ''), cols[i].w - 2 * pad));
    const nl = Math.max(...cells.map((c) => c.length));
    const h = 26 + nl * 34 + (r.sub ? 34 : 0) + 8;
    if (on) {
      if (ri % 2 === 1) { ctx.fillStyle = '#FBF7F9'; ctx.fillRect(x0, yy, width, h); }
      let x = x0;
      cells.forEach((lines, i) => {
        const c = cols[i];
        ctx.textAlign = c.a || 'left';
        const tx = c.a === 'right' ? x + c.w - pad : c.a === 'center' ? x + c.w / 2 : x + pad;
        ctx.font = F(i === cols.length - 1 || c.bold ? 700 : 600, 25);
        ctx.fillStyle = c.muted ? C.muted : C.ink;
        lines.forEach((ln, li) => ctx.fillText(ln, tx, yy + 40 + li * 34));
        if (r.sub && i === r.subCol) { ctx.font = F(700, 19); ctx.fillStyle = r.sub[1]; ctx.fillText(r.sub[0], tx, yy + 40 + lines.length * 34); }
        x += c.w;
      });
      ctx.textAlign = 'left';
      ctx.fillStyle = C.line; ctx.fillRect(x0, yy + h - 2, width, 2);
    }
    yy += h;
  });
  if (on) {
    // bordures verticales et cadre
    ctx.strokeStyle = '#D9CDD3'; ctx.lineWidth = 2;
    ctx.strokeRect(x0, y, width, yy - y);
    let x = x0;
    for (let i = 0; i < cols.length - 1; i++) { x += cols[i].w; ctx.beginPath(); ctx.moveTo(x, y + headH); ctx.lineTo(x, yy); ctx.stroke(); }
    // les lignes « Facture N° … » passent par-dessus les séparateurs de colonnes
    for (const [gy, r] of groups) {
      ctx.fillStyle = C.soft; ctx.fillRect(x0 + 1, gy, width - 2, 52);
      ctx.font = F(800, 22); ctx.fillStyle = C.deep; ctx.fillText(r.group, x0 + pad, gy + 35);
      if (r.right) { ctx.textAlign = 'right'; ctx.fillText(r.right, x0 + width - pad, gy + 35); ctx.textAlign = 'left'; }
    }
  }
  return yy;
}

// Récapitulatif des montants (cadre à droite)
function recap(ctx, on, y, rows) {
  const w = 560, x0 = W - PAD - w, lh = 54;
  rows.forEach((r) => {
    const big = r.big;
    const h = big ? 72 : lh;
    if (on) {
      if (r.fill) { ctx.fillStyle = r.fill; ctx.fillRect(x0, y, w, h); }
      ctx.strokeStyle = '#D9CDD3'; ctx.lineWidth = 2; ctx.strokeRect(x0, y, w, h);
      ctx.font = F(big ? 800 : r.bold ? 800 : 600, big ? 28 : 24); ctx.fillStyle = r.fg || C.ink;
      ctx.fillText(r.l, x0 + 20, y + h / 2 + 9);
      ctx.textAlign = 'right'; ctx.font = F(800, big ? 34 : 25); ctx.fillStyle = r.vfg || r.fg || C.ink;
      ctx.fillText(r.v, x0 + w - 20, y + h / 2 + (big ? 12 : 9));
      ctx.textAlign = 'left';
    }
    y += h;
  });
  return y;
}

function infoBox(ctx, on, y, rows) {
  // petit cadre N° / Date à droite
  const w = 420, x0 = W - PAD - w, h = 50;
  rows.forEach(([l, v], i) => {
    if (on) {
      ctx.fillStyle = i % 2 ? '#fff' : C.soft; ctx.fillRect(x0, y + i * h, w, h);
      ctx.strokeStyle = '#D9CDD3'; ctx.lineWidth = 2; ctx.strokeRect(x0, y + i * h, w, h);
      ctx.font = F(600, 22); ctx.fillStyle = C.muted; ctx.fillText(l, x0 + 18, y + i * h + 33);
      ctx.textAlign = 'right'; ctx.font = F(800, 24); ctx.fillStyle = C.ink; ctx.fillText(v, x0 + w - 18, y + i * h + 33); ctx.textAlign = 'left';
    }
  });
  return y + rows.length * h;
}

function docHead(ctx, on, b, title, cliente, refs) {
  if (on) {
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, C.deep); g.addColorStop(1, C.primary);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 14);
  }
  let y = 46;
  const L = 130;
  if (on && logoImg) {
    ctx.save(); ctx.beginPath(); ctx.arc(PAD + L / 2, y + L / 2, L / 2, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(logoImg, PAD, y, L, L); ctx.restore();
  }
  const x = PAD + L + 24;
  ctx.font = F(800, 38); if (on) { ctx.fillStyle = C.ink; ctx.fillText(b.nom || 'OrlyMarket', x, y + 46); }
  ctx.font = F(600, 21); if (on) { ctx.fillStyle = C.muted; ctx.fillText(b.slogan || 'Boutique en ligne', x, y + 78); }
  const info1 = [b.whatsapp && `WhatsApp : ${b.whatsapp}`, b.adresse].filter(Boolean).join('  ·  ');
  if (on && info1) { ctx.font = F(600, 20); ctx.fillStyle = C.muted; ctx.fillText(info1, x, y + 108); }
  // titre à droite
  ctx.textAlign = 'right'; ctx.font = F(800, 54);
  if (on) { ctx.fillStyle = C.primary; ctx.fillText(title, W - PAD, y + 62); }
  ctx.textAlign = 'left';
  y += L + 28;
  if (on) { ctx.fillStyle = C.ink; ctx.fillRect(PAD, y, W - 2 * PAD, 3); }
  y += 22;
  // ligne cliente (gauche) / références (droite)
  if (on) {
    ctx.font = F(700, 19); ctx.fillStyle = C.muted; ctx.fillText('CLIENTE', PAD, y + 22);
    ctx.font = F(800, 30); ctx.fillStyle = C.ink; ctx.fillText(cliente.nom || 'Cliente', PAD, y + 60);
    const extra = [cliente.telephone && `Tél. ${cliente.telephone}`, cliente.quartier].filter(Boolean).join('  ·  ');
    if (extra) { ctx.font = F(600, 21); ctx.fillStyle = C.muted; ctx.fillText(extra, PAD, y + 92); }
    ctx.textAlign = 'right';
    refs.forEach(([l, v], i) => {
      const yy = y + 30 + i * 36;
      ctx.font = F(800, 26); ctx.fillStyle = C.ink; ctx.fillText(v, W - PAD, yy);
      const vw = ctx.measureText(v).width;
      ctx.font = F(600, 22); ctx.fillStyle = C.muted; ctx.fillText(l, W - PAD - vw - 12, yy);
    });
    ctx.textAlign = 'left';
  }
  y += Math.max(104, refs.length * 36 + 20);
  if (on) { ctx.fillStyle = C.line; ctx.fillRect(PAD, y, W - 2 * PAD, 2); }
  return y + 28;
}

function sectionTitle(ctx, on, y, t) {
  ctx.font = F(800, 22); if (on) { ctx.fillStyle = C.ink; ctx.fillText(t, PAD, y + 24); }
  return y + 40;
}

const ST_TXT = { route: ['En route', C.amber], dispo: ['Disponible', C.blue], livre: ['Livré', C.green] };
const ART_COLS = () => [
  { t: 'QTÉ', w: 100, a: 'center', bold: true },
  { t: 'DÉSIGNATION', w: W - 2 * PAD - 100 - 210 - 220 },
  { t: 'PRIX UNITAIRE', w: 210, a: 'right' },
  { t: 'MONTANT', w: 220, a: 'right' },
];
const artRows = (d) => (d.lignes || []).map((l) => {
  const q = num(l.qte) || 1;
  return { cells: [String(q), l.designation, money(l.pv), money(q * num(l.pv))], sub: ST_TXT[l.statut || 'route'], subCol: 1 };
});

function lettres(ctx, on, y, total, mot) {
  ctx.font = F(600, 23);
  const ls = wrap(ctx, `Arrêtée la présente ${mot} à la somme de ${enLettres(total)} francs CFA (${money(total)}).`, W - 2 * PAD);
  ls.forEach((ln, i) => { if (on) { ctx.fillStyle = C.ink; ctx.fillText(ln, PAD, y + 24 + i * 32); } });
  return y + ls.length * 32 + 26;
}

function versements(ctx, on, y, pays) {
  if (!pays.length) return y;
  y = sectionTitle(ctx, on, y, 'Versements reçus');
  y = table(ctx, on, y, [
    { t: 'DATE DU VERSEMENT', w: 300 }, { t: 'MODE DE PAIEMENT', w: W - 2 * PAD - 300 - 250 }, { t: 'MONTANT', w: 250, a: 'right' },
  ], pays.map((p) => ({ cells: [dateFr(p.date), MODE_L[p.mode] || 'Espèces', money(p.montant)] })));
  return y + 26;
}

// ---------------- FACTURE (présentation « carte », bleu → turquoise) ----------------
const N = { blue: '#2D47B8', navy: '#16233F', teal: '#1FA6A6', gold: '#F2B54A', orange: '#EE7A4A', ink: '#1B2440', muted: '#5D6780',
  card: '#FFFFFF', line: '#E5EAF2', soft: '#F3F8FB', green: '#16865A', greenBg: '#E3F5EC', amber: '#B66A06', amberBg: '#FFF1DC', blueBg: '#E6EEFB' };
const NST = { route: ['En route', N.amber, N.amberBg], dispo: ['Disponible', N.blue, N.blueBg], livre: ['Déjà livré', N.green, N.greenBg] };
const STAT = { paid: ['Soldée', N.green, N.greenBg], part: ['Acompte versé', N.amber, N.amberBg], unpaid: ['En attente de paiement', '#fff', N.orange] };
const grad = (ctx, x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, N.blue); g.addColorStop(1, N.teal); return g; };
function shadowCard(ctx, x, y, w, h, r = 22) {
  ctx.save(); ctx.shadowColor = 'rgba(22,35,63,0.10)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  ctx.fillStyle = N.card; rr(ctx, x, y, w, h, r); ctx.fill(); ctx.restore();
}
function nPill(ctx, x, y, text, fg, bg, size = 19) {
  ctx.font = F(700, size);
  const w = ctx.measureText(text).width + 26;
  ctx.fillStyle = bg; rr(ctx, x, y, w, size + 16, (size + 16) / 2); ctx.fill();
  ctx.fillStyle = fg; ctx.fillText(text, x + 13, y + size + 5);
  return w;
}
function nFond(ctx, h) {
  const g = ctx.createLinearGradient(0, 0, W, h);
  g.addColorStop(0, '#F7FBFD'); g.addColorStop(1, '#EEF6F8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);
  ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = N.teal;
  ctx.beginPath(); ctx.moveTo(W - 380, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 380); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, h * 0.55); ctx.lineTo(260, h * 0.7); ctx.lineTo(0, h * 0.85); ctx.closePath(); ctx.fill();
  ctx.restore();
}
// En-tête : logo + nom à gauche, carte « FACTURE » à droite
function nHead(ctx, on, b, title, refs) {
  const y = 56;
  const L = 150;
  if (on && logoImg) {
    ctx.save(); ctx.beginPath(); ctx.arc(PAD + 30 + L / 2, y + L / 2, L / 2, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(logoImg, PAD + 30, y, L, L); ctx.restore();
  }
  const cx = PAD + 30 + L / 2;
  if (on) {
    ctx.textAlign = 'center';
    ctx.font = F(800, 46); ctx.fillStyle = N.navy; ctx.fillText(b.nom || 'OrlyMarket', cx, y + L + 58);
    ctx.font = F(600, 18); ctx.fillStyle = N.muted;
    const sl = (b.slogan || 'Boutique en ligne').toUpperCase();
    ctx.fillText(sl, cx, y + L + 92);
    const sw = ctx.measureText(sl).width;
    ctx.fillStyle = N.teal; ctx.fillRect(cx - sw / 2 - 60, y + L + 85, 46, 2); ctx.fillRect(cx + sw / 2 + 14, y + L + 85, 46, 2);
    ctx.textAlign = 'left';
  }
  // carte titre
  const cw = 470, x = W - PAD - cw, th = 78;
  const rowH = 44;
  const ch = th + 24 + refs.length * rowH + 12;
  if (on) {
    shadowCard(ctx, x, y, cw, ch);
    ctx.save(); rr(ctx, x, y, cw, ch, 22); ctx.clip();
    ctx.fillStyle = grad(ctx, x, 0, x + cw, 0); ctx.fillRect(x, y, cw, th); ctx.restore();
    ctx.textAlign = 'center'; ctx.font = F(800, 46); ctx.fillStyle = '#fff'; ctx.fillText(title, x + cw / 2, y + 56); ctx.textAlign = 'left';
    refs.forEach(([l, v, pill], i) => {
      const yy = y + th + 24 + i * rowH;
      ctx.font = F(800, 20); ctx.fillStyle = N.ink; ctx.fillText(l, x + 26, yy + 22);
      const lw = ctx.measureText(l).width;
      if (pill) nPill(ctx, x + 26 + lw + 10, yy - 2, v, pill[0], pill[1], 18);
      else { ctx.font = F(600, 21); ctx.fillStyle = N.ink; ctx.fillText(v, x + 26 + lw + 10, yy + 22); }
    });
  }
  return Math.max(y + L + 120, y + ch + 40);
}
// Deux cartes : Émetteur / Facturé à
function nParties(ctx, on, y, b, cliente) {
  const w = (W - 2 * PAD - 28) / 2;
  const em = [b.slogan || 'Boutique en ligne', b.adresse, b.whatsapp && `WhatsApp : ${b.whatsapp}`].filter(Boolean);
  const cl = [cliente.telephone && `Tél. : ${cliente.telephone}`, cliente.quartier].filter(Boolean);
  const h = 112 + Math.max(em.length, cl.length, 1) * 34;
  [[`ÉMETTEUR :`, b.nom || 'OrlyMarket', em, PAD], ['FACTURÉ À :', cliente.nom || 'Cliente', cl, PAD + w + 28]].forEach(([lab, nom, lines, x]) => {
    if (!on) return;
    shadowCard(ctx, x, y, w, h, 20);
    ctx.save(); rr(ctx, x, y, w, h, 20); ctx.clip();
    const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, N.blue); g.addColorStop(0.6, N.teal); g.addColorStop(1, N.gold);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, 8); ctx.restore();
    ctx.font = F(800, 20); ctx.fillStyle = N.navy; ctx.fillText(lab, x + 26, y + 50);
    ctx.font = F(800, 30); ctx.fillStyle = N.ink; ctx.fillText(nom, x + 26, y + 90);
    ctx.font = F(600, 21); ctx.fillStyle = N.muted;
    lines.forEach((t, i) => ctx.fillText(t, x + 26, y + 128 + i * 34));
  });
  return y + h + 40;
}
// Tableau des articles en carte, en-tête en dégradé
function nTable(ctx, on, y, cols, rows) {
  const x0 = PAD, width = W - 2 * PAD, headH = 64, pad = 18;
  ctx.font = F(600, 23);
  const hs = rows.map((r) => {
    if (r.group) return 56;
    const nl = Math.max(...r.cells.map((v, i) => (cols[i].pill ? 1 : wrap(ctx, String(v ?? ''), cols[i].w - 2 * pad).length)));
    return 30 + nl * 32 + 10;
  });
  const H = headH + hs.reduce((a, h) => a + h, 0);
  if (on) {
    shadowCard(ctx, x0, y, width, H, 22);
    ctx.save(); rr(ctx, x0, y, width, H, 22); ctx.clip();
    ctx.fillStyle = grad(ctx, x0, 0, x0 + width, 0); ctx.fillRect(x0, y, width, headH);
    ctx.font = F(800, 19); ctx.fillStyle = '#fff';
    let x = x0;
    for (const c of cols) { ctx.textAlign = c.a || 'left'; ctx.fillText(c.t, c.a === 'right' ? x + c.w - pad : c.a === 'center' ? x + c.w / 2 : x + pad, y + 40); x += c.w; }
    ctx.textAlign = 'left';
    let yy = y + headH;
    rows.forEach((r, ri) => {
      const h = hs[ri];
      if (r.group) {
        ctx.fillStyle = N.soft; ctx.fillRect(x0, yy, width, h);
        ctx.font = F(800, 21); ctx.fillStyle = N.blue; ctx.fillText(r.group, x0 + pad, yy + 36);
        if (r.right) { ctx.textAlign = 'right'; ctx.fillText(r.right, x0 + width - pad, yy + 36); ctx.textAlign = 'left'; }
      } else {
        let x = x0;
        r.cells.forEach((v, i) => {
          const c = cols[i];
          if (c.pill && v) {
            const [t, fg, bg] = v; ctx.font = F(700, 17);
            const pw = ctx.measureText(t).width + 24;
            nPill(ctx, x + (c.w - pw) / 2, yy + h / 2 - 17, t, fg, bg, 17);
          } else {
            ctx.font = F(c.bold ? 700 : 600, 23); ctx.fillStyle = N.ink; ctx.textAlign = c.a || 'left';
            const tx = c.a === 'right' ? x + c.w - pad : c.a === 'center' ? x + c.w / 2 : x + pad;
            const ls = wrap(ctx, String(v ?? ''), c.w - 2 * pad);
            const top = yy + (h - ls.length * 32) / 2 + 24;
            ls.forEach((ln, li) => ctx.fillText(ln, tx, top + li * 32));
            ctx.textAlign = 'left';
          }
          x += c.w;
        });
      }
      if (ri < rows.length - 1) { ctx.fillStyle = N.line; ctx.fillRect(x0 + 16, yy + h - 1, width - 32, 2); }
      yy += h;
    });
    ctx.restore();
  }
  return y + H;
}
// Carte des totaux à droite, avec la ligne « TOTAL NET À PAYER » en dégradé
function nTotaux(ctx, on, y, rows) {
  const w = 560, x0 = W - PAD - w, lh = 52, bigH = 82;
  const lastBig = rows.length && rows[rows.length - 1].big;
  const h = 18 + rows.reduce((a, r) => a + (r.big ? bigH : lh), 0) + (lastBig ? 0 : 18);
  if (on) {
    shadowCard(ctx, x0, y, w, h, 22);
    ctx.save(); rr(ctx, x0, y, w, h, 22); ctx.clip();
    let yy = y + 18;
    rows.forEach((r, i) => {
      if (r.big) {
        ctx.save(); ctx.fillStyle = r.fill || grad(ctx, x0, 0, x0 + w, 0); ctx.fillRect(x0, yy, w, bigH); ctx.restore();
        ctx.font = F(800, 25); ctx.fillStyle = '#fff'; ctx.fillText(r.l, x0 + 26, yy + bigH / 2 + 9);
        ctx.textAlign = 'right'; ctx.font = F(800, 32); ctx.fillText(r.v, x0 + w - 26, yy + bigH / 2 + 11); ctx.textAlign = 'left';
        yy += bigH;
      } else {
        ctx.font = F(r.bold ? 800 : 600, 22); ctx.fillStyle = N.ink; ctx.fillText(r.l, x0 + 26, yy + 34);
        ctx.textAlign = 'right'; ctx.font = F(800, 23); ctx.fillStyle = r.vfg || N.ink; ctx.fillText(r.v, x0 + w - 26, yy + 34); ctx.textAlign = 'left';
        const next = rows[i + 1];
        if (next && !next.big) { ctx.fillStyle = N.line; ctx.fillRect(x0 + 26, yy + lh - 2, w - 52, 2); }
        yy += lh;
      }
    });
    ctx.restore();
    ctx.save(); ctx.strokeStyle = 'rgba(242,181,74,0.45)'; ctx.lineWidth = 2; rr(ctx, x0, y, w, h, 22); ctx.stroke(); ctx.restore();
  }
  return y + h + 40;
}
// Encadré « Informations de règlement & livraison »
function nInfos(ctx, on, y, titre, puces) {
  const x0 = PAD, w = W - 2 * PAD, tw = w - 80;
  ctx.font = F(600, 22);
  const lines = puces.map((p) => wrap(ctx, p, tw));
  const h = 78 + lines.reduce((a, ls) => a + ls.length * 32 + 6, 0) + 18;
  if (on) {
    ctx.fillStyle = 'rgba(31,166,166,0.07)'; rr(ctx, x0, y, w, h, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(31,166,166,0.35)'; ctx.lineWidth = 2; rr(ctx, x0, y, w, h, 20); ctx.stroke();
    ctx.save(); rr(ctx, x0, y, w, h, 20); ctx.clip(); ctx.fillStyle = N.teal; ctx.fillRect(x0, y, 8, h); ctx.restore();
    ctx.font = F(800, 23); ctx.fillStyle = N.navy; ctx.fillText(titre, x0 + 34, y + 48);
    let yy = y + 78;
    lines.forEach((ls) => {
      ctx.fillStyle = N.teal; ctx.beginPath(); ctx.arc(x0 + 42, yy + 16, 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = F(600, 22); ctx.fillStyle = N.ink;
      ls.forEach((ln, i) => ctx.fillText(ln, x0 + 58, yy + 24 + i * 32));
      yy += ls.length * 32 + 6;
    });
  }
  return y + h + 40;
}
function nFooter(ctx, on, y, b) {
  const h = 92;
  if (on) {
    ctx.fillStyle = grad(ctx, 0, 0, W, 0); ctx.fillRect(0, y, W, h);
    ctx.fillStyle = N.gold; ctx.fillRect(0, y, W, 5);
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = F(700, 22); ctx.fillText(b.merci || 'Merci pour votre confiance !', W / 2, y + 42);
    ctx.font = F(600, 18);
    ctx.fillText([b.nom || 'OrlyMarket', b.slogan, b.adresse, b.whatsapp && `WhatsApp ${b.whatsapp}`].filter(Boolean).join('  —  '), W / 2, y + 72);
    ctx.textAlign = 'left';
  }
  return y + h;
}
function nCompose(draw) {
  const probe = document.createElement('canvas').getContext('2d');
  const h = draw(probe, false);
  const c = document.createElement('canvas');
  c.width = W; c.height = Math.ceil(h);
  const ctx = c.getContext('2d');
  nFond(ctx, c.height);
  draw(ctx, true);
  return c;
}
const N_COLS = () => {
  const iw = W - 2 * PAD;
  return [
    { t: 'DÉSIGNATION', w: iw - 90 - 190 - 200 - 190 },
    { t: 'QTÉ', w: 90, a: 'center', bold: true },
    { t: 'PRIX UNITAIRE', w: 190, a: 'right' },
    { t: 'MONTANT', w: 200, a: 'right', bold: true },
    { t: 'STATUT', w: 190, a: 'center', pill: true },
  ];
};
const nRows = (d) => (d.lignes || []).map((l) => {
  const q = num(l.qte) || 1;
  return { cells: [l.designation, String(q), money(l.pv), money(q * num(l.pv)), NST[l.statut || 'route']] };
});
const modesDe = (pays) => [...new Set(pays.map((p) => MODE_L[p.mode] || 'Espèces'))].join(' / ');
const versLignes = (pays) => pays.map((p) => `Versement du ${dateFr(p.date)} : ${money(p.montant)} (${MODE_L[p.mode] || 'Espèces'})`);
function nVersements(ctx, on, y, pays) {
  if (!pays.length) return y;
  ctx.font = F(800, 22); if (on) { ctx.fillStyle = N.navy; ctx.fillText('VERSEMENTS REÇUS', PAD, y + 24); }
  y += 44;
  const iw = W - 2 * PAD;
  y = nTable(ctx, on, y, [{ t: 'DATE DU VERSEMENT', w: 300 }, { t: 'MODE DE PAIEMENT', w: iw - 300 - 260 }, { t: 'MONTANT', w: 260, a: 'right', bold: true }],
    pays.map((p) => ({ cells: [dateFr(p.date), MODE_L[p.mode] || 'Espèces', money(p.montant)] })));
  return y + 40;
}

export async function invoiceCanvas({ facture, cliente, boutique }) {
  await Promise.all([fontsReady(), loadLogo()]);
  const d = facture.data;
  const t = factTotals(facture);
  const pays = d.paiements || [];
  const st = STAT[t.statut] || STAT.unpaid;
  return nCompose((ctx, on) => {
    const refs = [['N° FACTURE :', d.numero], ['DATE :', dateFr(d.date)], ['STATUT :', st[0], [st[1], st[2]]]];
    if (pays.length) refs.push(['MODE DE PAIEMENT :', modesDe(pays)]);
    let y = nHead(ctx, on, boutique, 'FACTURE', refs);
    y = nParties(ctx, on, y, boutique, cliente || {});
    y = nTable(ctx, on, y, N_COLS(), nRows(d));
    y += 40;
    const rec = [{ l: `Total brut (${t.nb} pièce${t.nb > 1 ? 's' : ''}) :`, v: money(t.sousTotal) }];
    if (t.remise > 0) rec.push({ l: `Remise${d.remise_type === 'pct' ? ` (${num(d.remise)} %)` : ''} :`, v: `- ${money(t.remise)}`, vfg: N.green });
    if (num(d.livraison)) rec.push({ l: 'Frais de livraison :', v: `+ ${money(d.livraison)}` });
    rec.push({ l: 'TOTAL NET À PAYER :', v: money(t.total), big: true });
    if (t.paye > 0) {
      rec.push({ l: 'Déjà versé :', v: `- ${money(t.paye)}`, vfg: N.green });
      rec.push(t.reste > 0 ? { l: 'RESTE À PAYER :', v: money(t.reste), big: true, fill: N.orange } : { l: 'FACTURE SOLDÉE', v: '✓', big: true, fill: N.green });
    }
    y = nTotaux(ctx, on, y, rec);
    y = nVersements(ctx, on, y, pays);
    const puces = [`Arrêtée la présente facture à la somme de ${enLettres(t.total)} francs CFA (${money(t.total)}).`];
    const sts = (d.lignes || []).map((l) => l.statut || 'route');
    if (sts.length && sts.every((x) => x === 'livre')) puces.push('Tous les articles ont été livrés.');
    else if (sts.some((x) => x !== 'livre')) puces.push(`${sts.filter((x) => x !== 'livre').length} article(s) pas encore livré(s).`);
    puces.push(t.reste > 0 ? `Règlement attendu : ${money(t.reste)}.` : 'Facture entièrement réglée. Merci !');
    if (d.note_cliente) puces.push(`Note : ${d.note_cliente}`);
    y = nInfos(ctx, on, y, 'INFORMATIONS DE RÈGLEMENT & LIVRAISON', puces);
    return nFooter(ctx, on, y, boutique);
  });
}

// ---------------- RELEVÉ DES PAIEMENTS ----------------
// Une seule facture : même présentation que la facture.
// Plusieurs factures : les articles sont regroupés par facture dans un seul tableau.
export async function statementCanvas({ factures, cliente, boutique }) {
  const fs = [...factures].sort((a, b) => (a.data.date || '').localeCompare(b.data.date || ''));
  if (fs.length === 1) return invoiceCanvas({ facture: fs[0], cliente, boutique });
  await Promise.all([fontsReady(), loadLogo()]);
  let gTotal = 0, gPaye = 0;
  fs.forEach((f) => { const t = factTotals(f); gTotal += t.total; gPaye += t.paye; });
  const gReste = Math.max(0, gTotal - gPaye);
  const now = new Date();
  const dstr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const pays = [];
  fs.forEach((f) => (f.data.paiements || []).forEach((p) => pays.push(p)));
  pays.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  const st = gReste === 0 ? STAT.paid : gPaye > 0 ? STAT.part : STAT.unpaid;
  return nCompose((ctx, on) => {
    let y = nHead(ctx, on, boutique, 'FACTURES', [['NOMBRE :', String(fs.length)], ['AU :', dstr], ['STATUT :', st[0], [st[1], st[2]]]]);
    y = nParties(ctx, on, y, boutique, cliente || {});
    const rows = [];
    fs.forEach((f) => {
      const t = factTotals(f);
      rows.push({ group: `Facture N° ${f.data.numero} du ${dateFr(f.data.date)}`, right: `Net : ${money(t.total)}` });
      rows.push(...nRows(f.data));
      if (t.remise > 0) rows.push({ cells: [`Remise${f.data.remise_type === 'pct' ? ` (${num(f.data.remise)} %)` : ''}`, '', '', `- ${money(t.remise)}`, null] });
      if (num(f.data.livraison)) rows.push({ cells: ['Frais de livraison', '', '', money(f.data.livraison), null] });
    });
    y = nTable(ctx, on, y, N_COLS(), rows);
    y += 40;
    y = nTotaux(ctx, on, y, [
      { l: 'Total des factures :', v: money(gTotal), bold: true },
      { l: 'Déjà versé :', v: `- ${money(gPaye)}`, vfg: N.green },
      gReste > 0 ? { l: 'RESTE À PAYER :', v: money(gReste), big: true, fill: N.orange } : { l: 'TOUT EST PAYÉ', v: '✓', big: true, fill: N.green },
    ]);
    y = nVersements(ctx, on, y, pays);
    y = nInfos(ctx, on, y, 'INFORMATIONS DE RÈGLEMENT', [
      `Montant total des factures : ${enLettres(gTotal)} francs CFA (${money(gTotal)}).`,
      gReste > 0 ? `Règlement attendu : ${money(gReste)}.` : 'Toutes les factures sont réglées. Merci !',
    ]);
    return nFooter(ctx, on, y, boutique);
  });
}

// ---------------- RÉCAP MENSUEL DU FOYER ----------------
const V = { deep: '#8C0F2E', main: '#A61A3D', pink: '#B8284A', soft: '#FCF1F3', gold: '#B7791F' };
const LVL = { green: ['#15803D', 'TOUT EST RÉPARTI'], orange: ['#C2410C', 'À SURVEILLER'], red: ['#B91C1C', 'AU ROUGE'], wait: ['#475569', 'EN ATTENTE'] };
export async function foyerRecapCanvas(r) {
  await fontsReady();
  const IW = W - 2 * PAD;
  return compose((ctx, on) => {
    // en-tête violet
    if (on) {
      const g = ctx.createLinearGradient(0, 0, W, 220);
      g.addColorStop(0, V.deep); g.addColorStop(0.6, V.main); g.addColorStop(1, V.pink);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 220);
      ctx.fillStyle = '#fff'; ctx.font = F(700, 24); ctx.fillText('ORLY GESTION · FOYER', PAD, 66);
      ctx.font = F(800, 54); ctx.fillText('Récap du mois', PAD, 134);
      ctx.font = F(600, 26); ctx.fillText(r.titre, PAD, 180);
      ctx.textAlign = 'right'; ctx.font = F(600, 21); ctx.fillText(`Édité le ${r.edite}`, W - PAD, 66); ctx.textAlign = 'left';
    }
    let y = 250;
    // bandeau du résultat
    const lv = r.lvl === 'green' && r.libre > 0 ? ['#15803D', 'AU VERT'] : LVL[r.lvl];
    if (on) {
      ctx.fillStyle = lv[0]; rr(ctx, PAD, y, IW, 130, 22); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = F(800, 24); ctx.fillText(lv[1], PAD + 30, y + 46);
      ctx.font = F(600, 22); ctx.fillText('Reste libre du mois', PAD + 30, y + 92);
      ctx.textAlign = 'right'; ctx.font = F(800, 56); ctx.fillText(r.lvl === 'wait' ? '—' : money(r.libre), W - PAD - 30, y + 86); ctx.textAlign = 'left';
    }
    y += 160;
    y = sectionTitle(ctx, on, y, 'LE CALCUL DU MOIS');
    const rows = [];
    r.salaires.forEach((x) => rows.push({ cells: [`${x.recu ? '✓' : '…'} Salaire ${x.qui}`, x.recu ? `+ ${money(x.montant)}` : 'pas encore reçu'] }));
    rows.push({ cells: ['− Charges du mois', `- ${money(r.charges)}`] });
    rows.push({ cells: ['− Mis dans les enveloppes', `- ${money(r.E)}`] });
    r.sorties.forEach((x) => rows.push({ cells: [`− ${x.motif}`, `- ${money(x.montant)}`] }));
    y = table(ctx, on, y, [{ t: 'LIGNE', w: IW - 300 }, { t: 'MONTANT', w: 300, a: 'right' }], rows);
    y = recap(ctx, on, y + 20, [{ l: '= RESTE LIBRE', v: r.lvl === 'wait' ? '—' : money(r.libre), big: true, fill: lv[0], fg: '#fff' }]);
    y += 36;
    // charges par personne
    y = sectionTitle(ctx, on, y, 'LES CHARGES');
    const ch = [];
    r.groupes.forEach((g) => {
      ch.push({ group: g.titre, right: `${g.faites}/${g.lignes.length} réglées · ${money(g.total)}` });
      g.lignes.forEach((c) => ch.push({ cells: [c.nom, money(c.prevu), c.dep ? money(c.dep) : '—', c.fait ? 'Réglée ✓' : 'Non cochée'], sub: c.dep > c.prevu ? [`dépassé de ${money(c.dep - c.prevu)}`, '#B91C1C'] : null, subCol: 0 }));
    });
    y = table(ctx, on, y, [{ t: 'CHARGE', w: IW - 600 }, { t: 'PRÉVU', w: 200, a: 'right' }, { t: 'DÉPENSÉ', w: 190, a: 'right' }, { t: 'ÉTAT', w: 210, a: 'center' }], ch);
    y += 36;
    if (r.depenses.length) {
      y = sectionTitle(ctx, on, y, 'DÉPENSES NOTÉES SUR LES CHARGES');
      y = table(ctx, on, y, [{ t: 'DATE', w: 160 }, { t: 'CHARGE', w: 220 }, { t: 'MOTIF ET JUSTIFICATIF', w: IW - 160 - 220 - 190 }, { t: 'MONTANT', w: 190, a: 'right' }],
        r.depenses.map((d) => ({ cells: [dateFr(d.date), d.charge, [d.motif, d.justif].filter(Boolean).join(' — '), money(d.montant)] })));
      y += 36;
    }
    y = sectionTitle(ctx, on, y, 'ENVELOPPES');
    y = table(ctx, on, y, [{ t: 'ENVELOPPE', w: IW - 640 }, { t: 'À METTRE', w: 220, a: 'right' }, { t: 'MIS ?', w: 170, a: 'center' }, { t: 'SOLDE ACTUEL', w: 250, a: 'right' }],
      r.enveloppes.map((e) => ({ cells: [e.label, money(e.prevu), e.fait ? 'Oui ✓' : 'Non', money(e.solde)] })));
    y += 36;
    if (r.imprevus.length) {
      y = sectionTitle(ctx, on, y, 'IMPRÉVUS (PRIS DANS LES ENVELOPPES)');
      y = table(ctx, on, y, [{ t: 'DATE', w: 160 }, { t: 'ENVELOPPE', w: 210 }, { t: 'MOTIF ET JUSTIFICATIF', w: IW - 160 - 210 - 190 }, { t: 'MONTANT', w: 190, a: 'right' }],
        r.imprevus.map((d) => ({ cells: [dateFr(d.date), d.env, [d.motif, d.justif].filter(Boolean).join(' — '), money(d.montant)] })));
      y += 36;
    }
    if (r.sorties.length) {
      y = sectionTitle(ctx, on, y, 'DÉPENSES SUR LE RESTE LIBRE');
      y = table(ctx, on, y, [{ t: 'DATE', w: 160 }, { t: 'MOTIF ET JUSTIFICATIF', w: IW - 160 - 190 }, { t: 'MONTANT', w: 190, a: 'right' }],
        r.sorties.map((d) => ({ cells: [dateFr(d.date), [d.motif, d.justif].filter(Boolean).join(' — '), money(d.montant)] })));
      y += 36;
    }
    if (r.loyer) {
      y = sectionTitle(ctx, on, y, `LOYER DU LOCATAIRE · ${r.loyer.verse ? `reçu ${money(r.loyer.montant)}` : 'pas encore reçu'}`);
      if (r.loyer.lignes.length) {
        y = table(ctx, on, y, [{ t: 'RÉPARTITION', w: IW - 400 }, { t: 'MONTANT', w: 220, a: 'right' }, { t: 'FAIT ?', w: 180, a: 'center' }],
          r.loyer.lignes.map((l) => ({ cells: [l.libelle, money(l.montant), l.fait ? 'Oui ✓' : 'Non'] })));
      }
      y += 36;
    }
    // pied
    if (on) { ctx.fillStyle = V.soft; ctx.fillRect(0, y, W, 110); ctx.textAlign = 'center'; ctx.font = F(700, 24); ctx.fillStyle = V.deep; ctx.fillText('Chaque franc a sa place.', W / 2, y + 50); ctx.font = F(600, 20); ctx.fillStyle = C.muted; ctx.fillText('Orly Gestion · suivi du foyer', W / 2, y + 82); ctx.textAlign = 'left'; }
    return y + 110;
  });
}

// ---------------- LOYER : reçu / relevé pour le locataire, répartition pour le foyer ----------------
function bandeau(ctx, on, kicker, title, sub, right) {
  if (on) {
    const g = ctx.createLinearGradient(0, 0, W, 220);
    g.addColorStop(0, '#8C0F2E'); g.addColorStop(1, '#A61A3D');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, 220);
    ctx.fillStyle = '#F0C987'; ctx.fillRect(0, 216, W, 4);
    ctx.fillStyle = '#FBE3E8'; ctx.font = F(700, 22); ctx.fillText(kicker, PAD, 64);
    ctx.fillStyle = '#fff'; ctx.font = F(800, 50); ctx.fillText(title, PAD, 132);
    ctx.font = F(600, 25); ctx.fillStyle = '#FBE3E8'; ctx.fillText(sub, PAD, 180);
    if (right) { ctx.textAlign = 'right'; ctx.font = F(600, 21); ctx.fillStyle = '#FBE3E8'; ctx.fillText(right, W - PAD, 64); ctx.textAlign = 'left'; }
  }
  return 260;
}
function parties(ctx, on, y, gauche, droite) {
  const w = (W - 2 * PAD - 24) / 2;
  [[gauche, PAD], [droite, PAD + w + 24]].forEach(([b, x]) => {
    if (on) {
      ctx.fillStyle = '#FCF1F3'; rr(ctx, x, y, w, 118, 18); ctx.fill();
      ctx.fillStyle = C.muted; ctx.font = F(700, 19); ctx.fillText(b[0], x + 24, y + 40);
      ctx.fillStyle = C.ink; ctx.font = F(800, 27); ctx.fillText(b[1], x + 24, y + 84);
    }
  });
  return y + 118 + 36;
}

export async function loyerRecuCanvas(r) {
  await fontsReady();
  const IW = W - 2 * PAD;
  const un = r.mois.length === 1;
  return compose((ctx, on) => {
    let y = bandeau(ctx, on, 'LOYER', un ? 'Reçu de loyer' : 'Relevé des loyers', un ? r.mois[0].label : `${r.mois[r.mois.length - 1].label} → ${r.mois[0].label}`, `Édité le ${r.edite}`);
    y = parties(ctx, on, y, ['BAILLEUR', r.bailleur], ['LOCATAIRE', r.locataire]);
    if (un) {
      const m = r.mois[0];
      if (on) {
        ctx.fillStyle = C.ink; ctx.font = F(600, 25);
        const t = `Reçu la somme de ${enLettres(m.recu)} francs CFA (${money(m.recu)}) au titre du loyer de ${m.label}.`;
        wrap(ctx, t, IW).forEach((ln, i) => ctx.fillText(ln, PAD, y + 26 + i * 38));
      }
      ctx.font = F(600, 25); y += wrap(ctx, `Reçu la somme de ${enLettres(m.recu)} francs CFA (${money(m.recu)}) au titre du loyer de ${m.label}.`, IW).length * 38 + 30;
      y = sectionTitle(ctx, on, y, 'VERSEMENTS');
      y = table(ctx, on, y, [{ t: 'DATE', w: IW - 300 }, { t: 'MONTANT', w: 300, a: 'right' }], m.versements.map((v) => ({ cells: [dateFr(v.date), money(v.montant)] })));
      y = recap(ctx, on, y + 20, [
        { l: 'Loyer du mois', v: money(m.du) },
        { l: 'Total reçu', v: money(m.recu), bold: true },
        m.reste > 0 ? { l: 'RESTE À PAYER', v: money(m.reste), big: true, fill: '#B42318', fg: '#fff' } : { l: 'SOLDÉ', v: '✓', big: true, fill: '#0E7A53', fg: '#fff' },
      ]);
    } else {
      const rows = r.mois.map((m) => ({ cells: [m.label, money(m.du), money(m.recu), m.reste > 0 ? money(m.reste) : 'Soldé ✓'] }));
      y = table(ctx, on, y, [{ t: 'MOIS', w: IW - 690 }, { t: 'LOYER', w: 230, a: 'right' }, { t: 'REÇU', w: 230, a: 'right' }, { t: 'RESTE', w: 230, a: 'right' }], rows);
      const T = r.mois.reduce((x, m) => ({ du: x.du + m.du, recu: x.recu + m.recu, reste: x.reste + m.reste }), { du: 0, recu: 0, reste: 0 });
      y = recap(ctx, on, y + 20, [
        { l: 'Total des loyers', v: money(T.du) },
        { l: 'Total reçu', v: money(T.recu), bold: true },
        T.reste > 0 ? { l: 'RESTE À PAYER', v: money(T.reste), big: true, fill: '#B42318', fg: '#fff' } : { l: 'TOUT EST SOLDÉ', v: '✓', big: true, fill: '#0E7A53', fg: '#fff' },
      ]);
    }
    y += 40;
    if (on) { ctx.fillStyle = '#FCF1F3'; ctx.fillRect(0, y, W, 100); ctx.textAlign = 'center'; ctx.font = F(600, 21); ctx.fillStyle = C.muted; ctx.fillText(`${r.bailleur} · merci pour votre règlement`, W / 2, y + 58); ctx.textAlign = 'left'; }
    return y + 100;
  });
}

export async function loyerRepartCanvas(r) {
  await fontsReady();
  const IW = W - 2 * PAD;
  return compose((ctx, on) => {
    let y = bandeau(ctx, on, 'FOYER · LOYER', 'Répartition du loyer', r.label, `Édité le ${r.edite}`);
    y = parties(ctx, on, y, ['REÇU DU LOCATAIRE', money(r.recu)], ['RÉPARTI', `${money(r.reparti)} · ${r.faits}/${r.lignes.length} fait${r.faits > 1 ? 's' : ''}`]);
    y = sectionTitle(ctx, on, y, "CE QU'ON FAIT DE L'ARGENT");
    y = table(ctx, on, y, [{ t: 'LIGNE', w: IW - 470 }, { t: 'MONTANT', w: 250, a: 'right' }, { t: 'ÉTAT', w: 220, a: 'center' }],
      r.lignes.map((l) => ({ cells: [l.libelle + (l.env ? ` → ${l.env}` : ''), money(l.montant), l.fait ? 'Fait ✓' : 'À faire'] })));
    const reste = r.recu - r.reparti;
    y = recap(ctx, on, y + 20, [
      { l: 'Reçu', v: money(r.recu) },
      { l: 'Réparti', v: money(r.reparti) },
      { l: reste === 0 ? 'TOUT EST RÉPARTI' : reste > 0 ? 'RESTE À RÉPARTIR' : 'DÉPASSEMENT', v: money(Math.abs(reste)), big: true, fill: reste === 0 ? '#0E7A53' : reste > 0 ? '#C2650A' : '#B42318', fg: '#fff' },
    ]);
    y += 40;
    if (on) { ctx.fillStyle = '#FCF1F3'; ctx.fillRect(0, y, W, 100); ctx.textAlign = 'center'; ctx.font = F(600, 21); ctx.fillStyle = C.muted; ctx.fillText('Orly Gestion · suivi du foyer', W / 2, y + 58); ctx.textAlign = 'left'; }
    return y + 100;
  });
}

// ---------------- Partage ----------------
export async function shareCanvas(canvas, filename, text) {
  const dataUrl = canvas.toDataURL('image/png');
  const b64 = dataUrl.split(',')[1];
  if (isNative) {
    const res = await Filesystem.writeFile({ path: filename, data: b64, directory: Directory.Cache });
    await Share.share({ title: filename, text, files: [res.uri], dialogTitle: 'Envoyer sur WhatsApp' });
    return;
  }
  const blob = await (await fetch(dataUrl)).blob();
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], text });
    return;
  }
  const a = document.createElement('a');
  a.href = dataUrl; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
}
