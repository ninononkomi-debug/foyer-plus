// OrlyMarket : factures, clientes, encaissements et répartition du bénéfice
import { num, today, monthKey, uid } from './format.js';
import { LOCAL_MODE } from '../config.js';

export const PARTS = [
  { k: 'relance', label: 'Relance du commerce', short: 'Relance', color: '#D3145A', help: 'Nouveaux stocks, publicité, matériel' },
  { k: 'epargne', label: 'Épargne', short: 'Épargne', color: '#0F8A55', help: 'Mise de côté, à ne pas toucher' },
  { k: 'charges', label: 'Charges', short: 'Charges', color: '#B7700A', help: 'Transport, emballages, crédit internet, frais Mobile Money' },
  { k: 'moi', label: 'Pour moi', short: 'Pour moi', color: '#2563A8', help: 'Mes dépenses personnelles' },
];
export const DEFAULT_PCT = { relance: 35, epargne: 25, charges: 25, moi: 15 };
export const CAPITAL = { k: 'capital', label: 'Capital à racheter', short: 'Capital', color: '#18131A', help: "Prix fournisseur récupéré : il sert à racheter la marchandise" };

export const ARTICLE_ST = [
  ['route', 'En route'],
  ['dispo', 'Disponible'],
  ['livre', 'Livré'],
];
export const MODES = [['especes', 'Espèces'], ['airtel', 'Airtel Money'], ['moov', 'Moov Money'], ['virement', 'Virement']];

export function marketParam(s) {
  const p = s.list('om_param')[0];
  const d = p?.data || {};
  return {
    rec: p,
    parts: { ...DEFAULT_PCT, ...(d.parts || {}) },
    debut: d.debut || `${monthKey(today())}-01`,
    boutique: {
      nom: 'OrlyMarket', slogan: 'Boutique en ligne', whatsapp: '', adresse: 'Libreville', airtel: '', moov: '',
      merci: 'Merci pour votre confiance ! Votre satisfaction, notre priorité.',
      ...(d.boutique || {}),
    },
    raw: d,
  };
}
export function saveMarketParam(s, patch) {
  const p = s.list('om_param')[0];
  s.save('om_param', { ...(p?.data || {}), ...patch }, { id: p?.id, shared: false });
}

// ---------- Factures ----------
export function factTotals(f) {
  const d = f.data || f;
  const lignes = d.lignes || [];
  const sousTotal = lignes.reduce((x, l) => x + num(l.qte || 1) * num(l.pv), 0);
  const remise = Math.min(sousTotal, Math.round(d.remise_type === 'pct' ? (sousTotal * num(d.remise)) / 100 : num(d.remise)));
  const total = sousTotal - remise + num(d.livraison);
  const paye = (d.paiements || []).reduce((x, p) => x + num(p.montant), 0);
  const achat = lignes.reduce((x, l) => x + num(l.qte || 1) * num(l.pa), 0);
  const cout = achat + num(d.frais);
  const benef = total - cout;
  const reste = Math.max(0, total - paye);
  const statut = total > 0 && paye >= total ? 'paid' : paye > 0 ? 'part' : 'unpaid';
  const sts = lignes.map((l) => l.statut || 'route');
  const livraison = !sts.length ? 'route' : sts.every((x) => x === 'livre') ? 'livre' : sts.some((x) => x === 'route') ? 'route' : sts.every((x) => x !== 'route') && sts.some((x) => x === 'dispo') ? 'dispo' : 'route';
  return { sousTotal, remise, total, paye, reste, achat, cout, benef, statut, livraison, nb: lignes.reduce((x, l) => x + num(l.qte || 1), 0) };
}
export const STATUT_LABEL = { paid: 'Soldée', part: 'Acompte versé', unpaid: 'Non payée' };
export const LIV_LABEL = { route: 'En route', dispo: 'Disponible', livre: 'Livrée' };

export function nextNumero(s, date = today()) {
  const y = date.slice(0, 4);
  let max = 0;
  for (const f of s.list('facture')) {
    const m = String(f.data.numero || '').match(/^OM-(\d{4})-(\d+)$/);
    if (m && m[1] === y) max = Math.max(max, Number(m[2]));
  }
  return `OM-${y}-${String(max + 1).padStart(4, '0')}`;
}

export function clienteName(s, f) {
  const c = f.data.cliente ? s.getRec(f.data.cliente) : null;
  return c?.data.nom || f.data.client_nom || 'Cliente';
}

export function clienteStats(s, cid) {
  const fs = s.list('facture').filter((f) => f.data.cliente === cid);
  let total = 0, paye = 0, reste = 0;
  let last = '';
  for (const f of fs) {
    const t = factTotals(f);
    total += t.total; paye += t.paye; reste += t.reste;
    if (f.data.date > last) last = f.data.date;
  }
  const oldestUnpaid = fs.filter((f) => factTotals(f).reste > 0).map((f) => f.data.date).sort()[0] || null;
  return { factures: fs, nb: fs.length, total, paye, reste, last, oldestUnpaid };
}

// ---------- Encaissements et caisses ----------
// Chaque paiement reçu est découpé : part « capital » (prix fournisseur récupéré)
// et part « bénéfice », elle-même répartie selon les pourcentages.
export function encaissements(s) {
  const out = [];
  for (const f of s.list('facture')) {
    const t = factTotals(f);
    const ratio = t.total > 0 ? Math.max(0, Math.min(1, t.benef / t.total)) : 0;
    for (const p of f.data.paiements || []) {
      const m = num(p.montant);
      out.push({ facture: f, date: p.date, montant: m, benef: m * ratio, capital: m * (1 - ratio), mode: p.mode });
    }
  }
  return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}

// Répartition du bénéfice d'une facture : montant de chaque part + case « mis de côté »
// Montants ronds (au millier) : chaque part est arrondie à 1 000 F près ;
// la part « Relance » prend l'écart pour que le total = bénéfice arrondi.
export const round1000 = (n) => Math.round(num(n) / 1000) * 1000;
export function repartFacture(s, f, pct = marketParam(s).parts) {
  const t = factTotals(f);
  const benef = Math.max(0, t.benef);
  const r = f.data.repart || {};
  const m = {};
  PARTS.forEach((p) => { m[p.k] = round1000((benef * num(pct[p.k])) / 100); });
  const autres = PARTS.filter((p) => p.k !== 'relance').reduce((x, p) => x + m[p.k], 0);
  m.relance = Math.max(0, round1000(benef) - autres);
  return PARTS.map((p) => ({ ...p, pct: pct[p.k], montant: m[p.k], fait: !!r[p.k]?.fait, date: r[p.k]?.date || null }));
}
export function toggleRepart(s, f, k) {
  const parts = repartFacture(s, f);
  const p = parts.find((x) => x.k === k);
  const r = { ...(f.data.repart || {}) };
  if (p.fait) delete r[k];
  else r[k] = { fait: true, montant: p.montant, date: today() };
  s.save('facture', { ...f.data, repart: r }, { id: f.id });
}

// Enveloppes : ce qui a été coché dans les factures, moins ce qui a été utilisé
export function caisses(s) {
  const pct = marketParam(s).parts;
  const res = {};
  PARTS.forEach((p) => { res[p.k] = { in: 0, out: 0, aFaire: 0 }; });
  for (const f of s.list('facture')) {
    for (const p of repartFacture(s, f, pct)) {
      if (p.fait) res[p.k].in += p.montant; else res[p.k].aFaire += p.montant;
    }
  }
  for (const k of Object.keys(res)) res[k].adj = 0;
  for (const m of s.list('om_mouvement')) if (res[m.data.part]) { if (m.data.ajust) res[m.data.part].adj -= num(m.data.montant); else res[m.data.part].out += num(m.data.montant); }
  const bl = marketParam(s).raw.bloque || {};
  for (const k of Object.keys(res)) { res[k].solde = res[k].in - res[k].out + res[k].adj; res[k].bloque = num(bl[k]); }
  return res;
}

export function marketMonth(s, mk) {
  let ca = 0, benef = 0, nb = 0, encaisse = 0, benefEnc = 0, reste = 0;
  for (const f of s.list('facture')) {
    const t = factTotals(f);
    if (monthKey(f.data.date) === mk) { ca += t.total; benef += t.benef; nb++; }
    reste += t.reste;
  }
  for (const e of encaissements(s)) if (e.date && monthKey(e.date) === mk) { encaisse += e.montant; benefEnc += e.benef; }
  return { ca, benef, nb, encaisse, benefEnc, reste };
}

// ---------- Reprise des anciennes ventes Foyer+ ----------
export function migrateOldSales(s) {
  const old = s.list('om_vente').filter((v) => v.owner_id === s.user?.id);
  if (!old.length) return 0;
  const byName = {};
  for (const c of s.list('cliente')) byName[(c.data.nom || '').toLowerCase().trim()] = c.id;
  const sorted = [...old].sort((a, b) => (a.data.date || '').localeCompare(b.data.date || ''));
  for (const v of sorted) {
    const d = v.data;
    const key = (d.client || 'Cliente').toLowerCase().trim();
    if (!byName[key]) byName[key] = s.save('cliente', { nom: d.client || 'Cliente', telephone: d.telephone || '' }, { shared: false }).id;
    const q = Math.max(1, num(d.quantite) || 1);
    const paid = d.statut === 'paye' ? num(d.facture) : d.statut === 'partiel' ? num(d.recu) : 0;
    s.save('facture', {
      numero: nextNumero(s, d.date || today()), date: d.date || today(), cliente: byName[key],
      lignes: [{ id: uid(), designation: d.produit || 'Article', qte: q, pv: num(d.facture) / q, pa: num(d.fournisseur) / q, statut: 'livre' }],
      livraison: 0, frais: num(d.frais), note: d.note || '',
      paiements: paid > 0 ? [{ id: uid(), date: d.date || today(), montant: paid, mode: 'especes' }] : [],
      repris: true,
    }, { shared: false });
    s.remove(v.id);
  }
  return old.length;
}

// ---------- Remise à zéro demandée par Orly (28/11/2026) ----------
// Supprime toutes les factures et sorties d'enveloppes (une copie est gardée dans « om_archive »),
// garde les clientes et les pourcentages, et repart avec l'épargne réelle : 15 000 F dont 10 000 F bloqués.
export function resetMarket(s) {
  if (!LOCAL_MODE && (!s.lastSyncAt || s.syncError)) return 0;
  const prm = marketParam(s);
  if (prm.raw.reset1128) return 0;
  const fs = s.list('facture'), mv = s.list('om_mouvement'), ov = s.list('om_vente');
  const pack = (l) => l.map((r) => ({ id: r.id, data: r.data }));
  s.save('om_archive', { date: today(), motif: 'Remise à zéro OrlyMarket', factures: pack(fs), mouvements: pack(mv), ventes: pack(ov) }, { shared: false });
  for (const r of [...fs, ...mv, ...ov]) s.remove(r.id);
  s.save('om_mouvement', { part: 'epargne', montant: -15000, motif: 'Solde de départ (nouvelle base)', ajust: true, avant: 0, reel: 15000, date: today() }, { shared: false });
  saveMarketParam(s, { reset1128: today(), bloque: { ...(prm.raw.bloque || {}), epargne: 10000 } });
  return fs.length + 1;
}

// ---------- Emprunts pour passer les commandes ----------
// Un emprunt est une dette « Je dois » (Foyer › Dettes) ; une ou plusieurs factures y sont rattachées.
export const detteResteM = (d) => Math.max(0, num(d.data.montant) - (d.data.remboursements || []).reduce((x, r) => x + num(r.montant), 0));
export function empruntsOuverts(s) {
  return s.list('dette').filter((d) => (d.data.type || 'dette') === 'dette' && (d.data.source === 'market' || detteResteM(d) > 0))
    .sort((a, b) => (b.data.date || '').localeCompare(a.data.date || ''));
}
export function empruntStats(s, d) {
  const fs = s.list('facture').filter((f) => f.data.emprunt === d.id);
  let fournisseur = 0, couvert = 0, benef = 0;
  for (const f of fs) {
    const t = factTotals(f);
    fournisseur += t.achat;
    benef += t.benef;
    couvert += Math.min(t.paye, t.achat); // ce que les clientes ont déjà payé, dans la limite du prix fournisseur
  }
  const rendu = (d.data.remboursements || []).reduce((x, r) => x + num(r.montant), 0);
  const reste = Math.max(0, num(d.data.montant) - rendu);
  return { factures: fs, fournisseur, benef, couvert, rendu, reste, peutRendre: Math.max(0, Math.min(reste, couvert - rendu)) };
}
