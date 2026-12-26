import React, { useState } from 'react';
import { Eye, EyeOff, Bell, BarChart3, CalendarDays, ListChecks, ClipboardList, CalendarCog, ReceiptText, ChevronRight, ShoppingCart } from 'lucide-react';
import { useStore } from '../lib/store.js';
import { money, monthLabel } from '../lib/format.js';
import { alertes, valeurNette, semaine } from '../lib/overview.js';
import { bilanMois, periodeActuelle } from './FoyerV2.jsx';
import UpdateBanner from '../components/UpdateBanner.jsx';
import avatar from '../assets/orly-avatar.jpg';

const LVL = {
  green: ['ok', 'Au vert'], orange: ['warn', 'À surveiller'], red: ['bad', 'Au rouge'], wait: ['wait', 'Salaires à noter'],
};
const DOT = { danger: '#B42318', warn: '#C2650A', info: '#2B5FD9' };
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

  return (
    <div className="home3">
      <header className="h3-head">
        <div className="h3-top">
          <div className="grow"><p className="h3-date">{date}</p><h1>Bonjour{me ? ` ${me.split(' ')[0]}` : ''}</h1></div>
          <button className="h3-ico" onClick={() => go('notifs')} aria-label="Notifications"><Bell size={20} />{al.length > 0 && <i className="h2-badge">{al.length}</i>}</button>
          <button className="h3-ico" onClick={toggleHide} aria-label={hide ? 'Afficher les montants' : 'Masquer les montants'}>{hide ? <EyeOff size={20} /> : <Eye size={20} />}</button>
          <button className="h3-av" onClick={() => go('profil')} aria-label="Profil">{isOrly ? <img src={avatar} alt="" /> : (me || 'O')[0].toUpperCase()}</button>
        </div>
        <button className="h3-dispo" onClick={() => go('foyer:budget')}>
          <small>DISPONIBLE CE MOIS · {monthLabel(mk).toUpperCase()}</small>
          <span className="h3-big"><b>{b.lvl === 'wait' ? '—' : H(b.libre)}</b><em className={`pill ${lv[0]}`}>{lv[1]}</em></span>
          <span className="h3-why">{b.lvl === 'wait' ? 'Notez les salaires reçus pour voir ce qui reste.' : b.libre === 0 ? 'Chaque franc reçu a une place : charges, enveloppes, dépenses.' : b.libre > 0 ? 'Argent pas encore affecté ce mois.' : 'Vous avez dépensé plus que prévu ce mois.'}</span>
        </button>
      </header>

      <div className="h3-kpis">
        <div><small>ENTRÉ</small><b className="pos">{H(b.revenus)}</b></div>
        <div><small>SORTI</small><b>{H(sorti)}</b></div>
        <div><small>MIS DE CÔTÉ</small><b className="gold">{H(b.E)}</b></div>
      </div>

      <UpdateBanner />

      <section className="card h3-card">
        <div className="h3-ch"><h2>À faire maintenant</h2>{al.length > 0 && <span className="cnt">{al.length}</span>}</div>
        {al.length === 0 ? <p className="muted small">Rien d'urgent. Tout est à jour 👍</p> : al.slice(0, 5).map((a, i) => (
          <button key={i} className="h3-row" onClick={() => go(a.go)}>
            <i style={{ background: DOT[a.lvl] || DOT.info }} />
            <span className="grow"><b>{a.title}</b>{a.text && <small>{a.text}</small>}</span>
            <ChevronRight size={16} />
          </button>
        ))}
        {al.length > 5 && <button className="link" onClick={() => go('notifs')}>Voir les {al.length} alertes</button>}
      </section>

      <button className="card h3-card" onClick={() => go('argent:enveloppes')}>
        <div className="h3-ch"><h2>Ce que je possède</h2><span className="link">Détail</span></div>
        <div className="h3-net"><span>Valeur nette</span><b className={vn.net < 0 ? 'neg' : ''}>{H(vn.net)}</b></div>
        <div className="h3-bar"><span style={{ flex: vn.cote || 0.001, background: '#0E7A53' }} /><span style={{ flex: vn.du || 0.001, background: '#2B5FD9' }} /><span style={{ flex: vn.doit || 0.001, background: '#B42318' }} /></div>
        <div className="h3-leg">
          <div><span><i style={{ background: '#0E7A53' }} />De côté (enveloppes)</span><b>+ {H(vn.cote)}</b></div>
          <div><span><i style={{ background: '#2B5FD9' }} />On me doit</span><b>+ {H(vn.du)}</b></div>
          <div><span><i style={{ background: '#B42318' }} />Je dois</span><b className="neg">− {H(vn.doit)}</b></div>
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
        <button className="wide" onClick={() => go('courses')}><ShoppingCart size={20} />Courses du mois</button>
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
