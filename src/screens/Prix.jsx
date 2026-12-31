import React, { useState } from 'react';
import { Calculator, ChevronRight, Plus, Send, Settings2, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { money, num, today, dateFr, uid } from '../lib/format.js';
import { saveMarketParam } from '../lib/market.js';
import { origines, postesDe, calculLot, repere, grille, fraisTexte } from '../lib/prix.js';
import { Sheet, Field, MoneyInput, Confirm, useToast } from '../components/ui.jsx';

const F = (n) => money(Math.round(n));

export function Prix({ open }) {
  const s = useStore();
  const [achat, setAchat] = useState(10000);
  const os = origines(s);
  const lots = s.list('om_prix').sort((a, b) => (b.data.date || '').localeCompare(a.data.date || ''));
  return (
    <>
      <button className="btn primary full" onClick={() => open({ k: 'prixForm' })}><Calculator size={18} /> Calculer mon prix de vente</button>
      <section className="card px-rep">
        <div className="row between"><h3>Un article coûte combien ?</h3><button className="icon-btn" onClick={() => open({ k: 'prixReg' })} aria-label="Régler les frais et le gain"><Settings2 size={20} /></button></div>
        <MoneyInput value={achat} onChange={setAchat} />
        {num(achat) > 0 && os.filter((o) => o.k !== 'autre').map((o) => {
          const r = repere(o, achat);
          return (
            <button className="px-l" key={o.k} onClick={() => open(r ? { k: 'prixForm', origine: o.k, achat: num(achat) } : { k: 'prixReg' })}>
              <span className="grow"><b>{o.nom}</b><small>{r ? `revient à ${F(r.cout)} · gain ${F(r.gain)}` : 'frais de transport à indiquer'}</small></span>
              {r ? <span className="right"><small>à vendre</small><b className="px-p">{F(r.prix)}</b></span> : <ChevronRight size={18} />}
            </button>
          );
        })}
        <p className="muted small">Pour une seule pièce, avec vos frais habituels. Si vous en prenez plusieurs, faites le calcul complet : les frais se partagent.</p>
      </section>
      <Grille os={os.filter((o) => o.k !== 'autre')} open={open} />
      {lots.length > 0 && <h3 className="sec-t">Mes commandes calculées</h3>}
      {lots.length > 0 && (
        <div className="card list">
          {lots.map((r) => {
            const c = calculLot(r.data);
            return (
              <button className="item" key={r.id} onClick={() => open({ k: 'prixForm', rec: r })}>
                <div className="grow item-main"><b>{r.data.lignes.map((l) => l.designation).join(', ')}</b><small>{os.find((o) => o.k === r.data.origine)?.nom} · {dateFr(r.data.date)} · {c.nb} pièce{c.nb > 1 ? 's' : ''}</small></div>
                <div className="right"><b>{c.lignes.length === 1 ? F(c.lignes[0].prix) : `${c.lignes.length} articles`}</b><small className={c.gain >= 0 ? 'pos' : 'neg'}>{c.gain >= 0 ? 'gain' : 'perte'} {F(Math.abs(c.gain))}</small></div>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function Grille({ os, open }) {
  const toast = useToast();
  const [nb, setNb] = useState(1);
  const vide = os.filter((o) => o.frais === null || o.frais === '');
  const n = (v) => F(v).replace(/\s*F(CFA)?$/, '');
  const envoyer = async () => {
    try { const { grillePdf } = await import('../lib/prixPdf.js'); await grillePdf(os, nb); } catch (e) { if (!/cancel/i.test(e?.message || '')) toast("Le PDF n'a pas pu être créé", 'err'); }
  };
  return (
    <section className="card px-rep">
      <h3>Ma grille tarifaire</h3>
      <p className="muted small">À gauche, ce que coûte une pièce. Ensuite, le prix de vente selon le pays, en F.</p>
      <div className="px-nb"><span>Pièces dans la commande</span><div className="chips">{[1, 5, 10, 20].map((x) => <button type="button" key={x} className={`chip ${nb === x ? 'on' : ''}`} onClick={() => setNb(x)}>{x}</button>)}</div></div>
      <div className="px-tw"><table className="px-t">
        <thead><tr><th scope="col">Achat</th>{os.map((o) => <th scope="col" key={o.k}>{o.nom}</th>)}</tr></thead>
        <tbody>{grille(os, nb).map(([a, ...p]) => <tr key={a}><th scope="row">{n(a)}</th>{p.map((v, i) => <td key={os[i].k}>{v === null ? '–' : n(v)}</td>)}</tr>)}</tbody>
      </table></div>
      <ul className="px-reg">{os.map((o) => <li key={o.k}><b>{o.nom}</b> : frais {fraisTexte(o)}, gain {o.marge} %</li>)}</ul>
      {vide.length > 0 && <p className="small warn-t">{vide.map((o) => o.nom).join(' et ')} : indiquez vos frais pour voir les prix.</p>}
      <div className="px-2">
        <button className="btn soft" onClick={() => open({ k: 'prixReg' })}><Settings2 size={17} /> Régler</button>
        <button className="btn soft" onClick={envoyer}><Send size={17} /> Envoyer</button>
      </div>
    </section>
  );
}

const ligne = (achat = '', qte = '') => ({ id: uid(), designation: '', qte, achat, mode: 'lot', pv: '' });

export function PrixForm({ rec, origine, achat, onClose }) {
  const s = useStore();
  const toast = useToast();
  const os = origines(s);
  const [d, setD] = useState(() => {
    if (rec) return JSON.parse(JSON.stringify(rec.data));
    const o = os.find((x) => x.k === (origine || 'chine'));
    const frais = postesDe(o);
    if (achat && o.type === 'pct') frais[0].montant = Math.round((achat * num(o.frais)) / 100);
    return { origine: o.k, date: today(), frais, marge: o.marge, lignes: [ligne(achat || '', achat ? 1 : '')] };
  });
  const [touche, setTouche] = useState(!!rec);
  const [err, setErr] = useState(null);
  const [del, setDel] = useState(false);
  const c = calculLot(d);
  const upL = (i, p) => setD((x) => ({ ...x, lignes: x.lignes.map((l, j) => (j === i ? { ...l, ...p } : l)) }));
  const setO = (o) => setD((x) => ({ ...x, origine: o.k, marge: o.marge, frais: touche ? x.frais : postesDe(o) }));
  const save = () => {
    if (d.lignes.some((l) => !(l.designation || '').trim())) return setErr("Écrivez le nom de l'article (ex. Cravate femme).");
    if (!c.ok) return setErr("Il manque le nombre de pièces ou le prix d'achat.");
    s.save('om_prix', { ...d, lignes: d.lignes.map((l) => ({ ...l, designation: l.designation.trim(), qte: num(l.qte), achat: num(l.achat), pv: num(l.pv) || '' })) }, { id: rec?.id, shared: false });
    toast('Prix enregistré ✓');
    onClose();
  };
  return (
    <Sheet title="Mon prix de vente" onClose={onClose} footer={<button className="btn primary full" onClick={save}>Enregistrer</button>}>
      <h3 className="sec-t">D'où vient la commande ?</h3>
      <div className="chips">{os.map((o) => <button type="button" key={o.k} className={`chip ${d.origine === o.k ? 'on' : ''}`} onClick={() => setO(o)}>{o.nom}</button>)}</div>

      <h3 className="sec-t">Ce que j'ai acheté</h3>
      {d.lignes.map((l, i) => (
        <div className="line-edit" key={l.id}>
          <div className="row">
            <input className="mini-in grow" aria-label="Nom de l'article" placeholder="Article (ex. Cravate femme)" value={l.designation} onChange={(e) => upL(i, { designation: e.target.value })} />
            {d.lignes.length > 1 && <button className="icon-btn danger" onClick={() => setD((x) => ({ ...x, lignes: x.lignes.filter((_, j) => j !== i) }))} aria-label="Retirer l'article"><Trash2 size={17} /></button>}
          </div>
          <div className="px-2">
            <Field label="Nombre de pièces"><input inputMode="numeric" placeholder="Ex. 20" value={l.qte} onChange={(e) => upL(i, { qte: e.target.value.replace(/\D/g, '') })} /></Field>
            <Field label={l.mode === 'piece' ? 'Prix d\'une pièce' : 'Prix payé en tout'}><MoneyInput value={l.achat} onChange={(v) => upL(i, { achat: v })} /></Field>
          </div>
          <div className="chips">
            <button type="button" className={`chip ${l.mode !== 'piece' ? 'on' : ''}`} onClick={() => upL(i, { mode: 'lot' })}>Prix du tout</button>
            <button type="button" className={`chip ${l.mode === 'piece' ? 'on' : ''}`} onClick={() => upL(i, { mode: 'piece' })}>Prix d'une pièce</button>
          </div>
        </div>
      ))}
      <button className="btn soft" onClick={() => setD((x) => ({ ...x, lignes: [...x.lignes, ligne()] }))}><Plus size={17} /> Autre article de la même commande</button>

      <h3 className="sec-t">Pour l'amener chez moi</h3>
      <div className="px-2">
        {d.frais.map((f, i) => <Field key={i} label={f.nom}><MoneyInput value={f.montant} onChange={(v) => { setTouche(true); setD((x) => ({ ...x, frais: x.frais.map((y, j) => (j === i ? { ...y, montant: v } : y)) })); }} /></Field>)}
      </div>

      <h3 className="sec-t">Ce que je veux gagner</h3>
      <div className="chips">{[30, 50, 70, 100, 150].map((m) => <button type="button" key={m} className={`chip ${num(d.marge) === m ? 'on' : ''}`} onClick={() => setD({ ...d, marge: m })}>{m} %</button>)}</div>
      <p className="muted small">Pour 1 000 F dépensés, je gagne au moins {F(num(d.marge) * 10)}.</p>

      {c.lignes.map((l, i) => (l.ok ? (
        <div className="px-res" key={l.id}>
          <small>{l.designation || 'Article'} : prix de vente conseillé</small>
          <b className="px-big">{F(l.conseille)}</b>
          <div className="kv"><span>Achat d'une pièce</span><b>{F(l.cout - l.part)}</b></div>
          <div className="kv"><span>Transport, douane, frais</span><b>{F(l.part)}</b></div>
          <div className="kv"><span>Une pièce me revient à</span><b>{F(l.cout)}</b></div>
          <div className="kv"><span>Ne jamais vendre sous</span><b>{F(l.mini)}</b></div>
          <Field label="Mon prix à moi (facultatif)"><MoneyInput value={l.pv} onChange={(v) => upL(i, { pv: v })} /></Field>
          {l.gain >= 0
            ? <p>À {F(l.prix)}, je gagne <b>{F(l.gain)}</b> par pièce{l.q > 1 ? <>, soit <b>{F(l.gainTotal)}</b> si je vends les {l.q}. Je récupère mon argent après {l.rembourse} vendue{l.rembourse > 1 ? 's' : ''}.</> : '.'}</p>
            : <div className="alert danger">À {F(l.prix)}, vous perdez {F(-l.gain)} par pièce.</div>}
        </div>
      ) : null))}
      {!c.ok && <p className="muted small">Mettez le nombre de pièces et le prix payé : le prix de vente s'affiche ici.</p>}
      {c.ok && c.lignes.length > 1 && (
        <div className="totals">
          <div className="kv"><span>Commande + frais</span><b>{F(c.total)}</b></div>
          <div className="kv"><span>Si je vends tout</span><b>{F(c.vente)}</b></div>
          <div className="kv big"><span>Mon gain</span><b className={c.gain >= 0 ? 'pos' : 'neg'}>{F(c.gain)}</b></div>
        </div>
      )}
      {err && <div className="alert danger">{err}</div>}
      {rec && <button className="btn soft danger" onClick={() => setDel(true)}><Trash2 size={17} /> Supprimer ce calcul</button>}
      {del && <Confirm title="Supprimer ce calcul ?" text="Vos factures ne changent pas." onYes={() => { s.remove(rec.id); onClose(); }} onNo={() => setDel(false)} />}
    </Sheet>
  );
}

export function PrixReglages({ onClose }) {
  const s = useStore();
  const toast = useToast();
  const [os, setOs] = useState(() => origines(s));
  const up = (i, p) => setOs((x) => x.map((o, j) => (j === i ? { ...o, ...p } : o)));
  const save = () => {
    saveMarketParam(s, { prix: Object.fromEntries(os.map((o) => [o.k, { type: o.type, frais: o.frais === null || o.frais === '' ? null : num(o.frais), marge: num(o.marge) }])) });
    toast('Réglages enregistrés ✓');
    onClose();
  };
  return (
    <Sheet title="Frais et gain par pays" onClose={onClose} footer={<button className="btn primary full" onClick={save}>Enregistrer</button>}>
      {os.map((o, i) => (
        <div className="line-edit" key={o.k}>
          <b>{o.nom}</b>
          <div className="px-2">
            <Field label={o.type === 'pct' ? "Frais, en % de l'achat" : 'Frais habituels'}>{o.type === 'pct'
              ? <input inputMode="numeric" value={o.frais ?? ''} onChange={(e) => up(i, { frais: e.target.value.replace(/\D/g, '') })} />
              : <MoneyInput value={o.frais ?? ''} onChange={(v) => up(i, { frais: v })} />}</Field>
            <Field label="Gain voulu, en %"><input inputMode="numeric" value={o.marge} onChange={(e) => up(i, { marge: e.target.value.replace(/\D/g, '') })} /></Field>
          </div>
          <div className="chips">
            <button type="button" className={`chip ${o.type === 'f' ? 'on' : ''}`} onClick={() => o.type !== 'f' && up(i, { type: 'f', frais: '' })}>Frais en F</button>
            <button type="button" className={`chip ${o.type === 'pct' ? 'on' : ''}`} onClick={() => o.type !== 'pct' && up(i, { type: 'pct', frais: '' })}>Frais en %</button>
          </div>
        </div>
      ))}
    </Sheet>
  );
}

// Dans une facture : reprendre un article déjà calculé
export function ReprendrePrix({ onPick }) {
  const s = useStore();
  const arts = s.list('om_prix').sort((a, b) => (b.data.date || '').localeCompare(a.data.date || ''))
    .flatMap((r) => calculLot(r.data).lignes.filter((l) => l.ok).map((l) => ({ ...l, origine: r.data.origine })));
  if (!arts.length) return null;
  return (
    <Field label="Reprendre un prix déjà calculé" help="Le transport est déjà compté : ne le remettez pas dans « Mes frais ».">
      <select value="" onChange={(e) => { const a = arts[Number(e.target.value)]; if (e.target.value !== '' && a) onPick({ designation: a.designation, pa: Math.round(a.cout), pv: a.prix, statut: a.origine === 'gabon' ? 'dispo' : 'route' }); }}>
        <option value="">Choisir un article</option>
        {arts.map((a, i) => <option key={a.id} value={i}>{a.designation} · {F(a.prix)}</option>)}
      </select>
    </Field>
  );
}
