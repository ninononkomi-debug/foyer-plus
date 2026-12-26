import React, { useState } from 'react';
import { Check, Plus, Minus, Search, Settings2, Send, FileText, HeartPulse, Pencil, Trash2, ShoppingCart, Flame } from 'lucide-react';
import { Share } from '@capacitor/share';
import { useStore } from '../lib/store.js';
import { isNative } from '../lib/security.js';
import { money, num, monthLabel, today, uid } from '../lib/format.js';
import { ScreenHead, Sheet, Field, MoneyInput, MonthNav, Empty, Confirm, useToast } from '../components/ui.jsx';
import { revenusFixes, periodeActuelle, chargeDepense } from './FoyerV2.jsx';
import {
  LIEUX, RAYONS, DEF, cfgRec, moisRec, catalogue, ligneDe, listeDeBase, totaux, equilibre, fumage, prevu, reel, trouve, texteListe, qteTxt, uniteTxt,
} from '../lib/courses.js';

const chargeQui = (s, re) => {
  for (const r of revenusFixes(s)) { const c = (r.data.charges || []).find((x) => re.test(x.nom || '')); if (c) return { r, c }; }
  return null;
};
const NOURRITURE = /nourrit|aliment|course|manger/i;
const TOILETTE = /toilette|hygi/i;

export default function Courses() {
  const s = useStore();
  const toast = useToast();
  const [mk, setMk] = useState(periodeActuelle());
  const [vue, setVue] = useState(() => (moisRec(s, periodeActuelle())?.data.lignes?.some((l) => l.ok) ? 'acheter' : 'preparer'));
  const [feuille, setFeuille] = useState(null);
  const [lieu, setLieu] = useState('marche');

  const cfg = cfgRec(s)?.data || {};
  const rec = moisRec(s, mk);
  const d = rec?.data || {};
  const lignes = d.lignes || [];
  const cNour = chargeQui(s, NOURRITURE), cToil = chargeQui(s, TOILETTE);
  const t = {
    budget: d.budget ?? (num(cNour?.c.montant) || DEF.budget),
    toilette: d.toilette ?? (num(cToil?.c.montant) || DEF.toilette),
    panier: d.panier ?? DEF.panier,
    fumCarton: cfg.fumCarton ?? DEF.fumCarton, fumKg: cfg.fumKg ?? DEF.fumKg,
  };
  const cat = catalogue(cfg);
  const T = totaux(lignes, t);

  // toujours relire la dernière version avant d'écrire
  const maj = (fn) => { const r = moisRec(s, mk); const base = r?.data || { mois: mk, lignes: [] }; s.save('courses', { ...base, ...fn(base) }, { id: r?.id }); };
  const majCfg = (fn) => { const r = cfgRec(s); const base = r?.data || {}; s.save('courses_cfg', { ...base, ...fn(base) }, { id: r?.id }); };
  const majLigne = (id, ch) => maj((b) => ({ lignes: b.lignes.map((l) => (l.id === id ? { ...l, ...ch } : l)) }));
  const retirer = (id) => maj((b) => ({ lignes: b.lignes.filter((l) => l.id !== id) }));
  const ajouter = (a, x = {}) => maj((b) => ({ lignes: [...(b.lignes || []).filter((l) => l.id !== a.id), { ...ligneDe(a), ...x }] }));
  const prixCat = (id, p) => majCfg((c) => (c.extra || []).some((e) => e.id === id)
    ? { extra: c.extra.map((e) => (e.id === id ? { ...e, p } : e)) } : { prix: { ...(c.prix || {}), [id]: p } });

  const ctx = { s, toast, mk, d, t, T, cat, cfg, lignes, lieu, setLieu, maj, majCfg, majLigne, retirer, ajouter, prixCat, setFeuille, setVue, cNour, cToil };
  const fermer = () => setFeuille(null);
  const L = feuille?.ligne && lignes.find((l) => l.id === feuille.ligne);
  return (
    <div className="screen crs">
      <ScreenHead title="Courses" sub="Je prépare, j'achète, je fais le bilan"
        right={<><button className="icon-btn" onClick={() => setFeuille({ k: 'sante' })} aria-label="Conseils santé"><HeartPulse size={22} /></button>
          <button className="icon-btn" onClick={() => setFeuille({ k: 'reglages' })} aria-label="Budgets"><Settings2 size={22} /></button></>} />
      <MonthNav value={mk} onChange={setMk} />
      <div className="seg3">{[['preparer', '1. Préparer'], ['acheter', '2. Acheter'], ['bilan', '3. Bilan']].map(([k, l]) => <button key={k} className={vue === k ? 'on' : ''} onClick={() => setVue(k)}>{l}</button>)}</div>
      <Jauge t={t} T={T} vue={vue} lieu={lieu} onClick={() => setFeuille({ k: 'reglages' })} />
      {vue === 'preparer' && <Preparer {...ctx} />}
      {vue === 'acheter' && <Acheter {...ctx} />}
      {vue === 'bilan' && <Bilan {...ctx} />}
      {feuille?.k === 'reglages' && <Reglages {...ctx} onClose={fermer} />}
      {feuille?.k === 'sante' && <Sante onClose={fermer} />}
      {feuille?.k === 'envoyer' && <Envoyer {...ctx} onClose={fermer} />}
      {feuille?.k === 'nouveau' && <Nouveau {...ctx} hors={feuille.hors} nom={feuille.nom} onClose={fermer} />}
      {L && <LigneSheet key={L.id} l={L} achat={feuille.achat} {...ctx} onClose={fermer} />}
    </div>
  );
}

// ---------- Compteur du budget, toujours visible ----------
function Jauge({ t, T, vue, lieu, onClick }) {
  const toil = lieu === 'toilette' && vue !== 'bilan';
  const x = toil ? T.toil : T.nour;
  const dispo = toil ? t.toilette : t.budget - t.panier;
  const achat = vue !== 'preparer';
  const v = achat ? x.paye : x.paye + x.reste;
  const reste = dispo - v;
  const fin = dispo - x.paye - x.reste;
  return (
    <button className={`crs-j ${reste < 0 ? 'bad' : ''}`} onClick={onClick}>
      <span className="crs-j1"><small>{achat ? 'Déjà dépensé' : 'Total de la liste'}</small><small>{reste < 0 ? 'Dépassé de' : 'Il reste'}</small></span>
      <span className="crs-j1"><b>{money(v)}</b><b className="r">{money(Math.abs(reste))}</b></span>
      <span className="crs-bar"><i style={{ width: `${Math.min(100, dispo > 0 ? (v / dispo) * 100 : 100)}%` }} /></span>
      <small>{toil ? `Budget toilette : ${money(dispo)}` : `${money(t.budget)} − panier ${money(t.panier)} = ${money(dispo)}`}</small>
      {achat && x.reste > 0 && <small>Encore à acheter : {money(x.reste)}. À la fin, {fin < 0 ? `dépassement de ${money(-fin)}` : `il restera ${money(fin)}`}.</small>}
    </button>
  );
}

const Lieux = ({ lieu, setLieu, T, achat }) => (
  <div className="crs-lieux">
    {LIEUX.map((l) => { const x = T.par[l.k]; return (
      <button key={l.k} className={lieu === l.k ? 'on' : ''} onClick={() => setLieu(l.k)} aria-pressed={lieu === l.k}>
        <b>{l.court}</b><small>{achat ? `${x.faits}/${x.nb}` : money(x.paye + x.reste)}</small>
      </button>); })}
  </div>
);

const Qte = ({ q, u, onChange }) => {
  const pas = u === 'kg' ? 0.5 : 1;
  return (
    <span className="crs-q">
      <button onClick={() => onChange(Math.max(pas, Math.round((num(q) - pas) * 100) / 100))} aria-label="Moins"><Minus size={16} /></button>
      <b>{qteTxt(q)}<small> {uniteTxt(q, u)}</small></b>
      <button onClick={() => onChange(Math.round((num(q) + pas) * 100) / 100)} aria-label="Plus"><Plus size={16} /></button>
    </span>
  );
};

// ---------- 1. Préparer ----------
function Preparer({ s, mk, cat, lignes, lieu, setLieu, T, maj, majLigne, retirer, ajouter, setFeuille, setVue, toast }) {
  const [q, setQ] = useState('');
  const [vider, setVider] = useState(false);
  const parId = Object.fromEntries(lignes.map((l) => [l.id, l]));
  const connus = new Set(cat.map((a) => a.id));
  const tous = [...cat, ...lignes.filter((l) => !connus.has(l.id))];
  const vus = q.trim() ? trouve(tous, q) : tous.filter((a) => a.lieu === lieu);
  const precedent = s.list('courses').filter((r) => r.data.mois < mk && r.data.lignes?.length).sort((a, b) => b.data.mois.localeCompare(a.data.mois))[0];
  const sansPrix = lignes.filter((l) => !num(l.p)).length;
  const reprendre = () => {
    maj(() => ({ lignes: precedent.data.lignes.filter((l) => !l.hors).map((l) => {
      const a = cat.find((x) => x.id === l.id);
      return { ...ligneDe(a || l, l.q), ...(l.fume ? { fume: l.fume } : {}) };
    }) }));
    toast(`Liste de ${monthLabel(precedent.data.mois)} reprise ✓`);
  };
  return (
    <>
      {!lignes.length && (
        <section className="card">
          <b>Par où commencer ?</b>
          {precedent && <button className="btn primary full" onClick={reprendre}>Reprendre ma liste de {monthLabel(precedent.data.mois)}</button>}
          <p className="small">Cocher une liste équilibrée pour :</p>
          <div className="row gap">{[[2, '2 personnes'], [5, '5 personnes']].map(([n, l]) => <button key={n} className={`btn ${precedent ? 'soft' : 'primary'} grow`} onClick={() => { maj(() => ({ lignes: listeDeBase(cat, n) })); toast(`Liste pour ${l} cochée ✓`); }}>{l}</button>)}</div>
          <p className="muted small">Ou cochez vous-même les articles ci-dessous.</p>
        </section>
      )}
      <label className="crs-find"><Search size={18} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un article" aria-label="Chercher un article" /></label>
      {!q.trim() && <Lieux lieu={lieu} setLieu={setLieu} T={T} />}
      {RAYONS.map((r) => {
        const as = vus.filter((a) => (RAYONS.includes(a.rayon) ? a.rayon : 'Autres') === r);
        if (!as.length) return null;
        return (
          <React.Fragment key={r}>
            {(lieu !== 'toilette' || q.trim()) && <h3 className="crs-r">{r}</h3>}
            <div className="card list">
              {as.map((a) => {
                const l = parId[a.id];
                return (
                  <div className={`crs-l ${l ? 'on' : ''}`} key={a.id}>
                    <button className="crs-m" onClick={() => (l ? retirer(a.id) : ajouter(a))} aria-pressed={!!l}>
                      <span className={`check ${l ? 'on' : ''}`}>{l && <Check size={16} strokeWidth={3} />}</span>
                      <span className="grow"><b>{a.nom}</b>
                        <small>{!!a.n && <em className="n">{num(a.p) ? 'budget proposé' : 'prix à mettre'}</em>}{!!a.d && <em className="d">doux pour l'estomac</em>}{!!a.x && <em className="x">à limiter pour l'estomac</em>}{q.trim() ? LIEUX.find((z) => z.k === a.lieu)?.court : ''}</small></span>
                      {!l && <span className="crs-p muted">{num(a.p) ? money(a.p) : '—'}</span>}
                    </button>
                    {l && (
                      <div className="crs-e">
                        <Qte q={l.q} u={l.u} onChange={(v) => majLigne(l.id, { q: v })} />
                        <button className="crs-p edit" onClick={() => setFeuille({ ligne: l.id })} aria-label={`Modifier ${l.nom}`}>{!!l.fume && <Flame size={15} />}{num(l.p) ? money(prevu(l)) : 'Mettre le prix'} <Pencil size={14} /></button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </React.Fragment>
        );
      })}
      {q.trim() && !vus.length && <p className="muted center">« {q} » n'est pas encore dans vos articles.</p>}
      <button className="btn soft full" onClick={() => setFeuille({ k: 'nouveau', nom: vus.length ? '' : q.trim() })}><Plus size={18} /> Ajouter un article</button>
      {lignes.length > 0 && (
        <>
          <section className="card">
            <b>Équilibre de la liste</b>
            <div className="crs-eq">{equilibre(lignes).map((e) => <div key={e.nom} className={e.ok ? 'ok' : ''}><span>{e.ok ? <Check size={15} strokeWidth={3} /> : <Plus size={15} strokeWidth={3} />}</span><p><b>{e.nom}</b>{!e.ok && <small>{e.aide}</small>}</p></div>)}</div>
          </section>
          {sansPrix > 0 && <div className="alert warn">{sansPrix} article{sansPrix > 1 ? 's' : ''} sans prix : le total n'est pas complet.</div>}
          <button className="btn primary full" onClick={() => setFeuille({ k: 'envoyer' })}><Send size={18} /> Envoyer la liste</button>
          <button className="btn ghost full" onClick={() => setVue('acheter')}><ShoppingCart size={18} /> Je pars faire les courses</button>
          <button className="link center" onClick={() => setVider(true)}>Tout décocher</button>
        </>
      )}
      {vider && <Confirm text="Décocher toute la liste de ce mois ?" yes="Tout décocher" onNo={() => setVider(false)} onYes={() => { maj(() => ({ lignes: [] })); setVider(false); }} />}
    </>
  );
}

// ---------- 2. Acheter ----------
function Acheter({ lignes, lieu, setLieu, T, t, maj, majLigne, setFeuille, setVue }) {
  if (!lignes.length) return <Empty icon={<ShoppingCart size={34} />} title="Aucune liste ce mois" text="Préparez d'abord votre liste, puis revenez ici pour cocher." action={<button className="btn primary" onClick={() => setVue('preparer')}>Préparer ma liste</button>} />;
  const L = LIEUX.find((x) => x.k === lieu);
  const ls = lignes.filter((l) => l.lieu === lieu).sort((a, b) => (!!a.ok - !!b.ok) || RAYONS.indexOf(a.rayon) - RAYONS.indexOf(b.rayon));
  const reste = ls.filter((l) => !l.ok).length;
  return (
    <>
      <Lieux lieu={lieu} setLieu={setLieu} T={T} achat />
      {L.papier && reste > 0 && (
        <section className="card">
          <p className="small">Au marché, gardez le téléphone rangé : prenez la feuille, puis cochez tout ici une fois rentrée.</p>
          <div className="row gap">
            <button className="btn soft grow sm" onClick={() => setFeuille({ k: 'envoyer' })}><FileText size={16} /> Ma feuille</button>
            <button className="btn soft grow sm" onClick={() => maj((b) => ({ lignes: b.lignes.map((l) => (l.lieu === lieu ? { ...l, ok: true } : l)) }))}><Check size={16} /> J'ai tout pris</button>
          </div>
        </section>
      )}
      {ls.length > 0 ? (
        <div className="card list">
          {ls.map((l) => (
            <div className={`crs-l buy ${l.ok ? 'fait' : ''}`} key={l.id}>
              <button className="crs-m" onClick={() => majLigne(l.id, { ok: !l.ok })} aria-pressed={!!l.ok}>
                <span className={`check ${l.ok ? 'on' : ''}`}>{l.ok && <Check size={18} strokeWidth={3} />}</span>
                <span className="grow"><b className={l.ok ? 'done-t' : ''}>{l.nom}</b><small>{qteTxt(l.rq ?? l.q)} {uniteTxt(l.rq ?? l.q, l.u)}{num(l.rp ?? l.p) && num(l.rq ?? l.q) !== 1 ? ` à ${money(l.rp ?? l.p)}` : ''}{l.fume ? ` · fumage ${money(fumage(l, t))}` : ''}{l.hors ? ' · pas prévu' : ''}</small></span>
              </button>
              <button className="crs-p edit" onClick={() => setFeuille({ ligne: l.id, achat: true })} aria-label={`Prix payé pour ${l.nom}`}>{reel(l) ? money(reel(l)) : 'Prix ?'} <Pencil size={14} /></button>
            </div>
          ))}
        </div>
      ) : <p className="muted center">Rien à prendre ici ce mois-ci.</p>}
      <button className="btn soft full" onClick={() => setFeuille({ k: 'nouveau', hors: true })}><Plus size={18} /> Achat pas prévu</button>
      <button className="btn primary full" onClick={() => setVue('bilan')}>Voir le bilan</button>
    </>
  );
}

// ---------- 3. Bilan ----------
function Bilan({ s, toast, mk, d, t, T, cat, lignes, maj, majCfg, setVue, setFeuille, cNour, cToil }) {
  if (!lignes.some((l) => l.ok)) return <Empty icon={<ShoppingCart size={34} />} title="Pas encore d'achat coché" text="Le bilan se remplit quand vous cochez vos achats." action={<button className="btn primary" onClick={() => setVue('acheter')}>Cocher mes achats</button>} />;
  const faits = lignes.filter((l) => l.ok);
  const manque = lignes.filter((l) => !l.ok);
  const prixChanges = faits.filter((l) => !l.hors && l.rp !== undefined && num(l.rp) !== num(l.p));
  const rows = [...LIEUX.filter((l) => l.k !== 'toilette').map((l) => [l.nom, T.par[l.k]]), ...(T.fum.nb ? [['Fumage', T.fum]] : [])].filter(([, x]) => x.prevu || x.paye);
  const maxi = Math.max(1, ...rows.map(([, x]) => Math.max(x.prevu, x.paye)));
  const solde = t.budget - t.panier - T.nour.paye;
  const libre = cNour ? num(cNour.c.montant) - chargeDepense(s, mk, cNour.r.id, cNour.c.id) : 0;
  const dejaNote = Object.values(d.notes || {}).reduce((x, id) => x + num(s.getRec(id)?.data.montant), 0);
  const aNoter = [
    ['courses', cNour, T.nour.paye, 'Courses du mois', `${T.nour.faits} articles achetés, liste cochée dans Courses`],
    ['panier', cNour, num(t.panier), 'Panier de la ménagère', 'Argent mis de côté pour le quotidien'],
    ['toilette', cToil, T.toil.paye, 'Produits de toilette', `${T.toil.faits} articles achetés, liste cochée dans Courses`],
  ];
  const terminer = () => {
    const notes = { ...(d.notes || {}) };
    let ok = 0;
    for (const [k, c, montant, motif, justif] of aNoter) {
      const ex = notes[k] && s.getRec(notes[k]);
      if (!c) continue;
      if (!montant) { if (ex) { s.remove(ex.id); delete notes[k]; } continue; }
      const data = { date: ex?.data.date || today(), montant, motif, justif, mois: mk, revenu: c.r.id, charge: c.c.id };
      notes[k] = s.save('depense_charge', data, ex ? { id: ex.id } : { shared: true }).id;
      ok++;
    }
    maj(() => ({ notes, clos: today() }));
    // les prix payés deviennent les prix du catalogue
    majCfg((c) => {
      const prix = { ...(c.prix || {}) };
      let extra = c.extra || [];
      for (const l of faits) {
        const p = num(l.rp ?? l.p);
        if (!p || !cat.some((a) => a.id === l.id)) continue;
        if (extra.some((e) => e.id === l.id)) extra = extra.map((e) => (e.id === l.id ? { ...e, p } : e)); else prix[l.id] = p;
      }
      return { prix, extra };
    });
    toast(ok ? 'Noté dans le budget ✓' : 'Courses terminées ✓');
  };
  return (
    <>
      <section className="card">
        <b>{solde < 0 ? `Budget dépassé de ${money(-solde)}` : `Il reste ${money(solde)} sur le budget`}</b>
        {rows.map(([nom, x]) => (
          <div className="crs-b" key={nom}>
            <p><span>{nom}</span><b>{money(x.paye)}</b></p>
            <span className="crs-bar"><i className={x.paye > x.prevu ? 'over' : ''} style={{ width: `${(x.paye / maxi) * 100}%` }} /></span>
            <small>prévu {money(x.prevu)}{x.paye > x.prevu ? `, soit ${money(x.paye - x.prevu)} de plus` : ''}</small>
          </div>
        ))}
        {T.toil.nb > 0 && <div className="kv"><span>Toilette (budget à part)</span><b>{money(T.toil.paye)} sur {money(t.toilette)}</b></div>}
      </section>
      {prixChanges.length > 0 && <section className="card"><b>Prix qui ont changé</b>{prixChanges.map((l) => <div className="kv" key={l.id}><span>{l.nom}</span><b className={num(l.rp) > num(l.p) ? 'neg' : 'pos'}>{money(l.p)} → {money(l.rp)}</b></div>)}</section>}
      {manque.length > 0 && <section className="card"><b>Pas acheté ({manque.length})</b><p className="muted small">{manque.map((l) => l.nom).join(', ')}</p></section>}
      <section className="card">
        <b>{d.clos ? 'Courses notées dans le budget' : 'Terminer les courses'}</b>
        {aNoter.filter((x) => x[2] > 0).map(([k, c, m, l]) => <div className="kv" key={k}><span>{l}<br /><small>{c ? `charge « ${c.c.nom} »` : 'aucune charge correspondante, ne sera pas noté'}</small></span><b>{money(m)}</b></div>)}
        {cNour && libre + dejaNote < T.nour.paye + num(t.panier) && <div className="alert warn">La charge « {cNour.c.nom} » sera dépassée ce mois-ci.</div>}
        <p className="muted small">Les prix payés seront aussi gardés pour le mois prochain.</p>
        <button className="btn primary full" onClick={terminer}>{d.clos ? 'Mettre à jour' : 'Terminer et noter dans mon budget'}</button>
      </section>
      <button className="btn ghost full" onClick={() => setFeuille({ k: 'envoyer' })}><Send size={18} /> Envoyer le bilan</button>
    </>
  );
}

// ---------- Feuilles ----------
const Nombre = ({ value, onChange }) => {
  const [v, setV] = useState(qteTxt(value));
  return <input inputMode="decimal" value={v} onChange={(e) => { const x = e.target.value.replace(/[^\d.,]/g, ''); setV(x); onChange(num(x)); }} />;
};
function LigneSheet({ l, achat, t, cat, majLigne, retirer, prixCat, onClose }) {
  const [q, setQ] = useState(achat ? l.rq ?? l.q : l.q);
  const [p, setP] = useState((achat ? l.rp ?? l.p : l.p) || '');
  const [fume, setFume] = useState(l.fume || null);
  const fumable = !!fume || !!cat.find((a) => a.id === l.id)?.f || ['Viande et volaille', 'Poisson et œufs'].includes(l.rayon);
  const ok = () => {
    if (achat) majLigne(l.id, { rq: num(q), rp: num(p), fume, ok: true });
    else { majLigne(l.id, { q: num(q), p: num(p), fume }); if (num(p)) prixCat(l.id, num(p)); }
    onClose();
  };
  return (
    <Sheet title={l.nom} onClose={onClose} footer={<div className="row gap"><button className="btn ghost danger-t" onClick={() => { retirer(l.id); onClose(); }} aria-label="Retirer de la liste"><Trash2 size={18} /></button><button className="btn primary grow" disabled={!num(q)} onClick={ok}>{achat ? "C'est acheté" : 'Enregistrer'}</button></div>}>
      <div className="row gap">
        <Field label={`Quantité (${l.u})`}><Nombre value={q} onChange={setQ} /></Field>
        <Field label={achat ? 'Prix payé (1)' : 'Prix (1)'}><MoneyInput value={p} onChange={setP} /></Field>
      </div>
      {fumable && (
        <Field label="Faire fumer ?">
          <div className="chips">
            {[[null, 'Non'], ['carton', `Au carton, ${money(t.fumCarton)}`], ['kg', `Au kilo, ${money(t.fumKg)}`]].map(([k, n]) => <button type="button" key={n} className={`chip ${(fume?.mode || null) === k ? 'on' : ''}`} onClick={() => setFume(k && { mode: k, n: k === 'kg' && l.u !== 'kg' ? 1 : num(q) || 1 })}>{n}</button>)}
          </div>
        </Field>
      )}
      {fume && <Field label={fume.mode === 'kg' ? 'Combien de kilos à fumer ?' : 'Combien de cartons ?'} help="Gardez toujours une part non fumée pour les estomacs fragiles."><Nombre key={fume.mode} value={fume.n} onChange={(n) => setFume({ ...fume, n })} /></Field>}
      <div className="kv big-kv"><span>Total</span><b>{money(num(q) * num(p) + fumage({ fume }, t))}</b></div>
    </Sheet>
  );
}
function Nouveau({ lieu, hors, nom: n0, cat, majCfg, ajouter, setLieu, toast, onClose }) {
  const [a, setA] = useState({ nom: n0 || '', lieu, rayon: lieu === 'toilette' ? 'Toilette' : 'Autres', u: 'pièce', p: '' });
  const up = (k, v) => setA((x) => ({ ...x, [k]: v }));
  const existe = a.nom.trim().length > 2 && trouve(cat, a.nom.trim())[0];
  const ok = () => {
    const x = { ...a, id: uid(), nom: a.nom.trim(), p: num(a.p) };
    majCfg((c) => ({ extra: [...(c.extra || []), x] }));
    ajouter(x, hors ? { hors: true, ok: true } : {});
    setLieu(x.lieu); toast('Ajouté ✓'); onClose();
  };
  return (
    <Sheet title={hors ? 'Achat pas prévu' : 'Nouvel article'} onClose={onClose} footer={<button className="btn primary full" disabled={!a.nom.trim() || (hors && !num(a.p))} onClick={ok}>Ajouter à ma liste</button>}>
      <Field label="Article"><input value={a.nom} onChange={(e) => up('nom', e.target.value)} autoFocus placeholder="Ex. Farine" /></Field>
      {existe && <button className="btn soft full" onClick={() => { ajouter(existe, hors ? { hors: true, ok: true } : {}); setLieu(existe.lieu); onClose(); }}>Prendre « {existe.nom} », déjà dans vos articles</button>}
      <Field label="Prix"><MoneyInput value={a.p} onChange={(v) => up('p', v)} /></Field>
      <Field label="Où ?"><div className="chips">{LIEUX.map((l) => <button type="button" key={l.k} className={`chip ${a.lieu === l.k ? 'on' : ''}`} onClick={() => setA({ ...a, lieu: l.k, rayon: l.k === 'toilette' ? 'Toilette' : a.rayon === 'Toilette' ? 'Autres' : a.rayon })}>{l.court}</button>)}</div></Field>
      <div className="row gap">
        <Field label="Rayon"><select value={a.rayon} onChange={(e) => up('rayon', e.target.value)}>{RAYONS.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Vendu par"><select value={a.u} onChange={(e) => up('u', e.target.value)}>{['pièce', 'kg', 'lot', 'paquet', 'boîte', 'carton', 'bouteille'].map((r) => <option key={r}>{r}</option>)}</select></Field>
      </div>
    </Sheet>
  );
}
function Reglages({ mk, t, maj, majCfg, onClose }) {
  const [v, setV] = useState(t);
  const up = (k) => (x) => setV((o) => ({ ...o, [k]: x }));
  return (
    <Sheet title={`Budgets de ${monthLabel(mk)}`} onClose={onClose} footer={<button className="btn primary full" onClick={() => {
      maj(() => ({ budget: num(v.budget), panier: num(v.panier), toilette: num(v.toilette) }));
      majCfg(() => ({ fumCarton: num(v.fumCarton), fumKg: num(v.fumKg) })); onClose();
    }}>Enregistrer</button>}>
      <Field label="Budget courses (nourriture et maison)"><MoneyInput value={v.budget} onChange={up('budget')} /></Field>
      <Field label="Panier de la ménagère" help="Retiré du budget avant de faire la liste.">
        <div className="chips">{[0, 10000, 20000].map((x) => <button type="button" key={x} className={`chip ${num(v.panier) === x ? 'on' : ''}`} onClick={() => up('panier')(x)}>{money(x)}</button>)}</div>
        <MoneyInput value={v.panier} onChange={up('panier')} />
      </Field>
      <div className="kv big-kv"><span>Reste pour les courses</span><b>{money(num(v.budget) - num(v.panier))}</b></div>
      <Field label="Budget produits de toilette (à part)"><MoneyInput value={v.toilette} onChange={up('toilette')} /></Field>
      <div className="row gap">
        <Field label="Fumage, un carton"><MoneyInput value={v.fumCarton} onChange={up('fumCarton')} /></Field>
        <Field label="Fumage, un kilo"><MoneyInput value={v.fumKg} onChange={up('fumKg')} /></Field>
      </div>
    </Sheet>
  );
}
function Envoyer({ mk, lignes, t, toast, onClose }) {
  const [l, setL] = useState('');
  const [occupe, setOccupe] = useState(false);
  const txt = texteListe(mk, lignes, t, l || undefined);
  const texte = async () => {
    try { await Share.share({ text: txt, dialogTitle: 'Envoyer sur WhatsApp' }); } catch (e) { /* partage annulé */ }
  };
  const pdf = async () => {
    setOccupe(true);
    try { const { pdfCourses } = await import('../lib/coursesPdf.js'); await pdfCourses(mk, lignes, t, l || undefined); } catch (e) { if (!/cancel/i.test(e?.message || '')) toast("Le PDF n'a pas pu être créé", 'err'); }
    setOccupe(false);
  };
  return (
    <Sheet title="Envoyer la liste" onClose={onClose} footer={<div className="row gap">
      <button className="btn soft grow" disabled={occupe} onClick={pdf}><FileText size={18} /> {occupe ? 'Préparation…' : 'PDF'}</button>
      {isNative ? <button className="btn primary grow" onClick={texte}><Send size={18} /> WhatsApp</button>
        : <a className="btn primary grow" href={`https://wa.me/?text=${encodeURIComponent(txt)}`} target="_blank" rel="noreferrer"><Send size={18} /> WhatsApp</a>}
    </div>}>
      <div className="chips">
        <button className={`chip ${!l ? 'on' : ''}`} onClick={() => setL('')}>Tout</button>
        {LIEUX.filter((x) => lignes.some((y) => y.lieu === x.k)).map((x) => <button key={x.k} className={`chip ${l === x.k ? 'on' : ''}`} onClick={() => setL(x.k)}>{x.court}</button>)}
      </div>
      <pre className="crs-txt">{txt.replace(/\*/g, '')}</pre>
      <p className="muted small">Le PDF a des cases à cocher et une colonne vide « Payé » : pratique à imprimer ou à recopier pour Venez-voir.</p>
    </Sheet>
  );
}
function Sante({ onClose }) {
  return (
    <Sheet title="Bien manger, estomac fragile" onClose={onClose}>
      <div className="alert warn">Aucun aliment ne guérit l'Helicobacter pylori. Il faut un test, puis un traitement prescrit par un médecin et pris jusqu'au bout, puis un test de contrôle.</div>
      <h3 className="crs-r">À mettre souvent dans l'assiette</h3>
      <ul className="crs-ul"><li>Riz, plantain bouilli, taro, patate douce, pomme de terre</li><li>Poisson, œufs, poulet ou dindon, bouillis, à l'étouffée ou au four</li><li>Carotte, gombo, courge, folong et épinards bien cuits</li><li>Banane douce, papaye, avocat, pastèque</li><li>Avoine et yaourt nature, si on les digère bien</li></ul>
      <h3 className="crs-r">À limiter</h3>
      <ul className="crs-ul"><li>Très salé : cubes, arôme, charcuterie, conserves</li><li>Fumé : gardez une part de volaille non fumée</li><li>Piment, poivre, friture, vinaigre, tomate concentrée, café : seulement si cela réveille les douleurs, chacun réagit différemment</li><li>Alcool et tabac : à éviter, surtout pendant le traitement</li></ul>
      <h3 className="crs-r">Au quotidien</h3>
      <ul className="crs-ul"><li>Petits repas réguliers, dîner 2 à 3 heures avant de se coucher</li><li>Eau potable, mains lavées, fruits et légumes bien lavés</li><li>Pas d'aspirine ni d'ibuprofène sans l'avis du médecin</li><li>Demandez au médecin si le reste de la famille doit être testé</li></ul>
      <div className="alert danger">Selles noires, sang dans les vomissements, douleur très forte, malaise : aux urgences tout de suite. Amaigrissement ou difficulté à avaler : consultez rapidement.</div>
    </Sheet>
  );
}
