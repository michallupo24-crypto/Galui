import { useEffect, useMemo, useRef, useState } from 'react';
import Market from './Market.jsx';
import Pile, { JOBS, job } from './Pile.jsx';
import { MoneyInput, money, useCountUp, wageNote } from './lib.js';
import { OFFICIAL, officialScope, officialSource } from './official.js';
import { still } from './swarm.js';

const ROUNDS = 5;
const START = 15000;
const SOURCE = OFFICIAL.lw;
const FAMILIAR = ['ss', 'lw', 'td', 'cl', 'ac', 'be', 'bd', 'el', 'ck', 'sw', 'se', 'am', 'cs', 'ce', 'hr', 'gp', 'bk', 'in', 'ta', 'fo', 'mk', 'py', 'sa', 'fl'];
const shuffled = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const off = (r) => Math.abs(r.guess - r.real) / r.real;
const isExact = (r) => off(r) <= 0.05;
const isHit = (r) => off(r) <= 0.15;
const verdict = (r) => (isExact(r) ? 'בול!' : isHit(r) ? 'פגיעה!' : r.guess < r.real ? 'השכר גבוה יותר' : 'השכר נמוך יותר');

export const MODES = [['see', 'להכיר'], ['guess', 'לנחש'], ['me', 'איפה אני?']];

function Figure({ value, quick }) {
  const n = useCountUp(value);
  return <div className="figure" dir="ltr"><span className="sr">{money(value)}</span><span aria-hidden="true"><i>₪</i>{Math.round(quick ? value : n).toLocaleString('he-IL')}</span></div>;
}

/** One stage and one heap; each mode only changes what is said and what the balls do. */
export default function Home({ mode, setMode, amount, setAmount, member, onContribute, link, say, celebrate }) {
  const modes = { see: useSee({ active: mode === 'see', setMode }), guess: useGuess({ say, celebrate, setMode }), me: useMe({ amount, setAmount, member, onContribute }) };
  const { head, under, status, ...pile } = modes[mode];
  return (
    <main>
      <section className="stage">
        <div className="in">
          <div className="modes" role="group" aria-label="מה עושים">{MODES.map(([k, l]) => <button type="button" key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>
          {head}
          <Pile {...pile} />
          <div className="under">{under}</div>
          <p className="sr" role="status">{status}</p>
          <p className="source">כל כדור הוא מקצוע, והמקום שלו מקורב. חציון ברוטו לחודש, {SOURCE.year}: {officialScope(SOURCE)}. מקור: {officialSource(SOURCE)}.</p>
        </div>
      </section>
      <div className="in below">
        <Market />
        <section className="join">
          <div><h2>{member ? 'ומה מדווחים בגלוי?' : 'הכדור שלך חסר פה'}</h2>
            <p>{member ? 'חציון, טווחים והתפלגות, לפי תפקיד, ותק, השכלה או אזור.' : <>מוסיפים שכר, ורואים מה מדווחים אחרים. בלי שם, מייל או טלפון: בסוף יוצרים חשבון אנונימי עם סיסמה. <a {...link('/privacy')}>איך נשמרת הפרטיות</a></>}</p></div>
          {member ? <a className="btn accent" {...link('/search')}>לחיפוש שכר</a> : <button type="button" className="btn accent" onClick={() => onContribute()}>להוסיף את השכר שלי</button>}
        </section>
      </div>
    </main>
  );
}

const Head = ({ title, who, className = '', children }) => <div className={`read home-read ${className}`}><div><h1 tabIndex={-1}>{title}</h1><p className="who">{who}</p></div>{children}</div>;

function useSee({ active, setMode }) {
  const order = useMemo(() => ['gp', ...shuffled(FAMILIAR.filter((id) => id !== 'gp'))], []);
  const [id, setId] = useState(order[0]);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (touched || !active || still()) return undefined;
    // A short tour, then it rests.
    const tour = [1, 2, 3].map((i) => setTimeout(() => setId(order[i]), i * 1600));
    return () => tour.forEach(clearTimeout);
  }, [touched, active, order]);
  const it = job(id);
  const above = JOBS.filter((j) => j.value > it.value).length;
  return {
    head: <Head title="כמה מרוויחים?" who={it.name}><Figure value={it.value} /></Head>,
    classOf: (j) => (j.id === id ? 'sel' : ''),
    onPick: (x) => { setId(x); setTouched(true); },
    under: <><p>{above === 0 ? `החציון הגבוה ביותר מבין ${JOBS.length} המקצועות כאן.` : above === 1 ? 'רק במקצוע אחד כאן החציון גבוה יותר.' : `ב-${above} מקצועות כאן החציון גבוה יותר.`}</p><button type="button" className="btn accent" onClick={() => setMode('guess')}>בואו ננחש</button></>,
  };
}

function useGuess({ say, celebrate, setMode }) {
  const deal = () => shuffled(FAMILIAR).slice(0, ROUNDS);
  const [ids, setIds] = useState(deal);
  const [done, setDone] = useState([]);
  const [guess, setGuess] = useState(START);
  const [phase, setPhase] = useState('aim'); // aim | fall | shown | end
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const round = phase === 'aim' ? done.length : done.length - 1;
  const it = job(ids[Math.min(round, ROUNDS - 1)]);
  const last = done.at(-1);
  const shown = phase === 'shown';

  const act = () => {
    if (phase === 'fall') return;
    if (shown) { if (done.length === ROUNDS) setPhase('end'); else { setPhase('aim'); setGuess(START); } return; }
    const r = { id: it.id, guess, real: it.value };
    setDone([...done, r]);
    setPhase('fall');
    timer.current = setTimeout(() => { setPhase('shown'); if (isExact(r)) celebrate(); }, still() ? 0 : 860);
  };
  const again = () => { setIds(deal()); setDone([]); setGuess(START); setPhase('aim'); requestAnimationFrame(() => document.querySelector('main h1')?.focus({ preventScroll: true })); };
  const hits = done.filter(isHit).length;
  const share = async () => {
    try { await navigator.clipboard.writeText(`פגעתי ב-${hits} מתוך ${ROUNDS} משכורות בגלוי. כמה תנחשו אתם?\n${window.location.origin}/?m=guess`); say('התוצאה הועתקה.'); } catch { say('לא הצלחנו להעתיק.'); }
  };

  if (phase === 'end') {
    return {
      head: <Head title={`${hits} מתוך ${ROUNDS}`} who={hits >= 4 ? 'פגיעות. יש לך עין לכסף.' : hits >= 2 ? 'פגיעות. לא רע בכלל.' : 'פגיעות. השוק הצליח להפתיע.'} className="ending">
        <ul className="recap">{done.map((r) => <li key={r.id} className={isHit(r) ? 'hit' : ''}><span>{job(r.id).name}</span><b dir="ltr">{money(r.real)}</b><small>ניחשת <span dir="ltr">{money(r.guess)}</span></small></li>)}</ul></Head>,
      jump: true,
      classOf: (j) => (done.some((r) => r.id === j.id) ? 'sel' : ''),
      under: <><div className="row"><button type="button" className="link" onClick={again}>עוד סיבוב</button><button type="button" className="link" onClick={share}>העתקת התוצאה</button></div><button type="button" className="btn accent" onClick={() => setMode('me')}>ואיפה אני?</button></>,
      status: `${hits} פגיעות מתוך ${ROUNDS}.`,
    };
  }
  return {
    head: <Head className="guessing" title={shown ? verdict(last) : it.name} who={shown ? it.name : `מה החציון ב-${SOURCE.year}? ${round + 1} מתוך ${ROUNDS}`}><Figure value={shown ? it.value : guess} quick={!shown} /></Head>,
    classOf: (j) => (done.some((r) => r.id === j.id && (r !== last || shown)) ? '' : 'dim'),
    hero: { value: shown ? it.value : guess, held: phase === 'aim', mood: shown ? (isHit(last) ? 'glad' : 'wow') : '' },
    answer: shown ? it.id : null,
    guess: shown ? last.guess : null,
    slider: phase === 'aim' ? { value: guess, step: 500, label: 'הניחוש שלי', onChange: setGuess } : null,
    under: <><p>{shown ? <>ניחשת <span dir="ltr">{money(last.guess)}</span>, הפרש של <span dir="ltr">{money(Math.abs(last.guess - last.real))}</span>.</> : 'גוררים את הכדור לשכר הנכון. עד 15% הפרש זו פגיעה.'}</p>
      <button type="button" className="btn accent" aria-disabled={phase === 'fall'} onClick={act}>{shown ? (done.length === ROUNDS ? 'לתוצאה' : 'הבא') : 'זה הניחוש שלי'}</button></>,
    status: shown ? `${verdict(last)} ${it.name}: ${money(last.real)}. ניחשת ${money(last.guess)}.` : '',
  };
}

function useMe({ amount, setAmount, member, onContribute }) {
  const n = Number(amount) || 0;
  const value = n || 12000;
  const below = JOBS.filter((j) => j.value < value).length;
  const place = below === 0 ? `נמוך מהחציון של ${SOURCE.year} בכל ${JOBS.length} המקצועות` : below === JOBS.length ? `גבוה מהחציון של ${SOURCE.year} בכל ${JOBS.length} המקצועות` : `גבוה מהחציון של ${SOURCE.year} ב-${below} מתוך ${JOBS.length} מקצועות`;
  return {
    head: <Head title="איפה אני?" who={n ? place : 'מקלידים שכר ברוטו לחודש, או גוררים את הכדור'}>
      <label className={`figure typed ${String(n).length > 5 ? 'long' : ''}`} dir="ltr"><i>₪</i><MoneyInput whole max={6} label="השכר שלי, ברוטו לחודש" value={amount} onChange={setAmount} grow /></label></Head>,
    classOf: (j) => (n && j.value < n ? '' : 'dim'),
    hero: { value, held: !n, mood: 'glad' },
    slider: { value, step: 100, label: 'השכר שלי על הסרגל', onChange: (v) => setAmount(String(v)) },
    under: <><p>{wageNote(n, 'month') || (below > 0 && below < JOBS.length && n ? `הנתונים מ-${SOURCE.year} וכוללים משרות חלקיות, ומאז השכר במשק עלה. ההשוואה מקורבת.` : n ? 'הסכום מחוץ לטווח של המקצועות כאן.' : 'מה שמקלידים כאן לא נשמר ולא נשלח.')}</p>{!member && <button type="button" className="btn accent" onClick={() => onContribute({ salary: n })}>להשוות לאנשים כמוני</button>}</>,
  };
}
