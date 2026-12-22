import { useEffect, useState } from 'react';
import { ROLES, ROLE_GROUPS } from '../shared/catalog.js';
import { api, money } from './lib.js';
import { OFFICIAL, officialSource } from './official.js';

const COLORS = ['orange', 'yellow', 'mint', 'sky', 'violet', 'yellow', 'orange'];
const colorOf = (id) => `var(--${COLORS[ROLE_GROUPS.findIndex((g) => g.roles.some((r) => r.id === id))]})`;

// The two sources count different people, so they are never ranked against each other.
const SOURCES = {
  cbs: ['כלל המשק', 'med', 'חציון ברוטו לחודש, 2023. שכירים בני 25 ומעלה, כולל משרות חלקיות.'],
  mof: ['מגזר ציבורי', 'avg', 'ממוצע ברוטו לחודש, בחישוב למשרה מלאה. השנה משתנה בין השורות, ולכן ההשוואה ביניהן מקורבת.'],
};

export default function Roles({ onPick }) {
  const [src, setSrc] = useState('cbs');
  const [q, setQ] = useState('');
  const [counts, setCounts] = useState({});
  useEffect(() => { api('GET', '/roles').then((r) => setCounts(r.counts), () => {}); }, []);

  const query = q.trim().toLowerCase();
  const match = (r) => r.l.toLowerCase().includes(query);
  const [, field, about] = SOURCES[src];
  const rows = ROLES.filter((r) => OFFICIAL[r.id]?.src === src).sort((a, b) => OFFICIAL[b.id][field] - OFFICIAL[a.id][field]);
  const max = OFFICIAL[rows[0].id][field];
  const shown = rows.filter(match);
  const elsewhere = query ? ROLES.filter((r) => match(r) && OFFICIAL[r.id]?.src !== src) : ROLES.filter((r) => !OFFICIAL[r.id]);

  return (
    <main className="page">
      <header className="head"><span className="eyebrow">{ROLES.length} תפקידים. לוחצים על תפקיד כדי לראות את הדיווחים שלו.</span><h1>כל המקצועות</h1></header>
      <input className="search-field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש מקצוע" aria-label="חיפוש מקצוע" />
      <section className="card">
        <div className="row between">
          <div><h2 className="h2">שכר לפי נתונים רשמיים</h2></div>
          <div className="segments">{Object.entries(SOURCES).map(([k, [l]]) => <button type="button" key={k} aria-pressed={src === k} onClick={() => setSrc(k)}>{l}</button>)}</div>
        </div>
        <p className="small muted">{about} מקור: {officialSource({ src })}.</p>
        <div className="ranking" key={src}>
          {shown.map((r) => {
            const o = OFFICIAL[r.id];
            const details = [src === 'mof' && `${o.body}, ${o.year}`, counts[r.id] && `${counts[r.id]} דיווחים בגלוי`].filter(Boolean).join(' · ');
            return (
              <button type="button" className="rank" key={r.id} style={{ '--c': colorOf(r.id) }} onClick={() => onPick(r.id)}>
                <span className="name">{r.l}{details && <small>{details}</small>}</span>
                <span className="meter" aria-hidden="true"><i style={{ width: `${(o[field] / max) * 100}%` }} /></span>
                <b dir="ltr">{money(o[field])}</b>
              </button>
            );
          })}
          {!shown.length && <span className="muted">אין כאן מקצוע כזה.</span>}
        </div>
      </section>
      {!!elsewhere.length && (
        <section className="card">
          <h2 className="h3">{query ? 'נמצא גם מחוץ לרשימה הזו' : 'תפקידים בלי נתון רשמי מתאים'}</h2>
          <div className="wrap">{elsewhere.map((r) => <button type="button" className="btn soft" key={r.id} onClick={() => onPick(r.id)}>{r.l}</button>)}</div>
        </section>
      )}
    </main>
  );
}
