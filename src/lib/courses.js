// Courses du mois : catalogue, calculs et liste de base.
// Le catalogue de départ vient du cahier d'Orly ; ses prix et ses ajouts sont gardés
// dans un enregistrement « courses_cfg », chaque mois dans un enregistrement « courses ».
import { num, money, monthLabel, norm } from './format.js';

export const LIEUX = [
  { k: 'marche', nom: 'Venez-voir (marché)', court: 'Venez-voir', papier: true },
  { k: 'ckdo', nom: 'CKDO', court: 'CKDO' },
  { k: 'volaille', nom: 'Volaille et surgelés', court: 'Volaille' },
  { k: 'toilette', nom: 'Produits de toilette', court: 'Toilette' },
];
export const RAYONS = ['Légumes', 'Feuilles vertes', 'Fruits', 'Féculents', 'Légumes secs', 'Condiments', 'Poisson et œufs', 'Viande et volaille', 'Charcuterie', 'Épicerie', 'Lait et petit-déjeuner', 'Maison', 'Boissons', 'Toilette', 'Autres'];

// n : nouveau (absent du cahier, budget proposé) · d : doux pour l'estomac · x : à limiter pour l'estomac
// b : quantité dans la liste de base à 2 · g : quantité à 5 (sinon la même)
const A = (id, nom, lieu, rayon, u, p, o = {}) => ({ id, nom, lieu, rayon, u, p, ...o });
export const CATALOGUE = [
  // ---- Venez-voir
  A('tomate', 'Tomate', 'marche', 'Légumes', 'lot', 1000, { b: 1 }),
  A('carotte', 'Carotte', 'marche', 'Légumes', 'lot', 1000, { b: 1, d: 1 }),
  A('chou', 'Chou', 'marche', 'Légumes', 'pièce', 1000, { b: 1, n: 1 }),
  A('gombo', 'Gombo', 'marche', 'Légumes', 'lot', 1000, { b: 1, d: 1 }),
  A('aubergine', 'Aubergine', 'marche', 'Légumes', 'lot', 1000, { b: 1 }),
  A('poivron', 'Poivron', 'marche', 'Légumes', 'lot', 500, { b: 1 }),
  A('haricotvert', 'Haricots verts', 'marche', 'Légumes', 'lot', 1000, { n: 1, d: 1 }),
  A('concombre', 'Concombre', 'marche', 'Légumes', 'lot', 500, { n: 1 }),
  A('courge', 'Courge / potiron', 'marche', 'Légumes', 'pièce', 1000, { n: 1, d: 1 }),
  A('folong', 'Folong', 'marche', 'Feuilles vertes', 'lot', 1000, { b: 1, d: 1 }),
  A('oseille', 'Oseille', 'marche', 'Feuilles vertes', 'lot', 1000, {}),
  A('feuillemanioc', 'Feuilles de manioc', 'marche', 'Feuilles vertes', 'lot', 1000, { n: 1 }),
  A('epinard', 'Épinards', 'marche', 'Feuilles vertes', 'lot', 500, { n: 1, d: 1 }),
  A('bananedouce', 'Banane douce', 'marche', 'Fruits', 'lot', 1500, { b: 1, n: 1, d: 1 }),
  A('papaye', 'Papaye', 'marche', 'Fruits', 'pièce', 1000, { b: 1, n: 1, d: 1 }),
  A('pasteque', 'Pastèque', 'marche', 'Fruits', 'pièce', 2000, { n: 1, d: 1 }),
  A('avocat', 'Avocat', 'marche', 'Fruits', 'lot', 1000, { b: 1, n: 1, d: 1 }),
  A('mangue', 'Mangue (en saison)', 'marche', 'Fruits', 'lot', 1000, { n: 1 }),
  A('ananas', 'Ananas', 'marche', 'Fruits', 'pièce', 1000, { n: 1 }),
  A('orange', 'Orange / mandarine', 'marche', 'Fruits', 'lot', 1000, { n: 1 }),
  A('citron', 'Citron', 'marche', 'Fruits', 'lot', 500, { n: 1 }),
  A('atanga', 'Atanga (en saison)', 'marche', 'Fruits', 'lot', 1000, { n: 1 }),
  A('plantain', 'Banane plantain', 'marche', 'Féculents', 'régime', 5000, { b: 1, d: 1 }),
  A('patate', 'Patate douce', 'marche', 'Féculents', 'lot', 2000, { b: 1, d: 1 }),
  A('pdt', 'Pomme de terre', 'marche', 'Féculents', 'lot', 2000, { b: 1, d: 1 }),
  A('taro', 'Taro', 'marche', 'Féculents', 'lot', 1000, { b: 1, d: 1 }),
  A('attieke', 'Attiéké', 'marche', 'Féculents', 'lot', 2000, { g: 1 }),
  A('gari', 'Gari', 'marche', 'Féculents', 'lot', 1000, {}),
  A('batonmanioc', 'Bâton de manioc', 'marche', 'Féculents', 'lot', 1000, { n: 1 }),
  A('igname', 'Igname', 'marche', 'Féculents', 'pièce', 2000, { n: 1, d: 1 }),
  A('haricotrouge', 'Haricots rouges secs', 'marche', 'Légumes secs', 'kg', 1500, { n: 1 }),
  A('niebe', 'Niébé (cornille)', 'marche', 'Légumes secs', 'kg', 1500, { b: 1, g: 2, n: 1 }),
  A('lentille', 'Lentilles', 'marche', 'Légumes secs', 'kg', 1500, { n: 1 }),
  A('arachide', "Pâte d'arachide", 'marche', 'Légumes secs', 'pot', 500, { b: 1 }),
  A('oignon', 'Oignon', 'marche', 'Condiments', 'lot', 1000, { b: 1 }),
  A('ail', 'Ail', 'marche', 'Condiments', 'lot', 500, { b: 1 }),
  A('gingembre', 'Gingembre', 'marche', 'Condiments', 'lot', 500, { b: 1 }),
  A('poivre', 'Poivre noir', 'marche', 'Condiments', 'lot', 500, { x: 1 }),
  A('curry', 'Curry', 'marche', 'Condiments', 'lot', 500, {}),
  A('piment', 'Piment', 'marche', 'Condiments', 'lot', 500, { x: 1 }),
  A('arome', 'Arôme', 'marche', 'Condiments', 'pièce', 500, { x: 1 }),
  A('cube', 'Cube carré', 'marche', 'Condiments', 'paquet', 1500, { x: 1 }),
  A('persil', 'Persil', 'marche', 'Condiments', 'botte', 200, { b: 1, n: 1 }),
  A('celeri', 'Céleri', 'marche', 'Condiments', 'botte', 200, { b: 1, n: 1 }),
  A('ciboule', 'Ciboule / poireau', 'marche', 'Condiments', 'botte', 300, { n: 1 }),
  A('basilic', 'Basilic (massep)', 'marche', 'Condiments', 'botte', 200, { n: 1 }),
  A('thym', 'Thym et laurier', 'marche', 'Condiments', 'sachet', 300, { b: 1, n: 1 }),
  A('curcuma', 'Curcuma', 'marche', 'Condiments', 'sachet', 500, { n: 1 }),
  A('chocolat', 'Chocolat (odika)', 'marche', 'Condiments', 'lot', 1500, {}),
  A('maquereau', 'Maquereau', 'marche', 'Poisson et œufs', 'lot', 2000, { b: 1, d: 1 }),
  A('sardinemarche', 'Sardine (marché)', 'marche', 'Poisson et œufs', 'lot', 2000, { d: 1 }),
  A('bissap', 'Bissap', 'marche', 'Boissons', 'lot', 500, {}),
  A('sachets', 'Lot de sachets', 'marche', 'Maison', 'lot', 1000, { b: 1 }),
  // ---- CKDO
  A('oeufs', 'Œufs (plaquette de 30)', 'ckdo', 'Poisson et œufs', 'plaquette', 4000, { b: 1, n: 1, d: 1 }),
  A('sardinebelma', 'Sardine Belma', 'ckdo', 'Poisson et œufs', 'boîte', 575, { b: 2, g: 3 }),
  A('thon', 'Miettes de thon', 'ckdo', 'Poisson et œufs', 'boîte', 800, {}),
  A('avoine', 'Quaker (avoine)', 'ckdo', 'Lait et petit-déjeuner', 'boîte', 1800, { b: 1, d: 1 }),
  A('nido', 'Lait Nido', 'ckdo', 'Lait et petit-déjeuner', 'boîte', 5600, {}),
  A('bocage', 'Lait Bocage (poche)', 'ckdo', 'Lait et petit-déjeuner', 'poche', 4600, { b: 1, g: 0 }),
  A('yaourt', 'Yaourt nature', 'ckdo', 'Lait et petit-déjeuner', 'pack', 1500, { b: 1, n: 1, d: 1 }),
  A('vachequirit', 'Fromage Vache qui rit', 'ckdo', 'Lait et petit-déjeuner', 'boîte', 1200, {}),
  A('sucre', 'Sucre', 'ckdo', 'Épicerie', 'paquet', 1000, { b: 1 }),
  A('miel', 'Miel', 'ckdo', 'Épicerie', 'pot', 2500, { n: 1 }),
  A('spaghetti', 'Spaghetti', 'ckdo', 'Épicerie', 'paquet', 700, { b: 2, g: 3, d: 1 }),
  A('tomatespelees', 'Tomates pelées', 'ckdo', 'Épicerie', 'boîte', 825, {}),
  A('petitspoisp', 'Petits pois (petite boîte)', 'ckdo', 'Épicerie', 'boîte', 900, {}),
  A('petitspoisg', 'Petits pois (grande boîte)', 'ckdo', 'Épicerie', 'boîte', 1500, {}),
  A('haricotblanc', 'Haricots blancs (boîte)', 'ckdo', 'Épicerie', 'boîte', 2600, {}),
  A('cassoulet', 'Cassoulet', 'ckdo', 'Épicerie', 'boîte', 3875, { x: 1 }),
  A('huile', 'Huile de tournesol Cristal', 'ckdo', 'Épicerie', 'bidon', 3750, { b: 1 }),
  A('huilelitre', 'Huile (1 litre)', 'ckdo', 'Épicerie', 'litre', 1975, {}),
  A('vinaigre', 'Vinaigre', 'ckdo', 'Épicerie', 'bouteille', 900, { x: 1 }),
  A('mayonnaise', 'Mayonnaise', 'ckdo', 'Épicerie', 'pot', 2000, { x: 1 }),
  A('sel', 'Sel', 'ckdo', 'Épicerie', 'paquet', 1000, { x: 1 }),
  A('ph6', 'Papier hygiénique Doulisse (6)', 'ckdo', 'Maison', 'paquet', 1100, {}),
  A('ph12', 'Papier hygiénique Doulisse (12)', 'ckdo', 'Maison', 'paquet', 2200, { b: 1 }),
  A('essuietout', 'Essuie-tout Doulisse', 'ckdo', 'Maison', 'paquet', 1000, {}),
  A('vaisselle', 'Liquide vaisselle', 'ckdo', 'Maison', 'bouteille', 1000, { b: 1 }),
  A('javel', 'Javel Étoile', 'ckdo', 'Maison', 'bouteille', 950, { b: 1 }),
  A('poubelle', 'Sacs poubelle 50 L', 'ckdo', 'Maison', 'rouleau', 1600, { b: 1 }),
  A('eponge', 'Éponges', 'ckdo', 'Maison', 'paquet', 500, { b: 1 }),
  // ---- Volaille et surgelés
  A('riz', 'Riz', 'volaille', 'Féculents', 'sac', 4500, { b: 1, g: 2, d: 1 }),
  A('cuisse', 'Cuisses de poulet (carton)', 'volaille', 'Viande et volaille', 'carton', 10500, { b: 1, d: 1, f: 1 }),
  A('ailes', 'Ailes de poulet (carton)', 'volaille', 'Viande et volaille', 'carton', 13500, { f: 1 }),
  A('dindon', 'Dindon', 'volaille', 'Viande et volaille', 'kg', 2350, { b: 2, d: 1, f: 1 }),
  A('pouledure', 'Poule dure', 'volaille', 'Viande et volaille', 'kg', 1750, { f: 1 }),
  A('hachee', 'Viande hachée', 'volaille', 'Viande et volaille', 'paquet', 1800, { b: 1 }),
  A('rognon', 'Rognon', 'volaille', 'Viande et volaille', 'kg', 1350, {}),
  A('queue', 'Queue', 'volaille', 'Viande et volaille', 'kg', 3350, { x: 1, f: 1 }),
  A('cotis', 'Côtis', 'volaille', 'Viande et volaille', 'kg', 0, { f: 1 }),
  A('hamburger', 'Hamburger', 'volaille', 'Viande et volaille', 'paquet', 850, {}),
  A('poissoncarton', 'Poisson (carton)', 'volaille', 'Poisson et œufs', 'carton', 10000, { g: 1, d: 1, f: 1 }),
  A('poisson', 'Poisson (petit lot)', 'volaille', 'Poisson et œufs', 'lot', 3500, { b: 1, g: 0, d: 1, f: 1 }),
  A('saucisse', 'Saucisse', 'volaille', 'Charcuterie', 'paquet', 700, { x: 1 }),
  A('toulouse', 'Saucisse de Toulouse', 'volaille', 'Charcuterie', 'paquet', 3750, { x: 1 }),
  A('saucisson', 'Saucisson', 'volaille', 'Charcuterie', 'pièce', 1600, { x: 1 }),
  A('frite', 'Frites surgelées', 'volaille', 'Épicerie', 'paquet', 1650, { x: 1 }),
  A('concentre', 'Tomate concentrée', 'volaille', 'Épicerie', 'lot', 2000, { b: 1, x: 1 }),
  A('beurre', 'Beurre', 'volaille', 'Lait et petit-déjeuner', 'pièce', 900, { b: 1 }),
  A('savonliquide', 'Savon liquide', 'volaille', 'Maison', 'bouteille', 1200, {}),
  A('savonmachine', 'Savon machine', 'volaille', 'Maison', 'paquet', 1000, { b: 1 }),
  A('soupline', 'Soupline', 'volaille', 'Maison', 'bouteille', 1250, {}),
  // ---- Toilette (budget à part)
  A('dentifrice', 'Dentifrice', 'toilette', 'Toilette', 'tube', 1800, {}),
  ...[['brosse', 'Brosses à dents', 'pièce'], ['savoncorps', 'Savon de toilette', 'pièce'], ['geldouche', 'Gel douche', 'flacon'], ['shampoing', 'Shampoing', 'flacon'],
    ['laitcorps', 'Lait de corps', 'flacon'], ['deodorant', 'Déodorant', 'pièce'], ['serviettes', 'Serviettes hygiéniques', 'paquet'], ['coton', 'Coton', 'paquet'],
    ['cotontige', 'Cotons-tiges', 'boîte'], ['rasoir', 'Rasoirs', 'paquet'], ['mouchoirs', 'Mouchoirs', 'paquet']]
    .map(([id, nom, u]) => A(id, nom, 'toilette', 'Toilette', u, 0, { n: 1 })),
];

export const DEF = { budget: 110000, panier: 10000, toilette: 25000, fumCarton: 5000, fumKg: 1000 };

const plusAncien = (l) => l.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''))[0];
export const cfgRec = (s) => plusAncien(s.list('courses_cfg'));
export const moisRec = (s, mk) => plusAncien(s.list('courses').filter((r) => r.data.mois === mk));

export function catalogue(cfg = {}) {
  const prix = cfg.prix || {};
  return [...CATALOGUE, ...(cfg.extra || [])]
    .filter((a) => !(cfg.masques || []).includes(a.id))
    .map((a) => (prix[a.id] !== undefined ? { ...a, p: prix[a.id], n: 0 } : a));
}
export const ligneDe = (a, q = 1) => ({ id: a.id, nom: a.nom, lieu: a.lieu, rayon: a.rayon, u: a.u, q, p: num(a.p) });
const qBase = (a, pers) => (pers > 2 ? a.g ?? a.b : a.b) || 0;
export const listeDeBase = (cat, pers = 2) => cat.filter((a) => qBase(a, pers)).map((a) => ligneDe(a, qBase(a, pers)));

// ---------- Calculs ----------
export const fumage = (l, t) => (!l.fume ? 0 : num(l.fume.n) * (l.fume.mode === 'carton' ? num(t.fumCarton) : num(t.fumKg)));
export const prevu = (l) => (l.hors ? 0 : Math.round(num(l.q) * num(l.p)));
export const reel = (l) => Math.round(num(l.rq ?? l.q) * num(l.rp ?? l.p));
export function totaux(lignes, t) {
  const z = () => ({ prevu: 0, paye: 0, nb: 0, faits: 0, reste: 0 });
  const par = Object.fromEntries(LIEUX.map((l) => [l.k, z()]));
  const fum = z();
  for (const l of lignes) {
    const x = par[l.lieu] || par.marche;
    const f = fumage(l, t);
    x.nb++; x.prevu += prevu(l);
    if (!l.hors) fum.prevu += f;
    if (l.ok) { x.faits++; x.paye += reel(l); fum.paye += f; } else { x.reste += reel(l); fum.reste += f; }
    if (f) fum.nb++;
  }
  const nour = z();
  for (const x of [par.marche, par.ckdo, par.volaille, fum]) for (const k of ['prevu', 'paye', 'reste']) nour[k] += x[k];
  for (const x of [par.marche, par.ckdo, par.volaille]) { nour.nb += x.nb; nour.faits += x.faits; }
  return { par, fum, nour, toil: par.toilette };
}

// Ce qui manque pour une alimentation équilibrée
export function equilibre(lignes) {
  const nb = (...r) => lignes.filter((l) => r.includes(l.rayon)).length;
  const a = (...ids) => lignes.some((l) => ids.includes(l.id));
  return [
    { nom: 'Fruits', ok: nb('Fruits') >= 2, aide: 'au moins 2 sortes : banane douce, papaye, avocat…' },
    { nom: 'Légumes', ok: nb('Légumes') >= 4, aide: 'au moins 4 sortes' },
    { nom: 'Feuilles vertes', ok: nb('Feuilles vertes') >= 1, aide: 'folong, épinards, feuilles de manioc…' },
    { nom: 'Légumes secs', ok: a('niebe', 'haricotrouge', 'lentille', 'haricotblanc'), aide: 'niébé, haricots ou lentilles : nourrissants et pas chers' },
    { nom: 'Poisson ou œufs', ok: nb('Poisson et œufs') >= 1, aide: 'pour varier de la viande' },
    { nom: 'Peu de charcuterie', ok: nb('Charcuterie') <= 1, aide: 'saucisse et saucisson : une seule sorte par mois' },
  ];
}

export const trouve = (cat, txt) => { const n = norm(txt); return cat.filter((a) => norm(a.nom).includes(n)); };
export const qteTxt = (q) => String(q).replace('.', ',');
export const uniteTxt = (q, u) => (num(q) >= 2 && !/^kg$|x$/.test(u) ? `${u}s` : u);

// ---------- Texte WhatsApp ----------
export function texteListe(mk, lignes, t, lieu) {
  const out = [`*Courses de ${monthLabel(mk)}*`];
  for (const L of LIEUX.filter((x) => !lieu || x.k === lieu)) {
    const ls = lignes.filter((l) => l.lieu === L.k);
    if (!ls.length) continue;
    out.push('', `*${L.nom}* : ${money(ls.reduce((x, l) => x + reel(l), 0))}`);
    ls.forEach((l) => out.push(`${l.ok ? '✅' : '▫️'} ${l.nom} × ${qteTxt(l.rq ?? l.q)} : ${reel(l) ? money(reel(l)) : 'prix à voir'}${l.fume ? ` (à fumer : ${money(fumage(l, t))})` : ''}`));
  }
  const T = totaux(lignes, t);
  if (!lieu) {
    out.push('');
    if (T.fum.nb) out.push(`Fumage : ${money(T.fum.paye + T.fum.reste)}`);
    out.push(`Panier de la ménagère : ${money(t.panier)}`);
    out.push(`*Total courses + panier : ${money(T.nour.paye + T.nour.reste + num(t.panier))}* sur ${money(t.budget)}`);
    if (T.toil.nb) out.push(`Toilette (à part) : ${money(T.toil.paye + T.toil.reste)}`);
  }
  return out.join('\n');
}
