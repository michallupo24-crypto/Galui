import { useEffect, useMemo, useRef, useState } from 'react';
import Market from './Market.jsx';
import { label, money, useCountUp, useWidth } from './lib.js';
import { OFFICIAL, officialScope, officialSource } from './official.js';
import { pile, still, useBalls } from './swarm.js';

const MIN = 5000;
const MAX = 36000;
const ROUNDS = 5;
// One ball for each occupation in one source and year, so they may stand side by side.
const JOBS = Object.keys(OFFICIAL).filter((id) => OFFICIAL[id].src === 'cbs' && id !== 'fe')
  .map((id) => ({ id, name: id === 'be' ? 'מתכנת/ת' : label('role', id), value: OFFICIAL[id].med }))
  .sort((a, b) => a.value - b.value);
const SOURCE = OFFICIAL.lw;
const FAMILIAR = ['ss', 'lw', 'td', 'cl', 'ac', 'be', 'bd', 'el', 'ck', 'sw', 'se', 'am', 'cs', 'ce', 'hr', 'gp', 'bk', 'in', 'ta', 'fo', 'mk', 'py', 'sa', 'fl'];
const job = (id) => JOBS.find((j) => j.id === id);
const shuffled = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const clamp = (v) => Math.max(MIN, Math.min(MAX, v));
const off = (r) => Math.abs(r.guess - r.real) / r.real;
const isExact = (r) => off(r) <= 0.05;
const isClose = (r) => off(r) <= 0.15;
const verdict = (r) => (isExact(r) ? 'בול!' : isClose(r) ? 'קרוב מאוד!' : r.guess < r.real ? 'גבוה יותר!' : 'נמוך יותר!');

const MODES = [['see', 'להכיר'], ['guess', 'לנחש'], ['me', 'איפה אני?']];

/** The pile of balls on its salary axis. `hero` is the one extra ball the visitor holds. */
function Pile({ classOf, onPick, hero, slider, jump }) {
  const [ref, width] = useWidth();
  const tall = width < 640 ? 250 : 270;
  const r = Math.max(9.5, Math.min(17, width / 58));
  const pad = r + 6;
  const at = (v) => pad + ((clamp(v) - MIN) / (MAX - MIN)) * (width - pad * 2);
  const homes = useMemo(() => {
    const xs = JOBS.map((j) => at(j.value));
    const hs = pile(xs, r);
    return xs.map((x, i) => ({ x, y: tall - hs[i] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);
  const hop = useBalls(ref, homes);
  const hopRef = useRef(hop);
  hopRef.current = hop;
  useEffect(() => { if (jump) hopRef.current(); }, [jump]);

  const R = r * 1.45;
  const top = (v) => Math.min(tall, ...homes.filter((h) => Math.abs(h.x - at(v)) < R + r - 2).map((h) => h.y - r));
  return (
    <div className="pile-wrap" dir="ltr">
      <div className={`pile ${hero?.held ? 'holding' : ''}`} ref={ref} style={{ height: tall, '--r': `${r}px` }}>
        {JOBS.map((j, i) => (
          <button type="button" key={j.id} className={`ball ${classOf(j)}`} tabIndex={onPick ? 0 : -1} aria-hidden={!onPick || undefined} disabled={!onPick}
            aria-label={onPick ? `${j.name}, ${money(j.value)}` : undefined} onClick={onPick && (() => onPick(j.id))} onPointerEnter={onPick && ((e) => { if (e.pointerType === 'mouse') onPick(j.id); })}
            style={{ '--blink': `${(i * 1.7) % 6}s` }} />
        ))}
        {hero && width > 0 && <span className={`hero ${hero.held ? 'held' : 'down'} ${hero.mood ?? ''}`} style={{ left: at(hero.value), top: hero.held ? R + 4 : top(hero.value) - R + 1, '--r': `${R}px` }}>{hero.tag && <em dir="rtl">{hero.tag}</em>}</span>}
        {slider && <input type="range" min={MIN} max={MAX} step={slider.step} value={clamp(slider.value)} aria-label={slider.label} aria-valuetext={money(slider.value)} onChange={(e) => slider.onChange(Number(e.target.value))} style={{ left: pad - 22, width: width - pad * 2 + 44 }} />}
      </div>
      <div className="floor" aria-hidden="true">{[5, 10, 15, 20, 25, 30, 35].map((k) => <span key={k} style={{ left: at(k * 1000) }}>₪{k}K</span>)}</div>
    </div>
  );
}

const Figure = ({ value, quick }) => { const n = useCountUp(value); return <div className="figure" dir="ltr"><span>₪</span>{Math.round(quick ? value : n).toLocaleString('he-IL')}</div>; };

export default function Home({ member, onContribute, link, say, celebrate }) {
  const [mode, setMode] = useState('see');
  return (
    <main>
      <section className="stage">
        <div className="in">
          <div className="modes" role="group" aria-label="מה עושים">{MODES.map(([k, l]) => <button type="button" key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{l}</button>)}</div>
          {mode === 'see' && <See toGuess={() => setMode('guess')} />}
          {mode === 'guess' && <Guess say={say} celebrate={celebrate} toMe={() => setMode('me')} />}
          {mode === 'me' && <Me member={member} onContribute={onContribute} />}
          <p className="source">כל כדור הוא מקצוע. חציון ברוטו לחודש, {SOURCE.year}: {officialScope(SOURCE)}. מקור: {officialSource(SOURCE)}.</p>
        </div>
      </section>
      <div className="in below">
        <Market />
        <section className="join">
          <div><h2>{member ? 'ומה מדווחים בגלוי?' : 'הכדור שלך חסר פה'}</h2>
            <p>{member ? 'חציון, טווחים והתפלגות, לפי תפקיד, ותק, השכלה ואזור.' : <>מוסיפים שכר בלי שם, מייל או טלפון, ורואים מה מרוויחים אנשים כמוך. <a {...link('/privacy')}>איך נשמרת הפרטיות</a></>}</p></div>
          {member ? <a className="btn primary" {...link('/search')}>לחיפוש שכר</a> : <button type="button" className="btn primary" onClick={() => onContribute()}>להוסיף את השכר שלי</button>}
        </section>
      </div>
    </main>
  );
}

function See({ toGuess }) {
  const order = useMemo(() => ['gp', ...shuffled(FAMILIAR.filter((id) => id !== 'gp'))], []);
  const [id, setId] = useState(order[0]);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (touched || still()) return undefined;
    const t = setInterval(() => setId((now) => order[(order.indexOf(now) + 1) % order.length]), 2600);
    return () => clearInterval(t);
  }, [touched, order]);
  const it = job(id);
  const above = JOBS.filter((j) => j.value > it.value).length;
  return (
    <>
      <div className="read">
        <div><h1>כמה מרוויחים?</h1><p className="who">{it.name}</p></div>
        <Figure value={it.value} />
      </div>
      <Pile classOf={(j) => (j.id === id ? 'sel' : '')} onPick={(x) => { setId(x); setTouched(true); }} />
      <div className="under"><p>{above === 0 ? 'השכר הגבוה מכולם כאן.' : `${above} מקצועות מרוויחים יותר.`}</p><button type="button" className="btn accent" onClick={toGuess}>בואו ננחש</button></div>
    </>
  );
}

function Guess({ say, celebrate, toMe }) {
  const deal = () => shuffled(FAMILIAR).slice(0, ROUNDS);
  const [ids, setIds] = useState(deal);
  const [done, setDone] = useState([]);
  const [guess, setGuess] = useState(15000);
  const [phase, setPhase] = useState('aim'); // aim | fall | shown | end
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const round = phase === 'aim' ? done.length : done.length - 1;
  const it = job(ids[Math.min(round, ROUNDS - 1)]);
  const last = done.at(-1);

  const drop = () => {
    const r = { id: it.id, guess, real: it.value };
    setDone([...done, r]);
    setPhase('fall');
    timer.current = setTimeout(() => { setPhase('shown'); if (isExact(r)) celebrate(); }, still() ? 0 : 620);
  };
  const next = () => { if (done.length === ROUNDS) setPhase('end'); else { setPhase('aim'); setGuess(15000); } };
  const again = () => { setIds(deal()); setDone([]); setGuess(15000); setPhase('aim'); };
  const share = async () => {
    try { await navigator.clipboard.writeText(`ניחשתי נכון ${done.filter(isClose).length} מתוך ${ROUNDS} משכורות בגלוי. כמה תנחשו אתם?\n${window.location.origin}`); say('התוצאה הועתקה.'); } catch { say('לא הצלחנו להעתיק.'); }
  };

  if (phase === 'end') {
    const close = done.filter(isClose).length;
    return (
      <>
        <div className="read"><div><h1>{close} מתוך {ROUNDS}</h1><p className="who">{close >= 4 ? 'יש לך עין לכסף' : close >= 2 ? 'לא רע בכלל' : 'השוק הפתיע אותך'}</p></div>
          <ul className="recap">{done.map((r) => <li key={r.id} className={isClose(r) ? 'hit' : ''}><span>{job(r.id).name}</span><b dir="ltr">{money(r.real)}</b><small>ניחשת <span dir="ltr">{money(r.guess)}</span></small></li>)}</ul></div>
        <Pile jump classOf={(j) => (done.some((r) => r.id === j.id) ? 'sel' : '')} />
        <div className="under"><div className="row"><button type="button" className="link" onClick={again}>עוד סיבוב</button><button type="button" className="link" onClick={share}>העתקת התוצאה</button></div><button type="button" className="btn accent" onClick={toMe}>ואיפה אני?</button></div>
      </>
    );
  }
  const shown = phase === 'shown';
  return (
    <>
      <div className="read guessing" aria-live="polite">
        <div><h1>{shown ? verdict(last) : it.name}</h1><p className="who">{shown ? it.name : `כמה מרוויחים? תפקיד ${round + 1} מתוך ${ROUNDS}`}</p></div>
        <Figure value={shown ? it.value : guess} quick={!shown} />
      </div>
      <Pile classOf={(j) => (done.some((r) => r.id === j.id && (r !== last || shown)) ? '' : 'dim')}
        hero={{ value: shown ? it.value : guess, held: phase === 'aim', mood: shown ? (isClose(last) ? 'glad' : 'wow') : '' }}
        slider={phase === 'aim' && { value: guess, step: 500, label: 'הניחוש שלי', onChange: setGuess }} />
      <div className="under"><p>{shown ? <>ניחשת <span dir="ltr">{money(last.guess)}</span>.</> : 'גוררים את הכדור לאן שהוא שייך.'}</p>
        <button type="button" className="btn accent" disabled={phase === 'fall'} onClick={shown ? next : drop}>{!shown ? 'לשחרר' : done.length === ROUNDS ? 'לתוצאה' : 'הבא'}</button></div>
    </>
  );
}

function Me({ member, onContribute }) {
  const [text, setText] = useState('');
  const amount = Number(text) || 0;
  const value = amount || 12000;
  const below = JOBS.filter((j) => j.value < value).length;
  return (
    <>
      <div className="read">
        <div><h1>איפה אני?</h1><p className="who">{amount ? `מעל החציון של ${below} מתוך ${JOBS.length} מקצועות` : 'מקלידים שכר ברוטו לחודש, או גוררים'}</p></div>
        <label className="figure typed" dir="ltr"><span>₪</span><input inputMode="numeric" autoComplete="off" placeholder="0" aria-label="השכר שלי, ברוטו לחודש" value={amount ? amount.toLocaleString('he-IL') : ''} onChange={(e) => setText(e.target.value.replace(/\D/g, '').slice(0, 6))} style={{ width: `${Math.max(1, (amount ? amount.toLocaleString('he-IL') : '0').length) * 0.6 + 0.15}em` }} /></label>
      </div>
      <Pile classOf={(j) => (amount && j.value < amount ? '' : 'dim')} hero={{ value, held: !amount, mood: 'glad', tag: 'אני' }} slider={{ value, step: 100, label: 'השכר שלי על הסרגל', onChange: (v) => setText(String(v)) }} />
      <div className="under"><p>שום דבר לא נשמר ולא נשלח.</p>{!member && <button type="button" className="btn accent" onClick={() => onContribute(amount)}>להשוות לאנשים כמוני</button>}</div>
    </>
  );
}
