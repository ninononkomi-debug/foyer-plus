// Prix de revente : achat + transport/douane, partagés entre les pièces, + le gain voulu
import { num } from './format.js';
import { marketParam } from './market.js';

// frais : habitudes de départ, modifiables ; « pct » = % du prix d'achat ; null = pas encore connu
export const ORIGINES = [
  { k: 'gabon', nom: 'Gabon', type: 'f', frais: 2000, marge: 30, postes: [['Taxi aller', 1000], ['Taxi retour', 1000]] },
  { k: 'cameroun', nom: 'Cameroun', type: 'f', frais: 3000, marge: 50, postes: [['Groupage', 3000]] },
  { k: 'chine', nom: 'Chine', type: 'pct', frais: 60, marge: 100, postes: [['Transport et douane', '']] },
  { k: 'senegal', nom: 'Sénégal', type: 'f', frais: null, marge: 50, postes: [['Transport et douane', '']] },
  { k: 'france', nom: 'France', type: 'f', frais: null, marge: 50, postes: [['Transport et douane', '']] },
  { k: 'autre', nom: 'Autre pays', type: 'f', frais: null, marge: 50, postes: [['Transport et douane', '']] },
];
export function origines(s) {
  const p = marketParam(s).raw.prix || {};
  return ORIGINES.map((o) => ({ ...o, ...(p[o.k] || {}) }));
}
// postes de frais proposés dans un nouveau calcul
export function postesDe(o) {
  const base = ORIGINES.find((x) => x.k === o.k);
  const habituel = o.type === 'f' && o.frais !== null && o.frais !== base.frais;
  const l = habituel ? [['Transport', o.frais]] : base.postes;
  return [...l, ['Autres frais', '']].map(([nom, montant]) => ({ nom, montant }));
}

// toujours vers le haut : au 100 F sous 1 000 F, au 500 F au-dessus
export const arrondi = (n) => { const pas = n < 1000 ? 100 : 500; return Math.ceil(Math.round(n * 100) / 100 / pas) * pas; };
export const conseil = (cout, marge) => arrondi(cout * (1 + num(marge) / 100));
export const plancher = (cout) => Math.ceil(Math.round(cout * 100) / 100 / 100) * 100;

export const achatLigne = (l) => (l.mode === 'piece' ? num(l.qte) * num(l.achat) : num(l.achat));

// Les frais sont partagés selon la valeur d'achat de chaque article
export function calculLot(d) {
  const lignes = d.lignes || [];
  const achat = lignes.reduce((x, l) => x + achatLigne(l), 0);
  const frais = (d.frais || []).reduce((x, f) => x + num(f.montant), 0);
  const nb = lignes.reduce((x, l) => x + num(l.qte), 0);
  const out = lignes.map((l) => {
    const q = num(l.qte), a = achatLigne(l);
    if (!q || !a) return { ...l, ok: false };
    const part = frais * (a / achat);
    const cout = (a + part) / q;
    const conseille = conseil(cout, d.marge);
    const prix = num(l.pv) || conseille;
    return { ...l, ok: true, q, cout, part: part / q, conseille, prix, mini: plancher(cout), gain: prix - cout, gainTotal: (prix - cout) * q, rembourse: Math.ceil((cout * q) / prix - 1e-9) };
  });
  const ok = out.length > 0 && out.every((l) => l.ok);
  const vente = ok ? out.reduce((x, l) => x + l.prix * l.q, 0) : 0;
  return { lignes: out, achat, frais, total: achat + frais, nb, ok, vente, gain: ok ? vente - achat - frais : 0 };
}

// Repère pour un article ; les frais en F se partagent entre « nb » pièces
export function repere(o, achat, nb = 1) {
  if (o.frais === null || o.frais === '') return null;
  const frais = o.type === 'pct' ? (num(achat) * num(o.frais)) / 100 : num(o.frais) / Math.max(1, num(nb));
  const cout = num(achat) + frais;
  const prix = conseil(cout, o.marge);
  return { frais, cout, prix, gain: prix - cout };
}

export const PALIERS = [1000, 2000, 3000, 5000, 8000, 10000, 15000, 20000, 25000, 30000, 40000, 50000];
export const grille = (os, nb) => PALIERS.map((a) => [a, ...os.map((o) => repere(o, a, nb)?.prix ?? null)]);
export const fraisTexte = (o) => (o.frais === null || o.frais === '' ? 'à indiquer' : o.type === 'pct' ? `${o.frais} % de l'achat` : `${new Intl.NumberFormat('fr-FR').format(o.frais).replace(/[\u202f\u00a0]/g, ' ')} F`);
