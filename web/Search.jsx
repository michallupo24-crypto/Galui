import { useEffect, useState } from 'react';
import { DIMS, MIN_PER_GENDER, MIN_REPORTS } from '../shared/catalog.js';
import Chart from './Chart.jsx';
import { DIM_LABEL, fetchStats, label, money, rounded, shortLabel, useCountUp, useWidth } from './lib.js';
import { GENDER_GAP_URL, OFFICIAL, officialGap, officialScope, officialSource } from './official.js';
import { Alert, Sentence } from './parts.jsx';

const STATS = {
  low: ['חמישית נמוכה', (n) => `ממוצע ${Math.max(3, Math.round(n / 5))} הדיווחים הנמוכים`],
  med: ['חציון', () => 'חצי מהמדווחים מרוויחים יותר מזה, וחצי פחות'],
  avg: ['ממוצע', () => 'סך כל הדיווחים חלקי מספרם'],
  high: ['חמישית גבוהה', (n) => `ממוצע ${Math.max(3, Math.round(n / 5))} הדיווחים הגבוהים`],
};

export default function Search({ filters, setFilters, chosen, jobs, member, onContribute, onCompare, say }) {
  const [open, setOpen] = useState(null);
  const [touched, setTouched] = useState(chosen);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetchStats(filters).then(
      (stats) => { if (live) { setErr(''); setData({ filters, stats }); } },
      (e) => { if (live) setErr(e.message); },
    );
    return () => { live = false; };
  }, [filters, attempt]);

  const pick = (k, v) => { setFilters({ ...filters, [k]: v }); setOpen(null); setTouched(true); };
  const clear = () => setFilters({ ...filters, sen: '', edu: '', reg: '' });
  const s = data?.stats;
  // Text about the numbers follows the filters they were fetched for.
  const shown = data?.filters;
  const mine = member && shown && jobs.find((j) => j.role === shown.role);
  const peers = member && jobs.find((j) => j.role === filters.role)?.peers;
  const amongPeers = peers && DIMS.every((d) => (filters[d] || '') === peers[d]);
  const share = async () => {
    try { await navigator.clipboard.writeText(window.location.href); say('הקישור לחיפוש הועתק.'); } catch { say('לא הצלחנו להעתיק. אפשר להעתיק משורת הכתובת.'); }
  };

  const [stat, setStat] = useState('med');
  const unlocked = s?.enough && !s.locked;

  return (
    <main>
      <section className="stage">
        <div className="in">
          <h1 className="small-title">כמה מרוויחים</h1>
          <Sentence values={filters} open={open} setOpen={(k) => { setOpen(k); setTouched(true); }} pick={pick} />
          {(member || touched) && <div className="toolbar">
            {peers && <button type="button" className="ghost" aria-pressed={!!amongPeers} onClick={() => { setOpen(null); setFilters(amongPeers ? { ...filters, sen: '', edu: '', reg: '' } : { ...filters, ...peers }); }}>אנשים כמוני</button>}
            {DIMS.some((d) => filters[d]) && <button type="button" className="ghost" onClick={clear}>איפוס סינון</button>}
            <button type="button" className="ghost" onClick={() => onCompare(filters.role)}>השוואה לתפקיד אחר</button>
            {touched && <button type="button" className="ghost" onClick={share}>העתקת קישור</button>}
          </div>}
          {err && <div className="notice"><Alert>{err}</Alert><button type="button" className="ghost" onClick={() => setAttempt(attempt + 1)}>לנסות שוב</button></div>}
          {!s && !err && <div className="waiting" role="status" aria-label="טוען" />}
          {!err && unlocked && <Results s={s} shown={shown} mine={mine} stat={stat} setStat={setStat} />}
          {!err && s && !unlocked && <Closed s={s} shown={shown} pick={pick} mine={mine} member={member} onContribute={onContribute} />}
        </div>
      </section>
      {!err && s && <div className="in below">
        {unlocked && <Breakdown s={s} shown={shown} pick={pick} />}
        <Official role={shown.role} />
      </div>}
    </main>
  );
}

/** Public figures. Kept apart from the reports: a different population and year. */
function Official({ role }) {
  const o = OFFICIAL[role];
  if (!o) return null;
  const gap = officialGap(role);
  return (
    <section className="official">
      <h2 className="h2">ומה אומרים הנתונים הרשמיים?</h2>
      <p className="body">{o.med && <>חציון <b dir="ltr">{money(o.med)}</b></>}{o.med && o.avg && ', '}{o.avg && <>ממוצע <b dir="ltr">{money(o.avg)}</b></>} ברוטו לחודש. {o.title}, {o.year}. {officialScope(o)}. מקור: <a href={o.url} target="_blank" rel="noreferrer">{officialSource(o)}</a>.</p>
      {gap && <p className="body">בקבוצת “{gap.group}” נשים הרוויחו בממוצע {gap.pct}% פחות מגברים לשעת עבודה, 2022. מקור: <a href={GENDER_GAP_URL} target="_blank" rel="noreferrer">הלמ"ס</a>.</p>}
    </section>
  );
}

/** Nothing to show yet: either the visitor has not added a salary, or there are too few reports. */
function Closed({ s, shown, pick, mine, member, onContribute }) {
  const active = DIMS.filter((d) => shown[d]);
  const o = !s.enough && OFFICIAL[shown.role];
  const text = s.enough ? `${s.n} דיווחים ישנים פה`
    : 'עוד אין מספיק דיווחים';
  return (
    <>
      <div className="read">
        <div><p className="who big">{text}</p>
          <p className="note">{s.enough ? 'מוסיפים את השכר שלך, והם מתעוררים.' : `מציגים רק כשיש לפחות ${MIN_REPORTS} דיווחים תואמים, ואי אפשר להסיק מהם על קבוצה קטנה יותר.${o ? ` בינתיים, ה${o.med ? 'חציון' : 'ממוצע'} הרשמי מ-${o.year}.` : ''}`}{mine?.pending && ' הדיווח שלך נשמר ויתפרסם בתוך שבוע.'}</p></div>
        <div className="figure" dir="ltr"><span>₪</span>{o ? (o.med ?? o.avg).toLocaleString('he-IL') : '??,???'}</div>
      </div>
      <Sleepers n={s.enough ? s.n : 3} />
      <div className="under">
        {!s.enough && active.length > 0 ? <div className="toolbar"><span className="note">להרחיב:</span>{active.map((d) => <button type="button" key={d} className="ghost" onClick={() => pick(d, '')}>בלי “{shortLabel(d, shown[d])}”</button>)}</div> : <p>{member ? '' : 'בלי שם, מייל או טלפון. כ-2 דקות.'}</p>}
        {!member && <button type="button" className="btn accent" onClick={() => onContribute()}>להוסיף את השכר שלי</button>}
      </div>
    </>
  );
}

/** Sleeping balls in a heap. Only their number is real: the order says nothing about salaries. */
function Sleepers({ n }) {
  const [ref, width] = useWidth();
  const r = width < 640 ? 10 : 15;
  const row = Math.max(1, Math.floor(width / (r * 2 + 2)));
  const count = Math.min(n, row * 5);
  const balls = [];
  let left = count; let level = 0;
  const base = Math.min(row, Math.ceil((count + 10) / 5) + 6);
  while (left > 0 && width) {
    const here = Math.min(left, Math.max(1, base - level));
    for (let i = 0; i < here; i += 1) balls.push([width / 2 + (i - (here - 1) / 2) * (r * 2 + 1), r + level * r * 1.75]);
    left -= here; level += 1;
  }
  return <div className="sleepers" ref={ref} aria-hidden="true" style={{ '--r': `${r}px`, height: r * 2 + Math.max(0, level - 1) * r * 1.75 + 6 }}>{balls.map(([x, y], i) => <i key={i} className="ball asleep" style={{ left: x, bottom: y - r, '--blink': `${(i * 0.37) % 3}s` }} />)}</div>;
}

function Results({ s, shown, mine, stat, setStat }) {
  const o = OFFICIAL[shown.role];
  const official = stat === 'off' && o;
  const key = STATS[stat] ? stat : 'med';
  const target = official ? o.med ?? o.avg : s[key];
  const value = useCountUp(target);
  const officialName = o && (o.med ? 'חציון רשמי' : 'ממוצע רשמי');
  const name = official ? officialName : STATS[key][0];
  const note = official ? `${o.title}, ${o.year}. ${officialScope(o)}.` : `${STATS[key][1](s.n)}.`;
  const marks = [{ value: target, label: name, text: rounded(target) }];
  if (mine) marks.push({ value: mine.monthly, label: 'השכר שלי', text: rounded(mine.monthly), you: true });
  return (
    <>
      <div className="read">
        <div>
          <p className="who">כחצי מהמדווחים מרוויחים בין <span dir="ltr">{money(s.q1)}</span> ל-<span dir="ltr">{money(s.q3)}</span></p>
          <p className="note">{note} {s.n} דיווחים.{mine && <strong> השכר שלך {standing(s, mine.monthly)}.</strong>}</p>
          <div className="stats">
            {Object.entries(STATS).map(([k, [l]]) => <button type="button" key={k} aria-pressed={!official && key === k} onClick={() => setStat(k)}>{l}</button>)}
            {o && <button type="button" aria-pressed={!!official} onClick={() => setStat('off')}>{officialName}</button>}
          </div>
        </div>
        <div className="figure" dir="ltr"><span>₪</span>{rounded(value).slice(1)}</div>
      </div>
      <Chart hist={s.hist} q1={s.q1} q3={s.q3} marks={marks} />
    </>
  );
}

/** Estimated from the salary ranges: an exact rank would let someone probe other people's figures. */
function standing({ hist, n }, monthly) {
  const i = Math.floor((monthly - hist.start) / hist.width);
  const below = hist.counts.slice(0, Math.max(0, i)).reduce((a, b) => a + b, 0) + (hist.counts[i] ?? 0) / 2;
  const pct = Math.round((below / n) * 20) * 5;
  if (pct <= 5) return 'בין הנמוכים בצירוף הזה';
  if (pct >= 95) return 'בין הגבוהים בצירוף הזה';
  return `גבוה מכ-${pct}% מהדיווחים`;
}

function Breakdown({ s, shown, pick }) {
  const dims = DIMS.filter((d) => s.breakdown[d]?.length);
  const [chosen, setChosen] = useState('sen');
  if (s.gender) dims.push('gender');
  if (!dims.length) return null;
  const dim = dims.includes(chosen) ? chosen : dims[0];
  const names = { ...DIM_LABEL, gender: 'מגדר' };
  const gap = s.gender && Math.round((1 - s.gender.f / s.gender.m) * 100);
  return (
    <section className="breakdown">
      <div className="row between">
        <h2 className="h2">חציון לפי {names[dim]}</h2>
        <div className="segments">{dims.map((d) => <button type="button" key={d} aria-pressed={d === dim} onClick={() => setChosen(d)}>{names[d]}</button>)}</div>
      </div>
      {dim === 'gender' && <div className="list">{[['נשים', s.gender.f], ['גברים', s.gender.m]].map(([l, v]) => <div key={l} className="line"><span>{l}</span><i /><b dir="ltr">{money(v)}</b></div>)}</div>}
      {dim !== 'gender' && <div className="list">
        {s.breakdown[dim].map((b) => (
          <button type="button" key={b.id} className="line" onClick={() => pick(dim, b.id)}>
            <span>{label(dim, b.id)}</span><i /><span className="small muted">{b.n} דיווחים</span><b dir="ltr">{money(b.med)}</b>
          </button>
        ))}
      </div>}
      {dim === 'gender' ? <p className="small muted">{gap === 0 ? 'החציונים זהים.' : `החציון של נשים ${gap > 0 ? 'נמוך' : 'גבוה'} ב-${Math.abs(gap)}% מזה של גברים.`} זה פער גולמי: הוא לא מביא בחשבון ותק והיקף משרה. מוצג רק כשיש לפחות {MIN_PER_GENDER} דיווחים מכל צד.</p>
        : <p className="small muted">{label('role', shown.role)}. מוצגות רק קבוצות עם {MIN_REPORTS} דיווחים ומעלה. לחיצה על שורה מסננת לפיה.</p>}
    </section>
  );
}
