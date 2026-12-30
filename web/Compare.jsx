import { useEffect, useState } from 'react';
import { MIN_REPORTS, SEN } from '../shared/catalog.js';
import { fetchStats, label, money } from './lib.js';
import { OFFICIAL } from './official.js';
import { Alert, Tray } from './parts.jsx';

const MAX = 3;
const COLORS = ['orange', 'ink', 'stone'];

export default function Compare({ roles, setRoles, member, onContribute }) {
  const [sen, setSen] = useState('');
  const [adding, setAdding] = useState(roles.length < 2);
  const [stats, setStats] = useState({});
  const [err, setErr] = useState('');

  useEffect(() => {
    let live = true;
    setErr('');
    Promise.all(roles.map((role) => fetchStats({ role, sen, edu: '', reg: '' }).then((s) => [role, s]))).then(
      (all) => { if (live) setStats(Object.fromEntries(all)); },
      (e) => { if (live) setErr(e.message); },
    );
    return () => { live = false; };
  }, [roles, sen]);

  const open = roles.filter((r) => stats[r]?.med);
  const lo = Math.min(...open.map((r) => stats[r].low)) * 0.9;
  const hi = Math.max(...open.map((r) => stats[r].high)) * 1.05;
  const pct = (v) => ((v - lo) / (hi - lo)) * 100;
  const ranked = [...open].sort((a, b) => stats[b].med - stats[a].med);
  const diff = ranked.length > 1 && stats[ranked[0]].med - stats[ranked.at(-1)].med;
  const sources = new Set(roles.map((r) => OFFICIAL[r]?.src).filter(Boolean));

  return (
    <main className="page">
      <header className="head"><span className="eyebrow">עד {MAX} תפקידים, זה מול זה.</span><h1>מי מרוויח יותר?</h1></header>
      <div className="row between">
        {roles.length < MAX ? <button type="button" className="btn dark" aria-expanded={adding} onClick={() => setAdding(!adding)}>+ הוספת תפקיד</button> : <span className="small muted">כדי להוסיף תפקיד, מסירים אחד מהרשימה.</span>}
        <label className="select"><span>ותק</span>
          <select value={sen} onChange={(e) => setSen(e.target.value)}><option value="">כל ותק</option>{SEN.map((s) => <option key={s.id} value={s.id}>{s.l}</option>)}</select></label>
      </div>
      {adding && roles.length < MAX && <Tray dim="role" exclude={roles} reporting close={() => setAdding(false)} pick={(id) => { setRoles([...roles, id]); setAdding(roles.length + 1 < 2); }} />}
      <Alert>{err}</Alert>
      {diff !== false && <p className="gap-note" role="status">{diff === 0 ? 'החציונים זהים.' : <>החציון של {label('role', ranked[0])} גבוה ב-<span dir="ltr">{money(diff)}</span> מזה של {label('role', ranked.at(-1))}.</>}</p>}
      <div className="versus">
        {roles.map((role, i) => {
          const s = stats[role];
          const o = OFFICIAL[role];
          return (
            <section className="lane" key={role} style={{ '--c': `var(--${COLORS[i]})` }}>
              <div className="row between"><h2 className="h3 name">{label('role', role)}</h2>
                <button type="button" className="round soft" aria-label={`הסרת ${label('role', role)}`} onClick={() => setRoles(roles.filter((r) => r !== role))}>✕</button></div>
              {s?.med && (
                <div className="track" dir="ltr" role="img" aria-label={`חציון ${money(s.med)}, מחצית מהמדווחים בין ${money(s.q1)} ל-${money(s.q3)}`}>
                  <div className="rail" /><div className="band" style={{ left: `${pct(s.q1)}%`, width: `${Math.max(1, pct(s.q3) - pct(s.q1))}%` }} />
                  <div className="med" style={{ left: `${Math.max(8, Math.min(92, pct(s.med)))}%` }}><b>{money(s.med)}</b></div>
                </div>
              )}
              <span className="small muted">
                {!s ? 'טוען…' : !s.enough ? `עדיין אין ${MIN_REPORTS} דיווחים שאפשר להציג.` : s.locked ? `${s.n} דיווחים. החציון נפתח אחרי שמוסיפים שכר.`
                  : <>{s.n} דיווחים · מחצית מהם בין <span dir="ltr">{money(s.q1)}</span> ל-<span dir="ltr">{money(s.q3)}</span></>}
                {o && <> · {o.med ? 'חציון' : 'ממוצע'} רשמי, {o.year}: <strong dir="ltr">{money(o.med ?? o.avg)}</strong></>}
              </span>
            </section>
          );
        })}
        {!roles.length && <section className="card"><p className="body">בוחרים שני תפקידים לפחות.</p></section>}
      </div>
      {sources.size > 1 && <p className="small muted">שימו לב: חלק מהנתונים הרשמיים כאן הם של כלל המשק כולל משרות חלקיות, וחלק של המגזר הציבורי במשרה מלאה. אי אפשר להשוות ביניהם ישירות.</p>}
      {!member && <section className="device salary"><h2 className="h2">רוצים לראות את החציונים מהדיווחים?</h2><span className="note">מוסיפים את השכר שלכם, אנונימית, והכול נפתח.</span><button type="button" className="btn accent" onClick={() => onContribute()}>להוסיף את השכר שלי</button></section>}
    </main>
  );
}
