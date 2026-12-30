import { useState } from 'react';
import { DIMS, OPTIONS, ROLE_GROUPS } from '../shared/catalog.js';
import { ALL_LABEL, DIM_LABEL, label, shortLabel } from './lib.js';

// Body and features: only the logo's own colours.
const FACES = [['#EE6136', '#17161B'], ['#17161B', '#EE6136'], ['#F7C3AE', '#17161B'], ['#DDD3C0', '#17161B']];
const BUBBLE = 'M22 0h28a22 22 0 0 1 22 22v9a22 22 0 0 1-22 22v13L36 53H22A22 22 0 0 1 0 31v-9A22 22 0 0 1 22 0Z';
const PLAIN = 'M22 0h28a22 22 0 0 1 22 22v9a22 22 0 0 1-22 22H22A22 22 0 0 1 0 31v-9A22 22 0 0 1 22 0Z';
const MOUTHS = { happy: 'M26 34h20a10 9 0 0 1-20 0Z', think: 'M28 36h16v5H28Z', wow: 'M36 32a5.5 6 0 1 1 0 12 5.5 6 0 0 1 0-12Z' };

/** A face. `look` (-1 to 1) turns the eyes. Only one that speaks gets the logo's speech bubble. */
export function Face({ speaks = false, colors = FACES[0], mood = 'happy', look = 0, className = '', style }) {
  return (
    <svg className={`face ${className}`} viewBox={speaks ? '0 0 72 66' : '0 0 72 53'} aria-hidden="true" style={style}>
      <path fill={colors[0]} d={speaks ? BUBBLE : PLAIN} />
      <g fill={colors[1]}><g className="eyes" style={{ transform: `translateX(${look * 7}px)` }}><circle cx="26" cy="22" r="4.8" /><circle cx="46" cy="22" r="4.8" /></g><path d={MOUTHS[mood]} /></g>
    </svg>
  );
}

/** The face that belongs to a handle. */
export function Avatar({ handle, size = '', turns = 0 }) {
  let h = 0;
  for (const c of handle.replace(/[.\d]/g, '')) h = (h * 31 + c.charCodeAt(0)) | 0;
  return <Face className={`avatar ${size}`} colors={FACES[Math.abs(h) % FACES.length]} style={{ transform: `rotate(${turns * 360}deg)` }} />;
}

const EMPTY = { role: 'איזה תפקיד?', sen: 'כמה ותק?', edu: 'איזו השכלה?', reg: 'איפה? לא חובה' };
// The words before each blank. A region joins its "in": במרכז, בדרום.
const WORDS = {
  search: { role: 'בתפקיד', sen: 'עם', edu: 'ועם', reg: '' },
  report: { role: 'אני עובד/ת בתור', sen: 'עם', edu: 'ועם', reg: '' },
};

/** A sentence with blanks to fill, and the options of the open blank under it. Shared by search and reporting. */
export function Sentence({ values, open, setOpen, pick, reporting = false }) {
  const words = WORDS[reporting ? 'report' : 'search'];
  const text = (k) => {
    if (values[k] === '-') return 'בלי לציין אזור';
    if (values[k]) return k === 'reg' ? `ב${label(k, values[k])}` : k === 'sen' ? `${shortLabel(k, values[k])} ותק` : label(k, values[k]);
    return reporting ? EMPTY[k] : k === 'reg' ? 'בכל הארץ' : ALL_LABEL[k];
  };
  return (
    <>
      <div className="sentence">
        {['role', ...DIMS].map((k) => (
          <span key={k}>{' '}{words[k] && `${words[k]} `}<button type="button" className={`blank ${values[k] ? 'set' : ''}`} aria-expanded={open === k} aria-label={`${DIM_LABEL[k]}: ${text(k)}`} onClick={() => setOpen(open === k ? null : k)}>{text(k)}</button>{' '}</span>
        ))}
      </div>
      {open && <Tray key={open} dim={open} value={values[open]} reporting={reporting} close={() => setOpen(null)} pick={(id) => pick(open, id)} />}
    </>
  );
}

export function Tray({ dim, value, reporting, close, pick, exclude = [] }) {
  const [q, setQ] = useState('');
  const found = (o) => !exclude.includes(o.id) && o.l.toLowerCase().includes(q.trim().toLowerCase());
  const chip = (o) => <button type="button" key={o.id} className="chip" aria-pressed={value === o.id} onClick={() => pick(o.id)}>{o.l}</button>;
  const groups = ROLE_GROUPS.map((x) => ({ ...x, roles: x.roles.filter(found) })).filter((x) => x.roles.length);
  const options = [
    ...(!reporting ? [{ id: '', l: ALL_LABEL[dim] }] : []),
    ...OPTIONS[dim],
    ...(reporting && dim === 'reg' ? [{ id: '-', l: 'לא רוצה לציין' }] : []),
  ];
  return (
    <section className="tray" aria-label={`בוחרים ${DIM_LABEL[dim]}`}>
      <div className="row between"><h2 className="tray-title">בוחרים {DIM_LABEL[dim]}</h2><button type="button" className="round" aria-label="סגירה" onClick={close}>✕</button></div>
      {dim === 'role' && <input className="tray-search" type="search" value={q} onKeyDown={(e) => { if (e.key === 'Enter' && q.trim() && groups.length) { e.preventDefault(); pick(groups[0].roles[0].id); } }} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש תפקיד" aria-label="חיפוש תפקיד" />}
      {dim !== 'role' ? <div className="wrap">{options.map(chip)}</div> : (
        <div className="role-groups">
          {groups.map((x) => <div key={x.g}><h3>{x.g}</h3><div className="wrap">{x.roles.map(chip)}</div></div>)}
          {!groups.length && <span className="muted">לא מצאנו תפקיד כזה. אפשר לנסות מילה אחרת, או לבחור את התפקיד הקרוב ביותר.</span>}
        </div>
      )}
    </section>
  );
}

export function PasswordInput({ id, value, onChange, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="password">
      <input id={id} className="field" dir="ltr" type={show ? 'text' : 'password'} value={value} maxLength={200} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setShow(!show)}>{show ? 'הסתרה' : 'הצגה'}</button>
    </div>
  );
}

export function Codes({ codes, handle }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${handle}\n\n${codes.join('\n')}`); setCopied(true); } catch { setCopied(false); }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([`גלוי · קודי שחזור עבור ${handle}\n\n${codes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'galui-recovery-codes.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div className="codes" dir="ltr">{codes.map((c) => <span key={c}>{c}</span>)}</div>
      <div className="wrap">
        <button type="button" className="btn soft" onClick={copy}>{copied ? 'הועתק ✓' : 'העתקה'}</button>
        <button type="button" className="btn soft" onClick={download}>הורדה כקובץ</button>
      </div>
    </>
  );
}

export const describe = (r) => [label('sen', r.sen), label('edu', r.edu), label('reg', r.reg)].filter(Boolean).join(' · ');
export const Alert = ({ children }) => (children ? <span role="alert" className="alert">{children}</span> : null);
