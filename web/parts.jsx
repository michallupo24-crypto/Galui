import { useEffect, useRef, useState } from 'react';
import { DIMS, OPTIONS, cleanLabel } from '../shared/catalog.js';
import { DIM_LABEL, allRoles, label, matchesRole, roleGroups, shortLabel } from './lib.js';

const COLORS = [['#ee6136', '#17161b'], ['#fffefb', '#17161b'], ['#f7c3ae', '#17161b'], ['#8f8579', '#17161b']];
/** The ball that belongs to a handle. */
export function Avatar({ handle, size = '', turns = 0 }) {
  let h = 0;
  for (const c of handle.replace(/[.\d]/g, '')) h = (h * 31 + c.charCodeAt(0)) | 0;
  const [body, eyes] = COLORS[Math.abs(h) % COLORS.length];
  return (
    <svg className={`avatar ${size}`} viewBox="0 0 60 60" aria-hidden="true" style={{ transform: `rotate(${turns * 360}deg)` }}>
      <circle cx="30" cy="30" r="30" fill={body} /><g fill={eyes}><circle cx="20.5" cy="28" r="5.6" /><circle cx="39.5" cy="28" r="5.6" /></g>
    </svg>
  );
}

/** Every page: a black stage with its title and, below, paper. */
export const Page = ({ title, lead, children, below, narrow }) => (
  <main>
    <section className="stage"><div className="in">{title && <h1 tabIndex={-1}>{title}</h1>}{lead && <p className="who lead">{lead}</p>}{children}</div>{below && <span className="sitter ball" aria-hidden="true" />}</section>
    {below && <div className={`in below ${narrow ? 'narrow' : ''}`}>{below}</div>}
  </main>
);

const EMPTY = { role: 'איזה תפקיד?', sen: 'כמה ותק?', edu: 'איזו השכלה?', reg: 'איפה? לא חובה' };
const REPORT_WORDS = { role: 'אני עובד/ת בתור', sen: 'עם', edu: 'ועם', reg: '' };
const inRegion = (id) => `ב${label('reg', id)}`;
const phrase = { sen: (id) => `עם ${shortLabel('sen', id)} ותק`, edu: (id) => `עם ${label('edu', id)}`, reg: inRegion };

/** Keyboard focus follows the trays: into the one that opens, back to its blank when it closes. Escape closes. */
function useTray(open, setOpen) {
  const ref = useRef(null);
  const was = useRef(open);
  useEffect(() => {
    if (open === was.current) return;
    const closed = was.current;
    was.current = open;
    const tray = ref.current?.querySelector('.tray');
    if (open && tray) {
      if (!tray.contains(document.activeElement)) tray.focus({ preventScroll: true });
      tray.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else if (closed) ref.current?.querySelector(`[data-blank="${closed}"]`)?.focus({ preventScroll: true });
  }, [open]);
  return { ref, onKeyDown: (e) => { if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(null); } } };
}

const Blank = ({ id, name, text, set, open, onClick }) => <button type="button" data-blank={id} className={`blank ${set ? 'set' : ''}`} aria-expanded={open} aria-label={`${name}: ${text}`} onClick={onClick}>{text}</button>;

/** "כמה מרוויחים בתפקיד X, עם Y": a role and at most one way to narrow it down. */
export function SearchSentence({ filters, open, setOpen, pick }) {
  const dim = DIMS.find((d) => filters[d]);
  const toggle = (k) => () => setOpen(open === k ? null : k);
  const tray = useTray(open, setOpen);
  return (
    <div {...tray}>
      <div className="sentence">בתפקיד <Blank id="role" name="תפקיד" text={label('role', filters.role)} set open={open === 'role'} onClick={toggle('role')} /> <Blank id="who" name="סינון" text={dim ? phrase[dim](filters[dim]) : 'בכל ותק ואזור'} set={!!dim} open={open === 'who'} onClick={toggle('who')} /></div>
      {open === 'role' && <RoleTray value={filters.role} close={() => setOpen(null)} pick={(id) => pick('role', id)} />}
      {open === 'who' && (
        <section className="tray" tabIndex={-1} aria-label="סינון">
          <div className="row between"><Chip on={!dim} onClick={() => pick(null)}>בלי סינון</Chip><Close onClick={() => setOpen(null)} /></div>
          <div className="role-groups">{DIMS.map((d) => <div key={d}><h3>{DIM_LABEL[d]}</h3><div className="wrap">{OPTIONS[d].map((o) => <Chip key={o.id} on={filters[d] === o.id} onClick={() => pick(d, o.id)}>{o.l}</Chip>)}</div></div>)}</div>
        </section>
      )}
    </div>
  );
}

/** The same sentence in the first person, with everything a report needs. */
export function ReportSentence({ values, open, setOpen, pick }) {
  const text = (k) => {
    if (values[k] === '-') return 'בלי לציין אזור';
    if (!values[k]) return EMPTY[k];
    if (k === 'role' && values.role === 'new') return values.newRole;
    return k === 'reg' ? inRegion(values[k]) : k === 'sen' ? `${shortLabel(k, values[k])} ותק` : label(k, values[k]);
  };
  const tray = useTray(open, setOpen);
  return (
    <div {...tray}>
      <div className="sentence">
        {['role', ...DIMS].map((k) => <span key={k}>{REPORT_WORDS[k]} <Blank id={k} name={DIM_LABEL[k]} text={text(k)} set={!!values[k]} open={open === k} onClick={() => setOpen(open === k ? null : k)} /> </span>)}
      </div>
      {open === 'role' && <RoleTray value={values.role} close={() => setOpen(null)} pick={(id) => pick('role', id)} add={(name) => pick('role', 'new', name)} />}
      {open && open !== 'role' && (
        <section className="tray" tabIndex={-1} key={open} aria-label={DIM_LABEL[open]}>
          <div className="row between"><h2 className="tray-title">{DIM_LABEL[open]}</h2><Close onClick={() => setOpen(null)} /></div>
          <div className="wrap">{OPTIONS[open].map((o) => <Chip key={o.id} on={values[open] === o.id} onClick={() => pick(open, o.id)}>{o.l}</Chip>)}{open === 'reg' && <Chip on={values.reg === '-'} onClick={() => pick('reg', '-')}>לא רוצה לציין</Chip>}</div>
        </section>
      )}
    </div>
  );
}

const Chip = ({ on, onClick, children }) => <button type="button" className="chip" aria-pressed={on} onClick={onClick}>{children}</button>;
const Close = ({ onClick }) => <button type="button" className="round" aria-label="סגירה" onClick={onClick}>✕</button>;

const COMMON = ['be', 'ns', 'tc', 'ss', 'oc', 'el', 'td', 'ac', 'mk', 'cl'];
/** add: given where a missing role may be added by name. */
export function RoleTray({ value, close, pick, add, exclude = [] }) {
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const words = q.trim();
  const allowed = (o) => !exclude.includes(o.id);
  const groups = roleGroups().map((x) => ({ ...x, roles: x.roles.filter((o) => allowed(o) && matchesRole(o, words)) })).filter((x) => x.roles.length);
  const fresh = add && !groups.some((x) => x.roles.some((o) => o.l.replace('\u200f', '') === words)) && cleanLabel(words);
  const chip = (o) => <Chip key={o.id} on={value === o.id} onClick={() => pick(o.id)}>{o.l}</Chip>;
  return (
    <section className="tray" tabIndex={-1} aria-label="תפקיד">
      <div className="row nowrap">
        <input className="tray-search" type="search" value={q} autoFocus={window.matchMedia('(pointer: fine)').matches} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש תפקיד" aria-label="חיפוש תפקיד"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (words && groups.length) pick(groups[0].roles[0].id); else if (fresh) add(fresh); } }} />
        <Close onClick={close} />
      </div>
      {!words && !all ? (
        <div className="wrap">{COMMON.map((id) => OPTIONS.role.find((o) => o.id === id)).filter(allowed).map(chip)}<button type="button" className="chip more" onClick={() => setAll(true)}>כל {allRoles().length} התפקידים</button></div>
      ) : (
        <div className="role-groups">
          {groups.map((x) => <div key={x.g}><h3>{x.g}</h3><div className="wrap">{x.roles.map(chip)}</div></div>)}
          {!groups.length && <span className="muted">{!add ? 'אין תפקיד כזה ברשימה. אפשר לנסות מילה אחרת.' : fresh ? 'אין תפקיד כזה ברשימה, אבל אפשר להוסיף אותו.' : 'כותבים רק שם של מקצוע, עד 40 תווים, בלי מספרים ארוכים או קישורים.'}</span>}
        </div>
      )}
      {fresh ? <div className="wrap"><button type="button" className="btn accent" onClick={() => add(fresh)}>להוסיף “{fresh}” כמקצוע חדש</button></div> : add && !words && <p className="small muted">המקצוע שלך לא כאן? מקלידים אותו בחיפוש ומוסיפים.</p>}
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

export function CopyHandle({ handle, look = 'soft' }) {
  const [copied, setCopied] = useState('');
  const copy = async () => { try { await navigator.clipboard.writeText(handle); setCopied(handle); } catch { setCopied('failed'); } };
  return <button type="button" className={`btn ${look} copy`} onClick={copy}>{copied === handle ? 'הועתק ✓' : copied === 'failed' ? 'לא הועתק' : 'העתקת השם'}</button>;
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
