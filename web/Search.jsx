import { useEffect, useState } from 'react';
import { DIMS, MIN_PER_GENDER, MIN_REPORTS } from '../shared/catalog.js';
import Chart from './Chart.jsx';
import { DIM_LABEL, fetchStats, label, money, rounded, shortLabel, useCountUp, useInterval } from './lib.js';
import { GENDER_GAP_URL, OFFICIAL, officialGap, officialScope, officialSource } from './official.js';
import { Alert, Tiles } from './parts.jsx';

const STATS = {
  low: ['חמישית נמוכה', (n) => `ממוצע ${Math.max(3, Math.round(n / 5))} הדיווחים הנמוכים`],
  med: ['חציון', () => 'חצי מהמדווחים מרוויחים יותר מזה, וחצי פחות'],
  avg: ['ממוצע', () => 'סך כל הדיווחים חלקי מספרם'],
  high: ['חמישית גבוהה', (n) => `ממוצע ${Math.max(3, Math.round(n / 5))} הדיווחים הגבוהים`],
};
// Roles the landing page rotates through until someone picks one.
const FEATURED = ['be', 'ns', 'mk', 'tc', 'ac', 'el', 'da', 'lw', 'sw', 'ce', 'cs', 'td'];
const FACTS = [
  ['בלי שם, מייל או טלפון', 'שם משתמש אקראי משתי מילים ומספר. לא מבקשים ולא שומרים שום פרט מזהה.', 'coral'],
  [`לפחות ${MIN_REPORTS} דיווחים`, 'מתחת לזה לא מוצג כלום. גם מעל זה מוצגים רק סיכומים וטווחי שכר, בלי הפרטים של אף מדווח.', 'yellow'],
  ['מעוגל ומושהה', 'הסכומים מעוגלים, ודיווח חדש מתפרסם אחרי השהיה אקראית של יומיים עד שבוע.', 'mint'],
];

export default function Search({ filters, setFilters, chosen, jobs, member, onContribute, onCompare, say }) {
  const [open, setOpen] = useState(null);
  const [touched, setTouched] = useState(chosen);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);

  useInterval(() => {
    const i = FEATURED.indexOf(filters.role);
    setFilters({ ...filters, role: FEATURED[(i + 1) % FEATURED.length] }, false);
  }, 2800, !member && !touched && !open);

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

  return (
    <main className="page">
      <header className="head">
        <span className="eyebrow">{member && s?.enough ? `${s.n} דיווחים · לוחצים על אריח כדי לשנות` : 'שכר בישראל, מדווח אנונימית. לוחצים על האריחים כדי לשנות.'}</span>
        <h1>כמה מרוויחים?</h1>
      </header>
      <Tiles values={filters} open={open} setOpen={(k) => { setOpen(k); setTouched(true); }} pick={pick} />
      {member && <div className="toolbar">
        {peers && <button type="button" className="btn yellow-soft" aria-pressed={!!amongPeers} onClick={() => { setOpen(null); setFilters(amongPeers ? { ...filters, sen: '', edu: '', reg: '' } : { ...filters, ...peers }); }}>{amongPeers ? '✓ ' : ''}אנשים כמוני</button>}
        <button type="button" className="btn white" onClick={() => onCompare(filters.role)}>השוואה לתפקיד אחר</button>
        {touched && <button type="button" className="btn white" onClick={share}>העתקת קישור</button>}
      </div>}
      {!s && !err && <div className="device loading" role="status" aria-label="טוען" />}
      {err && <div className="card"><Alert>{err}</Alert><button type="button" className="btn soft start" onClick={() => setAttempt(attempt + 1)}>לנסות שוב</button></div>}
      {!err && s?.enough && !s.locked && <Results s={s} shown={shown} mine={mine} pick={pick} clear={clear} />}
      {!err && s && !member && <Teaser s={s} shown={shown} pick={pick} onContribute={onContribute} />}
      {!err && s && !s.enough && member && <TooFew shown={shown} pick={pick} mine={mine} />}
      {!member && (
        <div className="facts">{FACTS.map(([t, d, c]) => <div key={c} className={`fact ${c}`}><h2>{t}</h2><p>{d}</p></div>)}</div>
      )}
    </main>
  );
}

function Teaser({ s, shown, pick, onContribute }) {
  return (
    <>
      <section className="device">
        <div className="readout">
          <div className="row"><span className="equals" aria-hidden="true">=</span><b>חציון</b>{s.enough && <span className="dim">{s.n} דיווחים</span>}</div>
          <div className="big-number" dir="ltr">₪??,???</div>
          <span className="note">{s.enough ? 'מוסיפים שכר כדי לראות' : 'עדיין אין מספיק דיווחים כאן. השכר שלך מקרב אותנו לשם.'}</span>
        </div>
        <div className="cta">
          <h2>מוסיפים שכר, רואים שכר</h2>
          <p>מוסיפים את השכר שלכם, בלי שם, מייל או טלפון, והתמונה נפתחת.</p>
          <button type="button" className="btn yellow" onClick={onContribute}>להוסיף את השכר שלי</button>
          <span className="small dim">חינם · כ-2 דקות</span>
        </div>
      </section>
      {s.enough ? (
        <section className="card">
          <div><h2 className="h2">רוב המדווחים מרוויחים בין <span className="blurred" aria-hidden="true">₪••,•••</span> ל-<span className="blurred" aria-hidden="true">₪••,•••</span></h2><span className="small muted">{s.n} דיווחים בצירוף הזה</span></div>
          <Chart locked />
          <Official role={shown.role} />
        </section>
      ) : <TooFew shown={shown} pick={pick} />}
    </>
  );
}

/** Public figures. Kept apart from the reports: a different population and year. */
function Official({ role }) {
  const o = OFFICIAL[role];
  if (!o) return null;
  return <p className="small muted">{o.med ? 'חציון' : 'ממוצע'} רשמי: <strong dir="ltr">{money(o.med ?? o.avg)}</strong> · {o.title}, {o.year}. {officialScope(o)}. מקור: <a href={o.url} target="_blank" rel="noreferrer">{officialSource(o)}</a>.</p>;
}

function TooFew({ shown, pick, mine }) {
  const active = DIMS.filter((d) => shown[d]);
  return (
    <section className="card">
      <h2 className="h2">עדיין אין מספיק דיווחים לצירוף הזה</h2>
      <p className="body">כדי שאף אחד לא יהיה מזוהה, נתונים מוצגים רק כשיש לפחות {MIN_REPORTS} דיווחים תואמים, וגם אז רק אם אי אפשר להסיק מהם על קבוצה קטנה יותר.{active.length ? ' אפשר להרחיב את החיפוש:' : ''}</p>
      {!!active.length && <div className="wrap">{active.map((d) => <button type="button" key={d} className={`btn b-${d}`} onClick={() => pick(d, '')}>בלי “{shortLabel(d, shown[d])}”</button>)}</div>}
      {mine?.pending && <p className="small muted">הדיווח שלך נשמר ויתפרסם בתוך שבוע.</p>}
      <Official role={shown.role} />
    </section>
  );
}

function Results({ s, shown, mine, pick, clear }) {
  const [stat, setStat] = useState('med');
  const o = OFFICIAL[shown.role];
  const official = stat === 'off' && o;
  const key = STATS[stat] ? stat : 'med';
  const target = official ? o.med ?? o.avg : s[key];
  const value = useCountUp(target);
  const officialName = o && (o.med ? 'חציון רשמי' : 'ממוצע רשמי');
  const name = official ? officialName : STATS[key][0];
  const note = official ? `${o.title}, ${o.year} · ${officialScope(o)}` : STATS[key][1](s.n);
  const marks = [{ value: target, label: name, text: rounded(target) }];
  if (mine) marks.push({ value: mine.monthly, label: 'השכר שלי', text: rounded(mine.monthly), you: true });
  return (
    <>
      <section className="device">
        <div className="readout">
          <div className="row"><span className="equals" aria-hidden="true">=</span><b>{name}</b>{!official && <span className="dim">{s.n} דיווחים</span>}</div>
          <div className="big-number" dir="ltr">{rounded(value)}</div>
          <span className="note">{note}</span>
        </div>
        <div className="keys">
          {Object.entries(STATS).map(([k, [l]]) => <button type="button" key={k} className="key" aria-pressed={!official && key === k} onClick={() => setStat(k)}>{l}</button>)}
          {o && <button type="button" className="key sky" aria-pressed={!!official} onClick={() => setStat('off')}>{officialName}</button>}
          <button type="button" className="key reset" onClick={clear}>איפוס סינון</button>
        </div>
      </section>
      <section className="card">
        <div className="row between end">
          <div><h2 className="h2">כחצי מהמדווחים מרוויחים בין <span dir="ltr">{money(s.q1)}</span> ל-<span dir="ltr">{money(s.q3)}</span></h2><span className="small muted">{s.n} דיווחים · שכר חודשי ברוטו</span></div>
          {mine && <span className="pill">{standing(s, mine.monthly)}</span>}
        </div>
        <Chart hist={s.hist} q1={s.q1} q3={s.q3} marks={marks} />
        <Official role={shown.role} />
      </section>
      <Breakdown s={s} shown={shown} pick={pick} />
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
  const names = { ...DIM_LABEL, gender: 'מגדר' };
  const dim = dims.includes(chosen) ? chosen : dims[0];
  return (
    <section className="card">
      <div className="row between">
        <h2 className="h2">חציון לפי {names[dim]}</h2>
        <div className="segments">{dims.map((d) => <button type="button" key={d} aria-pressed={d === dim} onClick={() => setChosen(d)}>{names[d]}</button>)}</div>
      </div>
      {dim === 'gender' ? <Gender medians={s.gender} role={shown.role} /> : <>
        <div className="list">
          {s.breakdown[dim].map((b) => (
            <button type="button" key={b.id} className="line" onClick={() => pick(dim, b.id)}>
              <span>{label(dim, b.id)}</span><i /><span className="small muted">{b.n} דיווחים</span><b dir="ltr">{money(b.med)}</b>
            </button>
          ))}
        </div>
        <p className="small muted">{label('role', shown.role)}. מוצגות רק קבוצות עם {MIN_REPORTS} דיווחים ומעלה. לחיצה על שורה מסננת לפיה.</p>
      </>}
    </section>
  );
}

function Gender({ medians, role }) {
  const pct = Math.round((1 - medians.f / medians.m) * 100);
  const official = officialGap(role);
  return (
    <>
      <div className="list">{[['נשים', medians.f], ['גברים', medians.m]].map(([l, v]) => <div key={l} className="line"><span>{l}</span><i /><b dir="ltr">{money(v)}</b></div>)}</div>
      <p className="small muted">{pct === 0 ? 'החציונים זהים.' : `החציון של נשים ${pct > 0 ? 'נמוך' : 'גבוה'} ב-${Math.abs(pct)}% מזה של גברים.`} זה פער גולמי: הוא לא מביא בחשבון ותק והיקף משרה. מוצג רק כשיש לפחות {MIN_PER_GENDER} דיווחים מכל צד.
        {official && <> בקבוצת “{official.group}” כולה נשים הרוויחו בממוצע {official.pct}% פחות לשעה, 2022 (<a href={GENDER_GAP_URL} target="_blank" rel="noreferrer">הלמ"ס</a>).</>}</p>
    </>
  );
}
