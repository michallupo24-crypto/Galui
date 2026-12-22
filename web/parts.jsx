import { useId, useState } from 'react';
import { DIMS, OPTIONS, ROLE_GROUPS } from '../shared/catalog.js';
import { ALL_LABEL, DIM_LABEL, label, shortLabel } from './lib.js';

const FACE_COLORS = [['#EE6136', '#FFD45E'], ['#FFD45E', '#7FDDB4'], ['#7FDDB4', '#8EC5FF'], ['#8EC5FF', '#EE6136']];

/** A face in the logo's speech bubble, coloured by the handle. */
export function Avatar({ handle, size = '', turns = 0 }) {
  let h = 0;
  for (const c of handle.replace(/[.\d]/g, '')) h = (h * 31 + c.charCodeAt(0)) | 0;
  const [a, b] = FACE_COLORS[Math.abs(h) % FACE_COLORS.length];
  const id = useId();
  return (
    <svg className={`avatar ${size}`} viewBox="0 0 72 66" aria-hidden="true" style={{ transform: `rotate(${turns * 360}deg)` }}>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stopColor={a} /><stop offset=".5" stopColor={b} /></linearGradient>
      <path fill={`url(#${id})`} d="M22 0h28a22 22 0 0 1 22 22v9a22 22 0 0 1-22 22v13L36 53H22A22 22 0 0 1 0 31v-9A22 22 0 0 1 22 0Z" />
      <circle cx="26" cy="23" r="4.5" /><circle cx="46" cy="23" r="4.5" /><path d="M26 34h20a10 9 0 0 1-20 0Z" />
    </svg>
  );
}

const EMPTY = { role: 'מה התפקיד?', sen: 'כמה ותק?', edu: 'איזו השכלה?', reg: 'לא חובה' };
const KEYS = ['role', ...DIMS];

/** The four tiles and the tray of options under them; shared by search and reporting. */
export function Tiles({ values, open, setOpen, pick, reporting = false }) {
  const text = (k) => {
    if (values[k] === '-') return 'לא צוין';
    if (values[k]) return shortLabel(k, values[k]);
    return reporting ? EMPTY[k] : ALL_LABEL[k];
  };
  return (
    <>
      <div className="tiles">
        {KEYS.map((k, i) => (
          <div className="tile-cell" key={k}>
            {i > 0 && <span className="plus" aria-hidden="true">+</span>}
            <button type="button" className={`tile c-${k} ${values[k] ? 'set' : ''} ${open === k ? 'open' : ''}`} aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>
              <span className="tile-label"><span>{DIM_LABEL[k]}</span><span className="arrow" aria-hidden="true">▼</span></span>
              <span className="tile-value">{text(k)}</span>
            </button>
          </div>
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
    <section className={`tray t-${dim}`} aria-label={`בוחרים ${DIM_LABEL[dim]}`}>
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
