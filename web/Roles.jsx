import { useEffect, useState } from 'react';
import { ROLES, cleanLabel } from '../shared/catalog.js';
import { allRoles, api, matchesRole, money } from './lib.js';
import { OFFICIAL, officialSource } from './official.js';
import { Page } from './parts.jsx';

// The two sources count different people, so they are never ranked against each other.
const SOURCES = {
  cbs: ['כלל המשק', 'med', 'חציון ברוטו לחודש, 2023. שכירים בני 25 ומעלה, כולל משרות חלקיות.'],
  mof: ['מגזר ציבורי', 'avg', 'ממוצע ברוטו לחודש, בחישוב למשרה מלאה. השנים שונות בין השורות, ולכן ההשוואה ביניהן מקורבת.'],
};

export default function Roles({ onPick, onAdd }) {
  const [src, setSrc] = useState('cbs');
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [counts, setCounts] = useState({});
  useEffect(() => { api('GET', '/roles').then((r) => setCounts(r.counts), () => {}); }, []);

  const query = q.trim();
  const match = (r) => matchesRole(r, query, `${OFFICIAL[r.id]?.title ?? ''} ${r.id === 'be' ? 'frontend' : ''}`);
  // Backend and frontend share one official figure, so they are one row here.
  const listed = (k) => ROLES.filter((r) => OFFICIAL[r.id]?.src === k && r.id !== 'fe').map((r) => (r.id === 'be' ? { ...r, l: 'מתכנת/ת' } : r));
  const inSource = (k) => listed(k).length;
  const [, field, about] = SOURCES[src];
  const rows = listed(src).sort((a, b) => OFFICIAL[b.id][field] - OFFICIAL[a.id][field]);
  const max = OFFICIAL[rows[0].id][field];
  const shown = rows.filter(match);
  const elsewhere = query ? allRoles().filter((r) => match(r) && OFFICIAL[r.id]?.src !== src) : allRoles().filter((r) => !OFFICIAL[r.id]);
  const missing = onAdd && !shown.length && !elsewhere.length && cleanLabel(query);

  return (
    <Page title="כל המקצועות" lead="מהגבוה לנמוך, לפי נתונים רשמיים. לוחצים על תפקיד כדי לראות עוד."
      below={!!elsewhere.length && <section><h2 className="h2">{query ? (shown.length ? 'נמצא גם מחוץ לרשימה הזו' : 'נמצא מחוץ לרשימה הזו') : 'בלי נתון רשמי מתאים'}</h2><div className="wrap">{elsewhere.map((r) => <button type="button" className="btn white" key={r.id} onClick={() => onPick(r.id)}>{r.l}</button>)}</div></section>}>
      <div className="tools">
        <input className="search-field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש מקצוע" aria-label="חיפוש מקצוע" />
        <div className="segments dark">{Object.entries(SOURCES).map(([k, [l]]) => <button type="button" key={k} aria-pressed={src === k} onClick={() => setSrc(k)}>{l} ({inSource(k)})</button>)}</div>
      </div>
      <div className="ranking" key={src}>
        {(all || query ? shown : shown.slice(0, 15)).map((r, i) => {
          const o = OFFICIAL[r.id];
          const details = [o.title !== r.l && o.title, src === 'mof' && `${o.body}, ${o.year}`, counts[r.id] && `${counts[r.id]}+ דיווחים בגלוי`].filter(Boolean).join(' · ');
          return (
            <button type="button" className="rank" key={r.id} onClick={() => onPick(r.id)}>
              <span className="name">{r.l}<small>{details}</small></span>
              <span className="lane-line" dir="ltr" aria-hidden="true"><i className="ball" style={{ left: `calc(var(--r) + ${o[field] / max} * (100% - var(--r) * 2))`, '--blink': `${(i * 1.7) % 6}s` }} /></span>
              <b dir="ltr">{money(o[field])}</b>
            </button>
          );
        })}
        {!shown.length && <p className="who">{elsewhere.length ? 'לא ברשימה הזו, אבל נמצא למטה.' : 'אין מקצוע כזה. אפשר לנסות מילה אחרת.'}</p>}
        {missing && <button type="button" className="btn accent start" onClick={() => onAdd(missing)}>להוסיף את “{missing}” עם השכר שלי</button>}
      </div>
      {!all && !query && shown.length > 15 && <button type="button" className="ghost" onClick={() => setAll(true)}>עוד {shown.length - 15} מקצועות</button>}
      <p className="source">{about} מקור: {officialSource({ src })}.</p>
    </Page>
  );
}
