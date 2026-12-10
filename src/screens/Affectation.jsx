import React, { useState } from 'react';
import { Check, Plus, Trash2, Pencil, Wallet, ChevronRight, Clock } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { money, num, today, dateFr, uid } from '../lib/format.js';
import { detteReste } from '../lib/compute.js';
import { caisses, PARTS } from '../lib/market.js';
import { EP_PARTS } from './FoyerV2.jsx';
import { Sheet, Field, MoneyInput, Empty, Confirm, useToast, Progress, Segmented } from '../components/ui.jsx';

// Une entrée d'argent (imprévue, cadeau, prime, part OrlyMarket…) que l'on répartit ligne par ligne.
// Chaque ligne est cochée seulement quand c'est vraiment fait, et la coche met à jour le reste de l'application :
//  - dette      → versement ajouté dans Foyer › Dettes
//  - env_foyer  → montant ajouté dans l'enveloppe du foyer choisie
//  - env_om     → montant ajouté dans l'enveloppe OrlyMarket choisie
//  - simple     → à donner / à faire (rien d'autre)
const TYPES = [['simple', 'À donner / à faire'], ['dette', 'Rembourser une dette'], ['env_foyer', 'Enveloppe du foyer'], ['env_om', 'Enveloppe OrlyMarket']];

export function affStats(a) {
  const lignes = a.data.lignes || [];
  const affecte = lignes.reduce((x, l) => x + num(l.montant), 0);
  const fait = lignes.filter((l) => l.fait).reduce((x, l) => x + num(l.montant), 0);
  const nbFait = lignes.filter((l) => l.fait).length;
  const enAttente = a.data.recu === false;
  return { affecte, fait, aFaire: affecte - fait, libre: num(a.data.montant) - affecte, nb: lignes.length, nbFait, enAttente, fini: !enAttente && lignes.length > 0 && nbFait === lignes.length };
}

// Argent promis, pas encore reçu, dont la date prévue est passée
export const promessesEnRetard = (s) => s.list('affectation').filter((a) => a.data.recu === false && a.data.date_prevue && a.data.date_prevue <= today());

const typeLabel = (s, l) => {
  if (l.type === 'dette') { const d = l.dette ? s.getRec(l.dette) : null; return `Dette · ${d?.data.personne || '—'}${d ? ` (reste ${money(detteReste(d))})` : ''}`; }
  if (l.type === 'env_foyer') return `Enveloppe du foyer · ${EP_PARTS.find((p) => p.k === l.env)?.label || ''}`;
  if (l.type === 'env_om') return `Enveloppe OrlyMarket · ${PARTS.find((p) => p.k === l.part)?.label || ''}`;
  if (l.type === 'depense') return 'Dépense';
  return 'À donner / à faire';
};

// Coche (avec la date où c'est fait) ou décoche une ligne, et répercute dans l'application
export function toggleLigne(s, a, ligneId, date) {
  const lignes = (a.data.lignes || []).map((l) => ({ ...l }));
  const l = lignes.find((x) => x.id === ligneId);
  if (!l) return;
  const motif = `Répartition : ${a.data.titre}`;
  if (!l.fait) {
    l.fait = true;
    l.fait_le = date || today();
    const lien = uid();
    if (l.type === 'dette' && l.dette) {
      const d = s.getRec(l.dette);
      if (d) { s.save('dette', { ...d.data, remboursements: [...(d.data.remboursements || []), { id: lien, date: l.fait_le, montant: num(l.montant), note: motif }] }, { id: d.id }); l.lien = lien; }
    }
    if (l.type === 'env_foyer' && l.env) {
      const ep = s.list('epargne_foyer')[0];
      const d = ep?.data || { mois: {} };
      s.save('epargne_foyer', { ...d, ajust: [...(d.ajust || []), { id: lien, env: l.env, delta: num(l.montant), date: l.fait_le, motif }] }, { id: ep?.id, shared: ep ? undefined : true });
      l.lien = lien;
    }
    if (l.type === 'env_om' && l.part) {
      l.lien = s.save('om_mouvement', { part: l.part, montant: -num(l.montant), ajust: true, apport: true, motif: `Apport · ${a.data.titre}`, date: l.fait_le }, { shared: false }).id;
    }
  } else {
    l.fait = false;
    l.fait_le = null;
    if (l.lien) {
      if (l.type === 'dette' && l.dette) {
        const d = s.getRec(l.dette);
        if (d) s.save('dette', { ...d.data, remboursements: (d.data.remboursements || []).filter((r) => r.id !== l.lien) }, { id: d.id });
      }
      if (l.type === 'env_foyer') {
        const ep = s.list('epargne_foyer')[0];
        if (ep) s.save('epargne_foyer', { ...ep.data, ajust: (ep.data.ajust || []).filter((x) => x.id !== l.lien) }, { id: ep.id });
      }
      if ((l.type === 'env_om' || l.type === 'depense') && s.getRec(l.lien)) s.remove(l.lien);
    }
    l.lien = null;
  }
  s.save('affectation', { ...a.data, lignes }, { id: a.id });
}

export default function Affectation({ showMarket }) {
  const s = useStore();
  const [sheet, setSheet] = useState(null);
  const [tab, setTab] = useState('cours');
  const all = s.list('affectation').map((a) => ({ a, st: affStats(a) }));
  const byDate = (x, y) => (y.a.data.date || '').localeCompare(x.a.data.date || '');
  const cours = all.filter((x) => !x.st.fini).sort(byDate);
  const finies = all.filter((x) => x.st.fini).sort(byDate);
  const list = tab === 'cours' ? cours : finies;
  const moi = showMarket ? caisses(s).moi.solde : 0;
  return (
    <>
      <p className="muted small">Une somme reçue (imprévue, cadeau, prime…) : décidez à qui ou à quoi va chaque part, puis cochez quand c'est vraiment fait.</p>
      <button className="btn primary full" onClick={() => setSheet({ k: 'form' })}><Plus size={18} /> Nouvelle somme à répartir</button>
      {moi > 0 && (
        <button className="card card-link" onClick={() => setSheet({ k: 'form', source: 'om_moi', montant: moi })}>
          <span className="ico blue"><Wallet size={19} /></span>
          <div className="grow"><b>Ma part OrlyMarket : {money(moi)}</b><p className="muted small">Votre part « Pour moi » est disponible. Touchez pour la répartir.</p></div>
          <ChevronRight size={18} />
        </button>
      )}
      <Segmented value={tab} onChange={setTab} options={[['cours', `En cours (${cours.length})`], ['finies', `Terminées (${finies.length})`]]} />
      {list.length === 0 ? (
        <Empty icon={<Wallet size={34} />} title={tab === 'cours' ? 'Rien à répartir pour le moment' : 'Rien de terminé pour le moment'}
          text="Exemple : 100 000 F reçus → 34 000 F à Madame Evelyne (dette), 20 000 F à Kezinda, 2 000 F à Tantine, 20 000 F dans l'enveloppe Épargne…" />
      ) : list.map(({ a, st }) => (
        <button className={`card aff-card ${st.enAttente ? 'wait' : ''}`} key={a.id} onClick={() => setSheet({ k: 'detail', id: a.id })}>
          <div className="card-h">
            <div><b>{a.data.titre}</b><p className="muted small">{st.enAttente ? `⏳ Promis, pas encore reçu${a.data.date_prevue ? ` · prévu le ${dateFr(a.data.date_prevue)}` : ''}` : `Reçu le ${dateFr(a.data.date_recu || a.data.date)}`}</p></div>
            <b>{money(a.data.montant)}</b>
          </div>
          {!st.enAttente && <Progress value={st.nb ? st.nbFait / st.nb : 0} color={st.fini ? 'var(--pos)' : 'var(--violet)'} />}
          <div className="row between small"><span className="muted">{st.nbFait}/{st.nb} fait{st.nbFait > 1 ? 's' : ''}</span>
            <span>{st.aFaire > 0 ? <>Reste <b>{money(st.aFaire)}</b></> : st.nb ? <b className="pos">Tout est fait</b> : null}{st.libre > 0 ? <span className="muted"> · {money(st.libre)} pas encore réparti</span> : null}{st.libre < 0 ? <span className="neg"> · dépassé de {money(-st.libre)}</span> : null}</span>
          </div>
        </button>
      ))}
      {sheet?.k === 'form' && <AffForm rec={sheet.rec} source={sheet.source} montant={sheet.montant} showMarket={showMarket} onClose={() => setSheet(sheet.rec ? { k: 'detail', id: sheet.rec.id } : null)} onSaved={(r) => setSheet({ k: 'detail', id: r.id })} />}
      {sheet?.k === 'detail' && <AffDetail id={sheet.id} showMarket={showMarket} onEdit={(rec) => setSheet({ k: 'form', rec })} onClose={() => setSheet(null)} />}
    </>
  );
}

function AffDetail({ id, showMarket, onEdit, onClose }) {
  const s = useStore();
  const toast = useToast();
  const [add, setAdd] = useState(false);
  const [del, setDel] = useState(false);
  const [conf, setConf] = useState(null); // ligne à confirmer
  const [defaire, setDefaire] = useState(null);
  const [recu, setRecu] = useState(false);
  const [voirFait, setVoirFait] = useState(false);
  const a = s.getRec(id);
  if (!a) return null;
  const st = affStats(a);
  const lignes = a.data.lignes || [];
  const aFaire = lignes.filter((l) => !l.fait);
  const faites = lignes.filter((l) => l.fait);
  return (
    <Sheet title={a.data.titre} onClose={onClose}
      footer={<div className="row gap"><button className="btn ghost danger-t" onClick={() => setDel(true)} aria-label="Supprimer"><Trash2 size={18} /></button><button className="btn ghost grow" onClick={() => onEdit(a)}><Pencil size={16} /> Modifier</button><button className="btn primary grow" onClick={() => setAdd(true)}><Plus size={16} /> Ligne</button></div>}>
      <div className="hero small">
        <p>{a.data.source === 'om_moi' ? 'Ma part OrlyMarket' : (a.data.origine || 'Somme reçue')}</p>
        <h2>{money(a.data.montant)}</h2>
        {!st.enAttente && <Progress value={st.nb ? st.nbFait / st.nb : 0} color="#fff" />}
        <small>{st.enAttente ? 'Pas encore reçu' : `Reçu le ${dateFr(a.data.date_recu || a.data.date)}`} · fait {money(st.fait)} · reste {money(st.aFaire)}{st.libre > 0 ? ` · pas encore réparti ${money(st.libre)}` : ''}</small>
      </div>
      {st.enAttente && (
        <div className="alert warn aff-wait">
          <Clock size={18} />
          <div className="grow"><b>En attente : l'argent n'est pas encore là.</b><br />{a.data.date_prevue ? `Prévu le ${dateFr(a.data.date_prevue)}. ` : ''}Rien n'est coché tant que vous ne l'avez pas reçu.</div>
        </div>
      )}
      {st.enAttente && <button className="btn primary full" onClick={() => setRecu(true)}>J'ai reçu l'argent</button>}
      {st.libre < 0 && <div className="alert warn">Les lignes dépassent le montant de {money(-st.libre)}.</div>}
      {lignes.length === 0 && <p className="muted">Ajoutez à qui ou à quoi va cet argent.</p>}
      {aFaire.length > 0 && (
        <div className="card list">
          {aFaire.map((l) => (
            <button className="task" key={l.id} disabled={st.enAttente} onClick={() => setConf(l)}>
              <span className="check">{st.enAttente && <Clock size={14} />}</span>
              <div className="grow item-main"><b>{l.libelle}</b><small>{typeLabel(s, l)}</small></div>
              <b>{money(l.montant)}</b>
            </button>
          ))}
        </div>
      )}
      {faites.length > 0 && (
        <section className="card grp">
          <button className="grp-h" onClick={() => setVoirFait(!voirFait)}>
            <span>{voirFait ? '▾' : '▸'} Déjà fait ({faites.length})</span><small>{money(st.fait)}</small>
          </button>
          {voirFait && <div className="list" style={{ margin: '0 -14px' }}>
            {faites.map((l) => (
              <button className="task" key={l.id} onClick={() => setDefaire(l)}>
                <span className="check on"><Check size={16} strokeWidth={3} /></span>
                <div className="grow item-main"><b className="done-t">{l.libelle}</b><small>{typeLabel(s, l)} · fait le {dateFr(l.fait_le)}</small></div>
                <b className="muted">{money(l.montant)}</b>
              </button>
            ))}
          </div>}
        </section>
      )}
      <p className="muted small">Une ligne cochée passe dans « Déjà fait ». Une dette cochée est déduite dans Dettes ; une enveloppe cochée reçoit le montant.</p>
      {conf && <ConfirmLigne l={conf} s={s} onClose={() => setConf(null)} onYes={(date) => { toggleLigne(s, a, conf.id, date); setConf(null); toast('Fait ✓'); }} />}
      {defaire && <Confirm text={`Annuler « ${defaire.libelle} » ? Ce qui avait été ajouté (dette, enveloppe) sera retiré.`} yes="Annuler la coche" onNo={() => setDefaire(null)} onYes={() => { toggleLigne(s, a, defaire.id); setDefaire(null); }} />}
      {recu && <RecuSheet a={a} onClose={() => setRecu(false)} onYes={(date) => { s.save('affectation', { ...a.data, recu: true, date_recu: date }, { id: a.id }); setRecu(false); toast('Argent reçu ✓ Vous pouvez cocher les lignes'); }} />}
      {add && <LigneSheet showMarket={showMarket} onClose={() => setAdd(false)} onSave={(l) => { s.save('affectation', { ...a.data, lignes: [...lignes, l] }, { id: a.id }); setAdd(false); }} />}
      {del && <Confirm text="Supprimer cette répartition ? Ce qui a déjà été coché (dettes, enveloppes) reste enregistré." onNo={() => setDel(false)} onYes={() => { s.remove(a.id); onClose(); }} />}
    </Sheet>
  );
}

function ConfirmLigne({ l, s, onClose, onYes }) {
  const [date, setDate] = useState(today());
  const q = l.type === 'dette' ? `Avez-vous bien remis ${money(l.montant)} ?` : l.type === 'env_foyer' || l.type === 'env_om' ? `Avez-vous bien mis ${money(l.montant)} de côté ?` : `Est-ce bien fait (${money(l.montant)}) ?`;
  return (
    <Sheet title="Confirmer" onClose={onClose} footer={<div className="row gap"><button className="btn ghost grow" onClick={onClose}>Pas encore</button><button className="btn primary grow" onClick={() => onYes(date)}>Oui, c'est fait</button></div>}>
      <p><b>{l.libelle}</b></p>
      <p className="muted small">{typeLabel(s, l)}</p>
      <p>{q}</p>
      <Field label="Fait le"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
    </Sheet>
  );
}

function RecuSheet({ a, onClose, onYes }) {
  const [date, setDate] = useState(today());
  return (
    <Sheet title="Argent reçu" onClose={onClose} footer={<button className="btn primary full" onClick={() => onYes(date)}>Valider</button>}>
      <p>Vous avez reçu les <b>{money(a.data.montant)}</b> de « {a.data.titre} » ?</p>
      <Field label="Reçu le"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <p className="muted small">Ensuite, cochez chaque ligne quand elle est vraiment faite.</p>
    </Sheet>
  );
}

function LigneEditor({ l, up, dettes, showMarket }) {
  const types = TYPES.filter(([k]) => k !== 'env_om' || showMarket);
  return (
    <>
      <Field label="À qui / pour quoi"><input value={l.libelle} onChange={(e) => up('libelle', e.target.value)} placeholder="Ex. Kezinda, Tantine…" /></Field>
      <Field label="Montant"><MoneyInput value={l.montant} onChange={(v) => up('montant', v)} /></Field>
      <div className="chips">{types.map(([k, lb]) => <button type="button" key={k} className={`chip ${l.type === k ? 'on' : ''}`} onClick={() => up('type', k)}>{lb}</button>)}</div>
      {l.type === 'dette' && (dettes.length === 0 ? <p className="muted small">Aucune dette « Je dois » en cours. Ajoutez-la d'abord dans Foyer › Dettes.</p> : (
        <div className="chips">{dettes.map((d) => <button type="button" key={d.id} className={`chip ${l.dette === d.id ? 'on' : ''}`} onClick={() => up('dette', d.id)}>{d.data.personne} · reste {money(detteReste(d))}</button>)}</div>
      ))}
      {l.type === 'env_foyer' && <div className="chips">{EP_PARTS.map((p) => <button type="button" key={p.k} className={`chip ${l.env === p.k ? 'on' : ''}`} onClick={() => up('env', p.k)}>{p.label}</button>)}</div>}
      {l.type === 'env_om' && <div className="chips">{PARTS.map((p) => <button type="button" key={p.k} className={`chip ${l.part === p.k ? 'on' : ''}`} onClick={() => up('part', p.k)}>{p.label}</button>)}</div>}
    </>
  );
}

const ligneOk = (l) => (l.libelle || '').trim() && num(l.montant) && (l.type !== 'dette' || l.dette) && (l.type !== 'env_foyer' || l.env) && (l.type !== 'env_om' || l.part);

function useDettes() {
  const s = useStore();
  return s.list('dette').filter((d) => (d.data.type || 'dette') === 'dette' && detteReste(d) > 0);
}

// Quand on choisit une dette / une enveloppe, le libellé et le montant se remplissent tout seuls
function upLigne(dettes, setL) {
  return (k, v) => setL((x) => {
    const n = { ...x, [k]: v };
    if (k === 'dette' && v) { const d = dettes.find((y) => y.id === v); if (d) { if (!x.libelle) n.libelle = `Rembourser ${d.data.personne}`; if (!num(x.montant)) n.montant = detteReste(d); } }
    if (k === 'env' && v && !x.libelle) n.libelle = `Enveloppe ${EP_PARTS.find((p) => p.k === v)?.label}`;
    if (k === 'part' && v && !x.libelle) n.libelle = `OrlyMarket · ${PARTS.find((p) => p.k === v)?.label}`;
    return n;
  });
}

function LigneSheet({ showMarket, onClose, onSave }) {
  const dettes = useDettes();
  const [l, setL] = useState({ id: uid(), libelle: '', montant: '', type: 'simple', fait: false });
  return (
    <Sheet title="Nouvelle ligne" onClose={onClose} footer={<button className="btn primary full" disabled={!ligneOk(l)} onClick={() => onSave({ ...l, montant: num(l.montant) })}>Ajouter</button>}>
      <LigneEditor l={l} up={upLigne(dettes, setL)} dettes={dettes} showMarket={showMarket} />
    </Sheet>
  );
}

function AffForm({ rec, source, montant, showMarket, onClose, onSaved }) {
  const s = useStore();
  const toast = useToast();
  const dettes = useDettes();
  const [d, setD] = useState(() => rec ? JSON.parse(JSON.stringify(rec.data)) : {
    titre: source === 'om_moi' ? 'Ma part OrlyMarket' : '', source: source || 'autre', origine: '', montant: montant ? Math.round(montant) : '',
    date: today(), recu: true, date_recu: today(), date_prevue: '', lignes: [],
  });
  const [err, setErr] = useState(null);
  const up = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const setLine = (i) => (fn) => setD((x) => ({ ...x, lignes: x.lignes.map((l, j) => (j === i ? fn(l) : l)) }));
  const newLine = (extra = {}) => ({ id: uid(), libelle: '', montant: '', type: 'simple', fait: false, ...extra });
  const dejaDette = (id) => (d.lignes || []).some((l) => l.dette === id);
  const affecte = (d.lignes || []).reduce((x, l) => x + num(l.montant), 0);
  const submit = () => {
    if (!d.titre.trim()) return setErr('Donnez un nom (ex. Argent reçu de Clémentine).');
    if (!num(d.montant)) return setErr('Indiquez le montant.');
    const bad = (d.lignes || []).find((l) => ((l.libelle || '').trim() || num(l.montant)) && !ligneOk(l));
    if (bad) return setErr(`Ligne « ${bad.libelle || 'sans nom'} » : choisissez la dette ou l'enveloppe, et le montant.`);
    const lignes = (d.lignes || []).filter(ligneOk).map((l) => ({ ...l, montant: num(l.montant) }));
    const data = { ...d, titre: d.titre.trim(), montant: num(d.montant), lignes, date: d.recu ? d.date_recu : (d.date || today()) };
    const saved = s.save('affectation', data, { id: rec?.id, shared: rec ? undefined : false });
    toast('Enregistré ✓');
    onSaved(saved);
  };
  const dejaCoche = (d.lignes || []).some((l) => l.fait);
  return (
    <Sheet title={rec ? 'Modifier' : 'Somme à répartir'} onClose={onClose} footer={<button className="btn primary full" onClick={submit}>Enregistrer</button>}>
      {showMarket && !rec && (
        <div className="chips">
          <button type="button" className={`chip ${d.source === 'autre' ? 'on' : ''}`} onClick={() => up('source', 'autre')}>Autre entrée</button>
          <button type="button" className={`chip ${d.source === 'om_moi' ? 'on' : ''}`} onClick={() => up('source', 'om_moi')}>Ma part OrlyMarket</button>
        </div>
      )}
      <Field label="Nom"><input value={d.titre} onChange={(e) => up('titre', e.target.value)} placeholder="Ex. Argent reçu de Clémentine" /></Field>
      {d.source === 'autre' && <Field label="D'où vient l'argent ? (facultatif)"><input value={d.origine || ''} onChange={(e) => up('origine', e.target.value)} placeholder="Cadeau, prime, remboursement…" /></Field>}
      <Field label="Montant"><MoneyInput value={d.montant} onChange={(v) => up('montant', v)} /></Field>
      <Field label="Avez-vous déjà cet argent en main ?">
        <div className="chips">
          <button type="button" className={`chip ${d.recu !== false ? 'on' : ''}`} onClick={() => setD((x) => ({ ...x, recu: true, date_recu: x.date_recu || today() }))}>Oui, je l'ai</button>
          <button type="button" className={`chip ${d.recu === false ? 'on' : ''}`} disabled={dejaCoche} onClick={() => up('recu', false)}>Pas encore (promis)</button>
        </div>
      </Field>
      {d.recu !== false
        ? <Field label="Reçu le"><input type="date" value={d.date_recu || today()} onChange={(e) => up('date_recu', e.target.value)} /></Field>
        : <Field label="Prévu pour le (facultatif)" help="L'application vous le rappellera ce jour-là."><input type="date" value={d.date_prevue || ''} onChange={(e) => up('date_prevue', e.target.value)} /></Field>}

      <h3 className="sec-t">À qui / à quoi va cet argent ?</h3>
      {dettes.filter((x) => !dejaDette(x.id)).length > 0 && (
        <>
          <p className="muted small">Vos dettes en cours : touchez pour prévoir le remboursement.</p>
          <div className="chips">{dettes.filter((x) => !dejaDette(x.id)).map((x) => (
            <button type="button" key={x.id} className="chip" onClick={() => setD((y) => ({ ...y, lignes: [...(y.lignes || []), newLine({ type: 'dette', dette: x.id, libelle: `Rembourser ${x.data.personne}`, montant: detteReste(x) })] }))}>+ {x.data.personne} · {money(detteReste(x))}</button>
          ))}</div>
        </>
      )}
      {(d.lignes || []).map((l, i) => (
        <div className="line-edit" key={l.id}>
          {l.fait ? <p className="small"><b>{l.libelle}</b> · {money(l.montant)} · déjà fait ✓</p> : <>
            <LigneEditor l={l} up={upLigne(dettes, setLine(i))} dettes={dettes} showMarket={showMarket} />
            <button className="btn ghost sm danger-t" onClick={() => setD((x) => ({ ...x, lignes: x.lignes.filter((_, j) => j !== i) }))}><Trash2 size={15} /> Retirer</button>
          </>}
        </div>
      ))}
      <button className="btn soft" onClick={() => setD((x) => ({ ...x, lignes: [...(x.lignes || []), newLine()] }))}><Plus size={17} /> Ajouter une ligne</button>
      <div className="totals">
        <div className="kv"><span>Montant</span><b>{money(d.montant)}</b></div>
        <div className="kv"><span>Réparti</span><b>{money(affecte)}</b></div>
        <div className="kv big"><span>Reste à répartir</span><b className={num(d.montant) - affecte < 0 ? 'neg' : ''}>{money(num(d.montant) - affecte)}</b></div>
      </div>
      {err && <div className="alert danger">{err}</div>}
    </Sheet>
  );
}
