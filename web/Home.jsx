import { useState } from 'react';
import { label, money, useCountUp } from './lib.js';
import { OFFICIAL, officialScope, officialSource } from './official.js';
import { Face } from './parts.jsx';

const ROUNDS = 5;
const MIN = 5000;
const MAX = 40000;
const START = 15000;
// Familiar jobs, all from one source and year, so the answers can be compared with each other.
const POOL = ['ss', 'lw', 'td', 'cl', 'ac', 'be', 'bd', 'el', 'ck', 'sw', 'se', 'am', 'cs', 'ce', 'hr', 'gp', 'bk', 'in', 'ta', 'fo', 'oc', 'mk', 'py', 'sa', 'fl'];
const SOURCE = OFFICIAL[POOL[0]];

const deal = () => {
  const pool = [...POOL];
  return Array.from({ length: ROUNDS }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
};
const off = ({ guess, real }) => Math.abs(guess - real) / real;
const isExact = (r) => off(r) <= 0.05;
const isClose = (r) => off(r) <= 0.15;
function verdict(r) {
  if (isExact(r)) return 'בול!';
  if (isClose(r)) return 'קרוב מאוד';
  return r.guess < r.real ? 'יותר ממה שחשבת' : 'פחות ממה שחשבת';
}

/** Guess the median salary of five jobs. */
function Game({ say, celebrate }) {
  const [roles, setRoles] = useState(deal);
  const [done, setDone] = useState([]);
  const [guess, setGuess] = useState(START);
  const [shown, setShown] = useState(false);

  const round = shown ? done.length - 1 : done.length;
  const again = () => { setRoles(deal()); setDone([]); setGuess(START); setShown(false); };
  if (round >= ROUNDS) return <Score results={done} again={again} say={say} />;

  const role = roles[round];
  const real = OFFICIAL[role].med;
  const at = (v) => (Math.min(MAX, Math.max(MIN, v)) - MIN) / (MAX - MIN);
  const last = done.at(-1);
  const submit = (e) => {
    e.preventDefault();
    if (shown) { setShown(false); setGuess(START); } else { const r = { role, guess, real }; setDone([...done, r]); setShown(true); if (isExact(r)) celebrate(); }
  };

  return (
    <form className="device game" onSubmit={submit}>
      <div className="rounds">
        <span className="dim">תפקיד {round + 1} מתוך {ROUNDS}</span>
        <div aria-hidden="true">{roles.map((r, i) => <i key={r} className={i <= round ? 'on' : ''} />)}</div>
      </div>
      <div className="question">
        <Face key={`${round}-${shown}`} className={!shown ? '' : isClose(last) ? 'jump' : 'shake'} speaks look={at(guess) * 2 - 1} mood={!shown ? 'think' : isClose(last) ? 'happy' : 'wow'} />
        <div aria-live="polite">
          <span className="note">{shown ? label('role', role) : 'כמה מרוויחים בתפקיד'}</span>
          <h2>{shown ? verdict(last) : label('role', role)}</h2>
        </div>
      </div>
      <div className={`guess ${shown ? 'shown' : ''}`} dir="ltr" style={{ '--p': at(guess), '--r': at(real) }}>
        <input type="range" min={MIN} max={MAX} step="500" value={guess} disabled={shown} aria-label="הניחוש שלי" aria-valuetext={money(guess)} onChange={(e) => setGuess(Number(e.target.value))} />
        <div className="rail" />
        {!shown && <div className="ends" aria-hidden="true"><span>{money(MIN)}</span><span>{money(MAX)}</span></div>}
        {shown && <div className="miss" style={{ '--a': Math.min(at(guess), at(real)), '--b': Math.max(at(guess), at(real)) }} />}
        <i className="knob mine" /><b className="say mine">{money(guess)}</b>
        {shown && <><i className="knob real" /><Answer key={role} value={real} /></>}
      </div>
      <div className="row between">
        <span className="note">{shown ? <>הניחוש היה {off(last) < 0.005 ? 'מדויק' : <>{guess < real ? 'נמוך' : 'גבוה'} ב-<span dir="ltr">{money(Math.abs(guess - real))}</span></>}.</> : 'גוררים את הנקודה הכתומה על הסרגל.'}</span>
        <button type="submit" className="btn accent">{!shown ? 'זה הניחוש שלי' : done.length === ROUNDS ? 'לתוצאה' : 'לתפקיד הבא'}</button>
      </div>
    </form>
  );
}

const Answer = ({ value }) => { const n = useCountUp(value); return <b className="say real" role="status">{money(n)}</b>; };

function Score({ results, again, say }) {
  const close = results.filter(isClose).length;
  const low = results.filter((r) => r.guess < r.real).length;
  const share = async () => {
    const text = `ניחשתי נכון ${close} מתוך ${ROUNDS} משכורות בגלוי. כמה תנחשו אתם?\n${window.location.origin}`;
    try { await navigator.clipboard.writeText(text); say('התוצאה הועתקה.'); } catch { say('לא הצלחנו להעתיק.'); }
  };
  return (
    <section className="device game score" aria-label="התוצאה">
      <div className="question">
        <Face className={close >= 2 ? 'jump' : 'shake'} speaks mood={close >= 2 ? 'happy' : 'wow'} />
        <div role="status"><span className="note">{low >= 4 ? 'רוב הניחושים היו נמוכים מהמציאות' : low <= 1 ? 'רוב הניחושים היו גבוהים מהמציאות' : 'לפעמים גבוה, לפעמים נמוך'}</span><h2>{close} מתוך {ROUNDS} ניחושים קרובים</h2></div>
      </div>
      <ul className="results">
        {results.map((r) => <li key={r.role} className={isClose(r) ? 'hit' : ''}><span>{label('role', r.role)}</span><small>ניחשת <span dir="ltr">{money(r.guess)}</span></small><b dir="ltr">{money(r.real)}</b></li>)}
      </ul>
      <div className="row between">
        <button type="button" className="link" onClick={share}>העתקת התוצאה</button>
        <button type="button" className="btn accent" onClick={again}>עוד סיבוב</button>
      </div>
    </section>
  );
}

export default function Home({ member, onContribute, link, say, celebrate }) {
  return (
    <main className="page home">
      <header className="head"><h1>כמה מרוויחים?</h1><p className="lead">חמישה תפקידים, חמישה ניחושים. נראה כמה קרוב מגיעים.</p></header>
      <div>
        <Game say={say} celebrate={celebrate} />
        <p className="small muted source">חציון ברוטו לחודש, {SOURCE.year}. {officialScope(SOURCE)}. מקור: {officialSource(SOURCE)}.</p>
      </div>
      <section className="join">
        <div>
          <h2>{member ? 'ומה מדווחים בגלוי?' : 'ומה עם השכר שלך?'}</h2>
          <p>{member ? 'החציון, הטווחים וההתפלגות, לפי תפקיד, ותק, השכלה ואזור.' : 'מוסיפים אותו ורואים כמה מרוויחים אנשים עם אותו תפקיד, ותק והשכלה.'}</p>
          {!member && <p className="small muted">בלי שם, מייל או טלפון. <a {...link('/privacy')}>איך נשמרת הפרטיות</a></p>}
        </div>
        {member ? <a className="btn primary" {...link('/search')}>לחיפוש שכר</a> : <button type="button" className="btn primary" onClick={onContribute}>להוסיף את השכר שלי</button>}
      </section>
    </main>
  );
}
