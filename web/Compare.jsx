import { useEffect, useRef, useState } from 'react';
import { MIN_OPEN, SEN } from '../shared/catalog.js';
import { fetchStats, label, money } from './lib.js';
import { OFFICIAL, officialScope, officialSource } from './official.js';
import { Alert, Page, RoleTray } from './parts.jsx';

const MAX = 3;
const kindOf = (o) => (o.med ? 'חציון' : 'ממוצע');
const comparable = (o) => `${o.src}|${o.year}|${kindOf(o)}|${o.body ?? ''}`;

export default function Compare({ roles, setRoles, member, onContribute }) {
  const [sen, setSen] = useState('');
  const [adding, setAdding] = useState(roles.length < 2);
  const [stats, setStats] = useState({});
  const [err, setErr] = useState('');

  // Keyboard focus stays in the list when it changes.
  const list = useRef(null);
  const had = useRef(roles.length);
  useEffect(() => {
    if (had.current === roles.length) return;
    had.current = roles.length;
    const all = list.current.querySelectorAll('.lane .round');
    (all[all.length - 1] ?? document.querySelector('main h1'))?.focus({ preventScroll: true });
  }, [roles]);

  useEffect(() => {
    let live = true;
    setErr('');
    Promise.all(roles.map((role) => fetchStats({ role, sen, edu: '', reg: '' }).then((s) => [role, s]))).then(
      (all) => { if (live) setStats(Object.fromEntries(all)); },
      (e) => { if (live) setErr(e.message); },
    );
    return () => { live = false; };
  }, [roles, sen]);

  // Reports for all of them, or the official figure for all of them: never one of each.
  const byReports = roles.every((r) => stats[r]?.med);
  const open = byReports ? roles : [];
  const lo = Math.min(...open.map((r) => stats[r].low ?? stats[r].med * 0.8)) * 0.9;
  const hi = Math.max(...open.map((r) => stats[r].high ?? stats[r].med * 1.2)) * 1.05;
  const pct = (v) => ((v - lo) / (hi - lo)) * 100;
  const ranked = [...open].sort((a, b) => stats[b].med - stats[a].med);
  const diff = ranked.length > 1 ? stats[ranked[0]].med - stats[ranked.at(-1)].med : null;
  const officials = roles.map((r) => OFFICIAL[r]).filter(Boolean);
  const mixed = new Set(officials.map(comparable)).size > 1;

  return (
    <Page title="זה מול זה" below={
      <>
        {!!officials.length && <section className="official"><h2 className="h2">הנתונים הרשמיים</h2>
          {mixed && <p className="body"><strong>אי אפשר להשוות ביניהם ישירות:</strong> הם שונים בשנה, באוכלוסייה או בסוג המדד.</p>}
          <ul className="sources">{roles.map((r) => { const o = OFFICIAL[r]; return o && <li key={r}><b>{label('role', r)}</b><span className="grow">{kindOf(o)} {o.year}, {o.title}. {officialScope(o)}. <a href={o.url} target="_blank" rel="noreferrer">{officialSource(o)}</a></span>{member && <strong dir="ltr">{money(o.med ?? o.avg)}</strong>}</li>; })}</ul></section>}
        {!member && <section className="join"><div><h2>רוצים לראות את הדיווחים?</h2><p>מוסיפים את השכר שלך, בלי שם, והכול נפתח.</p></div><button type="button" className="btn accent" onClick={() => onContribute()}>להוסיף את השכר שלי</button></section>}
      </>}>
      {member && roles.length > 0 && <div className="segments dark scrolls" role="group" aria-label="ותק">{[{ id: '', l: 'כל ותק' }, ...SEN].map((s) => <button type="button" key={s.id} aria-pressed={sen === s.id} onClick={() => setSen(s.id)}>{s.l}</button>)}</div>}
      {diff !== null && <p className="who big" role="status">{diff === 0 ? 'החציונים זהים.' : <>ל{label('role', ranked[0])} חציון גבוה ב-<span className="hot" dir="ltr">{money(diff)}</span> מאשר ל{label('role', ranked.at(-1))}.</>}</p>}
      <Alert>{err}</Alert>
      {member && !byReports && roles.length > 0 && Object.keys(stats).length > 0 && <p className="note">מוצג הנתון הרשמי, כי לא לכל התפקידים כאן יש מספיק דיווחים.</p>}
      <div className="versus" ref={list}>
        {roles.map((role, i) => {
          const s = stats[role];
          const o = OFFICIAL[role];
          return (
            <section className="lane" key={role}>
              <div className="lane-name"><h2>{label('role', role)}</h2>
                <p>{!s ? 'טוען…' : !s.enough ? `עוד אין ${MIN_OPEN} דיווחים שאפשר להציג` : s.locked ? `${s.n}+ דיווחים, נעולים` : `${s.n}+ דיווחים${s.rough ? ', הערכה' : ''}${s.q1 ? `, מחציתם בין ${money(s.q1)} ל-${money(s.q3)}` : ''}`}</p></div>
              {byReports ? (
                <div className="lane-line tall" dir="ltr" role="img" aria-label={`${s.rough ? 'בערך' : 'חציון'} ${money(s.med)}`}>
                  {s.q1 && <u style={{ left: `${pct(s.q1)}%`, width: `${Math.max(1, pct(s.q3) - pct(s.q1))}%` }} />}
                  <i className="ball" style={{ left: `clamp(62px, ${pct(s.med)}%, 100% - 62px)`, '--blink': `${i * 1.7}s` }} /><b style={{ left: `clamp(62px, ${pct(s.med)}%, 100% - 62px)` }}>{money(s.med)}</b>
                </div>
              ) : o ? <div className="lane-official"><b dir="ltr">{money(o.med ?? o.avg)}</b><small>{kindOf(o)} רשמי, {o.year}</small></div> : <span className="grow" />}
              <button type="button" className="round dark" aria-label={`הסרת ${label('role', role)}`} onClick={() => setRoles(roles.filter((r) => r !== role))}>✕</button>
            </section>
          );
        })}
      </div>
      {adding && roles.length < MAX ? <RoleTray exclude={roles} close={() => setAdding(false)} pick={(id) => { setRoles([...roles, id]); setAdding(roles.length + 1 < 2); }} />
        : roles.length < MAX && <button type="button" className="ghost" onClick={() => setAdding(true)}>+ עוד תפקיד</button>}
    </Page>
  );
}
