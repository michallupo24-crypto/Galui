import { useEffect, useState } from 'react';
import { DIMS, FLAG_KINDS, MIN_DETAIL, MIN_OPEN, MIN_PER_GENDER, MIN_REPORTS } from '../shared/catalog.js';
import Chart from './Chart.jsx';
import Pile from './Pile.jsx';
import { DIM_LABEL, api, fetchStats, label, money, roleStatus, rounded, useCountUp, useWidth } from './lib.js';
import { GENDER_GAP_URL, OFFICIAL, officialGap, officialScope, officialSource } from './official.js';
import { Alert, SearchSentence } from './parts.jsx';

const STATS = {
  low: ['חמישית נמוכה', (n) => `ממוצע ${Math.max(3, Math.round(n / 5))} הדיווחים הנמוכים`],
  med: ['חציון', () => 'חצי מהמדווחים מרוויחים יותר מזה, וחצי פחות'],
  avg: ['ממוצע', () => 'סך כל הדיווחים חלקי מספרם'],
  high: ['חמישית גבוהה', (n) => `ממוצע ${Math.max(3, Math.round(n / 5))} הדיווחים הגבוהים`],
};

export default function Search({ demo, filters, setFilters, chosen, jobs, member, onContribute, onCompare, say }) {
  const [open, setOpen] = useState(null);
  const [touched, setTouched] = useState(chosen);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    // A filtered group has only a median; it is shown on the distribution of the whole role.
    const whole = { role: filters.role, sen: '', edu: '', reg: '' };
    Promise.all([fetchStats(filters), fetchStats(whole)]).then(
      ([stats, base]) => { if (live) { setErr(''); setData({ filters, stats, base }); } },
      (e) => { if (live) setErr(e.message); },
    );
    return () => { live = false; };
  }, [filters, attempt]);

  const pick = (k, v) => { setFilters(k === 'role' ? { ...filters, role: v } : { role: filters.role, sen: '', edu: '', reg: '', ...(k && { [k]: v }) }); setOpen(null); setTouched(true); };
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
  const alone = member && mine && !DIMS.some((d) => shown[d]);

  return (
    <main>
      <section className="stage">
        <div className="in">
          <h1 className="small-title" tabIndex={-1}>כמה מרוויחים</h1>
          <SearchSentence filters={filters} open={open} setOpen={(k) => { setOpen(k); setTouched(true); }} pick={pick} />
          {(member || touched) && <div className="toolbar">
            {peers && <button type="button" className="ghost" aria-pressed={!!amongPeers} onClick={() => { setOpen(null); setFilters(amongPeers ? { ...filters, sen: '', edu: '', reg: '' } : { ...filters, ...peers }); }}>אנשים כמוני, לפי {DIM_LABEL[DIMS.find((d) => peers[d])]}</button>}
            <button type="button" className="ghost" onClick={() => onCompare(filters.role)}>השוואה לתפקיד אחר</button>
            {touched && <button type="button" className="ghost" onClick={share}>העתקת קישור</button>}
          </div>}
          {err && <div className="notice"><Alert>{err}</Alert><button type="button" className="ghost" onClick={() => setAttempt(attempt + 1)}>לנסות שוב</button></div>}
          {!s && !err && <div className="waiting" role="status" aria-label="טוען" />}
          {!err && unlocked && <Results demo={demo} s={s} base={data.base} shown={shown} mine={mine} stat={stat} setStat={setStat} />}
          {!err && s && !s.enough && alone && <Alone role={shown.role} mine={mine} pick={pick} />}
          {!err && s && !unlocked && !(!s.enough && alone) && <Closed demo={demo} s={s} shown={shown} pick={pick} mine={mine} member={member} onContribute={onContribute} />}
        </div>
      </section>
      {!err && s && <div className="in below">
        {data.base.breakdown && <Breakdown s={data.base} shown={shown} pick={pick} />}
        <Official role={shown.role} />
        <Mistake key={shown.role} role={shown.role} say={say} />
      </div>}
    </main>
  );
}

/** "Something here is wrong": one tap, no free text, nothing about who reported. */
function Mistake({ role, say }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  if (roleStatus(role) && roleStatus(role) !== 'approved') return null;
  const send = async (kind) => {
    setBusy(true);
    try { await api('POST', '/flags', { role, kind }); say('תודה. נבדוק את זה.'); setOpen(false); } catch (e) { say(e.message); }
    setBusy(false);
  };
  const kinds = (about) => <div className="wrap">{FLAG_KINDS.filter((k) => k.about === about && (k.id !== 'official' || OFFICIAL[role])).map((k) => <button type="button" key={k.id} className="btn white" disabled={busy} onClick={() => send(k.id)}>{k.l}</button>)}</div>;
  return (
    <section className="mistake">
      <button type="button" className="link start" aria-expanded={open} onClick={() => setOpen(!open)}>משהו כאן לא נכון?</button>
      {open && <><h2 className="h3">במקצוע “{label('role', role)}”</h2>{kinds('role')}<h2 className="h3">בשכר</h2>{kinds('pay')}</>}
    </section>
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
function Closed({ demo, s, shown, pick, mine, member, onContribute }) {
  const active = DIMS.filter((d) => shown[d]);
  const o = !s.enough && OFFICIAL[shown.role];
  const text = s.enough ? `${s.n}+ דיווחים${demo ? ' לדוגמה' : ''} מחכים כאן`
    : 'עוד אין מספיק דיווחים';
  return (
    <>
      <div className="read">
        <div><p className="who big">{text}</p>
          <p className="note">{s.enough ? 'מוסיפים את השכר שלך, והם נפתחים.' : `מציגים רק כשיש לפחות ${active.length ? MIN_REPORTS : MIN_OPEN} דיווחים תואמים, ואי אפשר להסיק מהם על קבוצה קטנה יותר.${o ? ` בינתיים, ה${o.med ? 'חציון' : 'ממוצע'} הרשמי מ-${o.year}.` : ''}`}{mine?.pending && ' הדיווח שלך נשמר וייכנס לנתונים יחד עם עוד דיווחים.'}</p></div>
        <div className="figure" dir="ltr"><i>₪</i>{o ? (o.med ?? o.avg).toLocaleString('he-IL') : '??,???'}</div>
      </div>
      <Heap n={s.enough ? s.n : 3} asleep />
      <div className="under">
        {!s.enough && active.length > 0 ? <div className="toolbar">{active.map((d) => <button type="button" key={d} className="ghost" onClick={() => pick(d, '')}>בלי סינון</button>)}</div> : <p>{member ? '' : 'בלי שם, מייל או טלפון. כ-2 דקות.'}</p>}
        {!member && <button type="button" className="btn accent" onClick={() => onContribute({ role: shown.role })}>להוסיף את השכר שלי</button>}
      </div>
    </>
  );
}

/** The first to report a role: their salary against the official figure, and what did open. */
function Alone({ role, mine, pick }) {
  const [counts, setCounts] = useState({});
  useEffect(() => { api('GET', '/roles').then((r) => setCounts(r.counts), () => {}); }, []);
  const o = OFFICIAL[role];
  const real = o && (o.med ?? o.avg);
  const gap = o && mine.monthly - real;
  const opened = Object.keys(counts).slice(0, 8);
  return (
    <>
      <div className="read">
        <div><p className="who big">{!o ? 'הדיווח הראשון שלך נשמר' : gap === 0 ? 'בדיוק הנתון הרשמי' : <>{gap > 0 ? 'גבוה' : 'נמוך'} ב-<span className="hot" dir="ltr">{money(Math.abs(gap))}</span> מה{o.med ? 'חציון' : 'ממוצע'} הרשמי</>}</p>
          <p className="note">{o && `${o.med ? 'חציון' : 'ממוצע'} של ${money(real)}, ${o.title}, ${o.year}. ${officialScope(o)}. הוא ישן יותר ומתאר אוכלוסייה אחרת, ולכן ההשוואה מקורבת. `}{{ pending: 'המקצוע מחכה לאישור, ואחריו יופיע גם לאחרים. ', rejected: 'המקצוע לא אושר. אפשר לעדכן את הדיווח ולבחור מקצוע אחר. ' }[roleStatus(role)]}{roleStatus(role) !== 'rejected' && `כשיצטברו ${MIN_OPEN} דיווחים בתפקיד הזה, הם ייפתחו כאן.`}</p></div>
        <div className="figure" dir="ltr"><i>₪</i>{mine.monthly.toLocaleString('he-IL')}</div>
      </div>
      {o?.src === 'cbs' && <Pile classOf={(j) => (j.id === (role === 'fe' ? 'be' : role) ? '' : 'dim')} hero={{ value: mine.monthly, mood: 'glad' }} />}
      {opened.length > 0 && <div className="toolbar"><span className="note">כבר פתוחים:</span>{opened.map((id) => <button type="button" key={id} className="ghost" onClick={() => pick('role', id)}>{label('role', id)}</button>)}</div>}
    </>
  );
}

/** Balls in a heap. Only their number is real: the order says nothing about salaries. */
function Heap({ n, asleep }) {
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
  return <div className={`sleepers ${asleep ? 'breathing' : ''}`} ref={ref} aria-hidden="true" style={{ '--r': `${r}px`, height: r * 2 + Math.max(0, level - 1) * r * 1.75 + 6 }}>{balls.map(([x, y], i) => <i key={i} className={`ball ${asleep ? 'asleep' : ''}`} style={{ left: x, bottom: y - r }} />)}</div>;
}

function Results({ demo, s, base, shown, mine, stat, setStat }) {
  const o = OFFICIAL[shown.role];
  const detailed = !!s.hist;
  const group = DIMS.find((d) => shown[d]);
  const official = stat === 'off' && o;
  const key = detailed && STATS[stat] ? stat : 'med';
  const target = official ? o.med ?? o.avg : s[key];
  const value = useCountUp(target);
  const officialName = o && (o.med ? 'חציון רשמי' : 'ממוצע רשמי');
  const name = official ? officialName : s.rough ? 'הערכה' : STATS[key][0];
  const note = official ? `${o.title}, ${o.year}. ${officialScope(o)}.` : s.rough ? 'ממוצע שלושת הדיווחים האמצעיים, מעוגל לאלף הקרוב.' : `${STATS[key][1](s.n)}.`;
  const choices = [...Object.entries(STATS).filter(([k]) => detailed || k === 'med').map(([k, [l]]) => [k, s.rough ? 'הערכה' : l]), ...(o ? [['off', officialName]] : [])];
  return (
    <>
      <div className="read">
        <div>
          <p className="who">{detailed ? <>כחצי מהמדווחים מרוויחים בין <span dir="ltr">{money(s.q1)}</span> ל-<span dir="ltr">{money(s.q3)}</span></> : group ? <>החציון של כל התפקיד: <span dir="ltr">{money(base.med)}</span></> : s.rough ? `מתחת ל-${MIN_REPORTS} דיווחים מציגים רק הערכה, כדי שאף אחד לא ייחשף.` : `מתחת ל-${MIN_DETAIL} דיווחים מציגים רק חציון, כדי שאף אחד לא ייחשף.`}</p>
          <p className="note">{note}{!official && ` ${s.n}+ דיווחים${demo ? ' לדוגמה' : ''}, בלי התאמה למשרה חלקית.`}{mine && detailed && <strong> השכר שלך {standing(s.hist, mine.monthly)}.</strong>}</p>
          <div className="stats" role="group" aria-label="מה מציגים">{choices.map(([k, l]) => <button type="button" key={k} aria-pressed={k === (official ? 'off' : key)} onClick={() => setStat(k)}>{l}</button>)}</div>
        </div>
        <div className="figure" dir="ltr"><i>₪</i>{(official ? money(value) : rounded(value)).slice(1)}</div>
      </div>
      {base.hist ? <Chart hist={base.hist} q1={base.q1} q3={base.q3} stat={{ value: target, label: group && !official ? 'החציון שלהם' : name }} you={mine?.monthly} /> : <Heap n={s.n} />}
    </>
  );
}

/** Estimated from the salary ranges: an exact rank would let someone probe other people's figures. */
function standing(hist, monthly) {
  const share = hist.reduce((sum, b, i) => sum + (monthly >= b.to && i < hist.length - 1 ? b.share : monthly >= b.from ? b.share / 2 : 0), 0);
  const pct = Math.round(share / 5) * 5;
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
            <span>{label(dim, b.id)}</span><i /><span className="small muted">{b.n}+ דיווחים</span><b dir="ltr">{money(b.med)}</b>
          </button>
        ))}
      </div>}
      {dim === 'gender' ? <p className="small muted">{gap === 0 ? 'החציונים זהים.' : `החציון של נשים ${gap > 0 ? 'נמוך' : 'גבוה'} ב-${Math.abs(gap)}% מזה של גברים.`} זה פער גולמי: הוא לא מביא בחשבון ותק והיקף משרה. מוצג רק כשיש לפחות {MIN_PER_GENDER} דיווחים מכל צד.</p>
        : <p className="small muted">{label('role', shown.role)}. מוצגות רק קבוצות עם {MIN_REPORTS} דיווחים ומעלה. לחיצה על שורה מסננת לפיה.</p>}
    </section>
  );
}
