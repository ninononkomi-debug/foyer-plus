import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Users, FileText, CalendarPlus, Check } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { money, num, today } from '../lib/format.js';
import { Sheet, Field, MoneyInput, useToast } from '../components/ui.jsx';
import { revenusFixes, periodeActuelle, bilanMois, chargeDepense, enveloppesFoyer, RecuSheet, JustifFields, hasJustif, IMP_ENVS } from './FoyerV2.jsx';

// ---------------------------------------------------------------------
// Le bouton « + » : une seule porte d'entrée pour noter l'argent.
// ---------------------------------------------------------------------
export default function NoterSheet({ go, isOrly, onClose }) {
  const s = useStore();
  const [step, setStep] = useState(null); // 'depense' | 'salaire'
  const [recu, setRecu] = useState(null);
  const rs = revenusFixes(s);
  const aller = (k) => { onClose(); go(k); };
  if (step === 'depense') return <DepenseGuidee onClose={onClose} />;
  if (recu) return <RecuSheet r={recu} mk={periodeActuelle()} onClose={onClose} />;
  return (
    <Sheet title="Qu'est-ce qui s'est passé ?" onClose={onClose}>
      <p className="noter-t in">DE L'ARGENT EST ENTRÉ</p>
      {step === 'salaire' ? (
        <div className="noter-grid">
          {rs.map((r) => <button key={r.id} className="noter-in" onClick={() => setRecu(r)}><b>Salaire {r.data.titulaire === 'monsieur' ? 'de Monsieur' : 'de moi'}</b><small>{money(r.data.montant)} prévu</small></button>)}
        </div>
      ) : (
        <div className="noter-grid">
          <button className="noter-in" onClick={() => (rs.length === 1 ? setRecu(rs[0]) : setStep('salaire'))}><b>Salaire reçu</b><small>Moi ou Monsieur</small></button>
          <button className="noter-in" onClick={() => aller('foyer:loyer')}><b>Loyer encaissé</b><small>Locataire</small></button>
          {isOrly && <button className="noter-in" onClick={() => aller('market:factures')}><b>Une cliente a payé</b><small>Avance ou solde</small></button>}
          <button className="noter-in" onClick={() => aller('argent:repartir')}><b>Autre somme</b><small>Cadeau, prime… à répartir</small></button>
        </div>
      )}
      <p className="noter-t out">DE L'ARGENT EST SORTI</p>
      <button className="noter-out" onClick={() => setStep('depense')}>
        <span className="noter-ico"><ArrowDownLeft size={20} /></span>
        <span className="grow"><b>J'ai payé / dépensé</b><small>Une seule entrée pour toutes les dépenses</small></span>
      </button>
      <p className="noter-t other">ENTRE PERSONNES · BOUTIQUE · AGENDA</p>
      <div className="noter-grid g3">
        <button className="noter-oth" onClick={() => aller('argent:dettes')}><Users size={18} />Prêt / emprunt</button>
        <button className="noter-oth" onClick={() => aller('argent:dettes')}><ArrowUpRight size={18} />Rembourser</button>
        {isOrly && <button className="noter-oth" onClick={() => aller('market:nouvelle')}><FileText size={18} />Facture</button>}
        <button className="noter-oth" onClick={() => aller('agenda')}><CalendarPlus size={18} />Tâche</button>
      </div>
    </Sheet>
  );
}

// Mots courants → charge correspondante
const SYN = [
  [/course|march[ée]|manger|nourrit|riz|viande|poisson|aliment|supermarch|cuisine|pain/i, /nourrit|course|manger|aliment/i],
  [/carbur|essence|gasoil|gazole|vidange|garage|pneu|voiture|auto|m[ée]cani/i, /voiture|carbur|v[ée]hic|auto/i],
  [/taxi|transport|bus|clando|moto/i, /taxi|transport/i],
  [/\beau\b|seeg|[ée]lectric|courant|compteur|facture d/i, /\beau\b|seeg|[ée]lectric|courant/i],
  [/wi-?fi|internet|forfait|data|box|airtel|moov/i, /wi-?fi|internet|t[ée]l[ée]phone/i],
  [/savon|toilette|hygi|d[ée]tergent|lessive/i, /toilette|produit|hygi/i],
  [/gaz\b|bouteille/i, /gaz/i],
  [/loyer|bail|propri/i, /loyer/i],
  [/tontine/i, /tontine/i],
  [/cr[ée]dit|banque|pr[êe]t|[ée]ch[ée]ance/i, /cr[ée]dit|pr[êe]t/i],
  [/famille|caisse|cotis/i, /famille|caisse/i],
];
export function suggereCharge(rs, motif) {
  const m = (motif || '').toLowerCase().trim();
  if (m.length < 3) return null;
  const all = rs.flatMap((r) => (r.data.charges || []).map((c) => ({ r, c })));
  for (const x of all) {
    const words = (x.c.nom || '').toLowerCase().split(/[^a-zà-ÿ0-9-]+/).filter((w) => w.length >= 4);
    if (words.some((w) => m.includes(w))) return x;
  }
  for (const [re, target] of SYN) if (re.test(m)) { const x = all.find((y) => target.test(y.c.nom || '')); if (x) return x; }
  return null;
}

// Une dépense, d'où que vienne l'argent : charge prévue, enveloppe, ou argent libre du mois
export function DepenseGuidee({ onClose }) {
  const s = useStore();
  const toast = useToast();
  const mk = periodeActuelle();
  const rs = revenusFixes(s);
  const b = bilanMois(s, mk);
  const env = enveloppesFoyer(s);
  const [d, setD] = useState({ date: today(), montant: '', motif: '', justif: '' });
  const [src, setSrc] = useState(null); // { k: 'charge', r, c } | { k: 'env', env } | { k: 'libre' }
  const [choisi, setChoisi] = useState(false);
  const up = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const sug = suggereCharge(rs, d.motif);
  const defaut = sug ? { k: 'charge', r: sug.r.id, c: sug.c.id } : b.libre >= num(d.montant) && b.libre > 0 ? { k: 'libre' } : { k: 'env', env: 'divers' };
  const cur = choisi && src ? src : defaut;
  const pick = (x) => { setSrc(x); setChoisi(true); };
  const chargeOf = (rid, cid) => { const r = rs.find((x) => x.id === rid); return { r, c: (r?.data.charges || []).find((x) => x.id === cid) }; };
  const sel = cur.k === 'charge' ? chargeOf(cur.r, cur.c) : null;
  const resteCharge = sel?.c ? num(sel.c.montant) - chargeDepense(s, mk, sel.r.id, sel.c.id) - num(d.montant) : 0;
  const ok = num(d.montant) > 0 && d.motif.trim() && hasJustif(d) && (cur.k !== 'charge' || sel?.c);
  const save = () => {
    if (!ok) return toast(!hasJustif(d) ? 'Ajoutez un justificatif : sans justificatif, pas de validation' : 'Complétez la dépense', 'err');
    const base = { date: d.date, montant: num(d.montant), motif: d.motif.trim(), justif: d.justif, mois: mk };
    if (cur.k === 'charge') s.save('depense_charge', { ...base, revenu: sel.r.id, charge: sel.c.id }, { shared: true });
    else if (cur.k === 'env') s.save('imprevu', { ...base, env: cur.env }, { shared: true });
    else s.save('sortie_libre', { ...base, dette: '' }, { shared: true });
    toast('Dépense enregistrée ✓');
    onClose();
  };
  const isSug = (x) => !choisi && sug && x.k === 'charge';
  return (
    <Sheet title="J'ai payé / dépensé" onClose={onClose} footer={<button className="btn primary full" disabled={!ok} onClick={save}>Enregistrer la dépense</button>}>
      <Field label="Montant"><MoneyInput value={d.montant} onChange={(v) => up('montant', v)} autoFocus /></Field>
      <Field label="Pour quoi ?"><input value={d.motif} onChange={(e) => up('motif', e.target.value)} placeholder="Ex. Courses, carburant, médicaments…" /></Field>
      <JustifFields d={d} up={up} />
      <Field label="Date"><input type="date" value={d.date} onChange={(e) => up('date', e.target.value)} /></Field>

      <h3 className="sec-t">D'où sort cet argent ?</h3>
      <button className={`src-opt ${cur.k === 'charge' ? 'on' : ''}`} onClick={() => pick(cur.k === 'charge' ? cur : (sug ? { k: 'charge', r: sug.r.id, c: sug.c.id } : { k: 'charge', r: rs[0]?.id, c: '' }))}>
        <span className="radio" />
        <span className="grow"><b>Une charge prévue{sel?.c ? ` · ${sel.c.nom}` : ''}</b>
          <small>{isSug(cur) ? `Proposé : « ${d.motif} » ressemble à ${sel.c.nom}. ` : ''}{sel?.c ? `Il restera ${money(resteCharge)} pour ${sel.c.nom}.` : 'Choisissez la charge ci-dessous.'}</small></span>
      </button>
      {cur.k === 'charge' && (
        <div className="src-sub">
          {rs.map((r) => (
            <div key={r.id}>
              <small className="muted">{r.data.titulaire === 'monsieur' ? 'Charges de Monsieur' : 'Mes charges'}</small>
              <div className="chips">{(r.data.charges || []).map((c) => <button type="button" key={c.id} className={`chip ${cur.r === r.id && cur.c === c.id ? 'on' : ''}`} onClick={() => pick({ k: 'charge', r: r.id, c: c.id })}>{c.nom}</button>)}</div>
            </div>
          ))}
        </div>
      )}
      <button className={`src-opt ${cur.k === 'env' ? 'on' : ''}`} onClick={() => pick({ k: 'env', env: cur.env || 'divers' })}>
        <span className="radio" />
        <span className="grow"><b>Une enveloppe (imprévu)</b><small>{IMP_ENVS.map(([k, l]) => `${l} ${money(env.tot[k] || 0)}`).join(' · ')}</small></span>
      </button>
      {cur.k === 'env' && <div className="src-sub chips">{IMP_ENVS.map(([k, l]) => <button type="button" key={k} className={`chip ${cur.env === k ? 'on' : ''}`} onClick={() => pick({ k: 'env', env: k })}>{l} · {money(env.tot[k] || 0)}</button>)}</div>}
      <button className={`src-opt ${cur.k === 'libre' ? 'on' : ''}`} onClick={() => pick({ k: 'libre' })}>
        <span className="radio" />
        <span className="grow"><b>L'argent libre du mois</b><small>Disponible : {b.lvl === 'wait' ? 'salaires pas encore notés' : money(b.libre)}</small></span>
      </button>
      {cur.k === 'libre' && num(d.montant) > Math.max(0, b.libre) && <div className="alert warn">C'est plus que l'argent libre du mois ({money(Math.max(0, b.libre))}). Le budget passera en orange.</div>}
      {cur.k === 'charge' && sel?.c && resteCharge < 0 && <div className="alert warn">Cette charge sera dépassée de {money(-resteCharge)}.</div>}
    </Sheet>
  );
}
