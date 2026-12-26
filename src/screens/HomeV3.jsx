import React, { useState } from 'react';
import { Eye, EyeOff, Bell, BarChart3, CalendarDays, ListChecks, ClipboardList, CalendarCog, ReceiptText, ChevronRight, ShoppingCart, ShoppingBag, PiggyBank, House, Info, AlertCircle } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { money, monthLabel } from '../lib/format.js';
import { alertes, valeurNette, semaine } from '../lib/overview.js';
import { moisRec, reel } from '../lib/courses.js';
import { bilanMois, periodeActuelle } from './FoyerV2.jsx';
import UpdateBanner from '../components/UpdateBanner.jsx';
import avatar from '../assets/orly-avatar.jpg';

const LVL = {
  green: ['ok', 'Au vert'], orange: ['warn', 'À surveiller'], red: ['bad', 'Au rouge'], wait: ['wait', 'Salaires à noter'],
};
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

export default function HomeV3({ go, sections }) {
  const s = useStore();
  const isOrly = !!sections.market;
  const [hide, setHide] = useState(() => { try { return localStorage.getItem('fp:hide') === '1'; } catch (e) { return false; } });
  const toggleHide = () => { try { localStorage.setItem('fp:hide', hide ? '0' : '1'); } catch (e) { /* */ } setHide(!hide); };
  const H = (v) => (hide ? '••••' : money(v));
  const me = s.profiles[s.user?.id]?.display_name || s.user?.user_metadata?.display_name || '';
  const mk = periodeActuelle();
  const b = bilanMois(s, mk);
  const lv = b.lvl === 'green' && b.libre === 0 ? ['ok', 'Tout est réparti'] : LVL[b.lvl];
  const al = alertes(s, sections);
  const vn = valeurNette(s, isOrly);
  const sem = semaine(s);
  const sorti = b.charges + (b.S || 0);
  const tot = Math.max(1, vn.cote + vn.du + vn.doit);
  const date = (() => { const x = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return x[0].toUpperCase() + x.slice(1); })();

  const why = b.lvl === 'wait' ? 'Notez les salaires reçus pour voir ce qui reste.' : b.libre === 0 ? 'Chaque franc reçu a une place.' : b.libre > 0 ? '' : 'Vous avez dépensé plus que prévu ce mois.';
  const crs = moisRec(s, mk)?.data;
  const aPrendre = crs && !crs.clos ? (crs.lignes || []).filter((l) => !l.ok) : [];
  return (
    <div className="g4">
      <header className="g4-top">
        <div className="g4-h">
          <div className="grow"><h1>Orly Gestion</h1><p>Bonjour{me ? ` ${me.split(' ')[0]}` : ''}, {date.toLowerCase()}</p></div>
          <button className="g4-ico" onClick={() => go('notifs')} aria-label="Notifications"><Bell size={20} />{al.length > 0 && <i className="h2-badge">{al.length}</i>}</button>
          <button className="g4-ico" onClick={toggleHide} aria-label={hide ? 'Afficher les montants' : 'Masquer les montants'}>{hide ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          <button className="g4-ico" onClick={() => go('profil')} aria-label="Profil">{isOrly ? <img src={avatar} alt="" /> : <span>{(me || 'O')[0].toUpperCase()}</span>}</button>
        </div>
        <button className="g4-c" onClick={() => go('foyer:budget')}>
          <svg aria-hidden="true" width="220" height="150" viewBox="0 0 220 150"><circle cx="180" cy="130" r="118" fill="#A61A3D" /><circle cx="200" cy="146" r="74" fill="#B8284A" /></svg>
          <svg className="chipc" aria-hidden="true" width="42" height="31" viewBox="0 0 42 31"><rect width="42" height="31" rx="7" fill="#F0C987" /><path d="M0 11h13M0 21h13M29 11h13M29 21h13M13 0v31M29 0v31" stroke="#A87C35" strokeWidth="1.5" /></svg>
          <span className="t">Disponible en {monthLabel(mk)}</span>
          <b className="m">{b.lvl === 'wait' ? '—' : H(b.libre)}</b>
          <span className="w"><em className={`pill ${lv[0]}`}>{lv[1]}</em>{why}</span>
          <span className="k"><span>Entré<b>{H(b.revenus)}</b></span><span>Sorti<b>{H(sorti)}</b></span><span>De côté<b>{H(b.E)}</b></span></span>
        </button>
        <div className="g4-a">
          <button onClick={() => go('courses')}><span><ShoppingCart size={24} /></span>Courses</button>
          <button onClick={() => go('foyer:budget')}><span><House size={24} /></span>Foyer</button>
          {isOrly ? <button onClick={() => go('market')}><span><ShoppingBag size={24} /></span>Boutique</button> : <button onClick={() => go('agenda')}><span><CalendarDays size={24} /></span>Agenda</button>}
          <button onClick={() => go('argent:enveloppes')}><span><PiggyBank size={24} /></span>Épargne</button>
        </div>
      </header>

      <section className="g4-s">
        <div className="h3-ch"><h2>À ne pas oublier</h2>{al.length > 0 && <span className="cnt">{al.length}</span>}</div>
        {aPrendre.length > 0 && <button className="g4-r" onClick={() => go('courses')}><i><ShoppingCart size={20} /></i><span className="grow"><b>Courses du mois</b><small>{aPrendre.length} article{aPrendre.length > 1 ? 's' : ''} à prendre</small></span><b>{H(aPrendre.reduce((x, l) => x + reel(l), 0))}</b></button>}
        {al.length === 0 && !aPrendre.length ? <p className="muted small">Rien d'urgent. Tout est à jour.</p> : al.slice(0, 5).map((a, i) => (
          <button key={i} className="g4-r" onClick={() => go(a.go)}>
            <i className={a.lvl}>{a.lvl === 'info' ? <Info size={20} /> : <AlertCircle size={20} />}</i>
            <span className="grow"><b>{a.title}</b>{a.text && <small>{a.text}</small>}</span>
            <ChevronRight size={18} />
          </button>
        ))}
        {al.length > 5 && <button className="link" onClick={() => go('notifs')}>Voir les {al.length} alertes</button>}
      </section>

      <UpdateBanner />

      <button className="card h3-card" onClick={() => go('argent:enveloppes')}>
        <div className="h3-ch"><h2>Ce que je possède</h2><span className="link">Détail</span></div>
        <div className="h3-net"><span>Valeur nette</span><b className={vn.net < 0 ? 'neg' : ''}>{H(vn.net)}</b></div>
        <div className="h3-bar"><span style={{ flex: vn.cote || 0.001, background: '#0E7A53' }} /><span style={{ flex: vn.du || 0.001, background: '#F0B75E' }} /><span style={{ flex: vn.doit || 0.001, background: '#8C0F2E' }} /></div>
        <div className="h3-leg">
          <div><span><i style={{ background: '#0E7A53' }} />De côté (enveloppes)</span><b>+ {H(vn.cote)}</b></div>
          <div><span><i style={{ background: '#F0B75E' }} />On me doit</span><b>+ {H(vn.du)}</b></div>
          <div><span><i style={{ background: '#8C0F2E' }} />Je dois</span><b className="neg">− {H(vn.doit)}</b></div>
        </div>
        {tot === 1 && <p className="muted small">Rien d'enregistré pour l'instant.</p>}
      </button>

      <section className="card h3-card">
        <div className="h3-ch"><h2>Les 7 prochains jours</h2><button className="link" onClick={() => go('agenda')}>Agenda</button></div>
        {sem.length === 0 ? <p className="muted small">Rien de prévu cette semaine.</p> : sem.map((x, i) => {
          const dt = new Date(`${x.d}T12:00:00`);
          return (
            <button key={i} className="h3-day" onClick={() => go(x.go)}>
              <span className="h3-d"><b>{dt.getDate()}</b>{JOURS[dt.getDay()]}</span>
              <span className="grow">{x.lib}</span>
              {x.v ? <b>{H(x.v)}</b> : <small className="muted">{x.sub}</small>}
            </button>
          );
        })}
      </section>

      <div className="h3-short">
        <button onClick={() => go('agenda')}><CalendarDays size={20} />Agenda</button>
        <button onClick={() => go('taches')}><ListChecks size={20} />Tâches</button>
        <button onClick={() => go('besoins')}><ClipboardList size={20} />Besoins</button>
        <button onClick={() => go('agenda:abos')}><CalendarCog size={20} />Abonnements</button>
        <button onClick={() => go('journal')}><ReceiptText size={20} />Mouvements</button>
        <button onClick={() => go('rapports')}><BarChart3 size={20} />Rapports</button>
      </div>
    </div>
  );
}
