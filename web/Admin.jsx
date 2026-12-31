import { useCallback, useEffect, useState } from 'react';
import { FLAG_KINDS, ROLE_GROUPS } from '../shared/catalog.js';
import { allRoles, api, exact, label, matchesRole, money, monthName } from './lib.js';
import { OFFICIAL } from './official.js';
import { Alert, Page, PasswordInput, describe } from './parts.jsx';

const PERIOD = { month: 'לחודש', year: 'לשנה', hour: 'לשעה' };
const kind = (id) => FLAG_KINDS.find((k) => k.id === id);

/** The owner's desk. Reports are shown without the account they belong to. */
export default function Admin({ say }) {
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | login | open | off
  const [key, setKey] = useState('');
  const [err, setErr] = useState('');
  const load = useCallback(() => api('GET', '/admin/overview').then((d) => { setData(d); setState('open'); }, (e) => { setState(e.status === 401 ? 'login' : 'off'); if (e.status !== 401 && e.status !== 404) setErr(e.message); }), []);
  useEffect(() => { load(); }, [load]);
  const run = async (method, path, body, done) => { setErr(''); try { await api(method, path, body); await load(); if (done) say(done); } catch (e) { setErr(e.message); if (e.status === 401) setState('login'); } };

  if (state === 'loading') return <Page title="ניהול" lead="טוען…" />;
  if (state === 'off') return <Page title="ניהול" lead={err || 'מסך הניהול כבוי. כדי להפעיל אותו מגדירים בשרת מפתח בשם ADMIN_KEY, באורך 24 תווים לפחות.'} />;
  if (state === 'login') return (
    <Page title="ניהול" lead="הכניסה במפתח שהוגדר בשרת, ונסגרת אחרי 12 שעות." narrow below={
      <form className="stack" onSubmit={(e) => { e.preventDefault(); const k = key; setKey(''); run('POST', '/admin/login', { key: k }); }}>
        <section className="card tight"><label className="h3" htmlFor="key">מפתח ניהול</label><PasswordInput id="key" value={key} autoComplete="current-password" onChange={setKey} /></section>
        <Alert>{err}</Alert><button type="submit" className="btn accent start" disabled={!key}>כניסה</button>
      </form>} />
  );
  const waiting = data.roles.filter((r) => r.status === 'pending');
  const open = data.roles.filter((r) => r.status === 'approved');
  const act = (r, action) => run('POST', `/admin/reports/${r.id}`, { action }, { exclude: 'הדיווח לא ייכלל בחישוב.', include: 'הדיווח חוזר לחישוב.', keep: 'סומן כתקין.' }[action]);
  return (
    <Page title="ניהול" lead={`${data.users} חשבונות, ${data.jobs} משרות. ${waiting.length + data.flags.length + data.odd.length || 'אין'} דברים מחכים לך.`} below={
      <div className="desk">
        <Alert>{err}</Alert>
        <section><h2 className="h2">מקצועות שממתינים לאישור ({waiting.length})</h2>
          {waiting.map((r) => <Waiting key={r.id} role={r} run={run} />)}{!waiting.length && <p className="muted">אין.</p>}</section>
        <section><h2 className="h2">דיווחים על טעויות ({data.flags.length})</h2>
          {data.flags.map((f) => <Flag key={f.role + f.kind} flag={f} run={run} act={act} />)}{!data.flags.length && <p className="muted">אין.</p>}</section>
        <section><h2 className="h2">משכורות חריגות ({data.odd.length})</h2>
          <p className="muted">רחוקות פי 3 ומעלה מהנתון הרשמי, או נמוכות משכר המינימום לנוער.</p>
          {data.odd.map((r) => <Report key={r.id} r={r}><button type="button" className="btn white" onClick={() => act(r, 'keep')}>תקין</button><button type="button" className="btn dark" onClick={() => act(r, 'exclude')}>להוציא מהחישוב</button></Report>)}{!data.odd.length && <p className="muted">אין.</p>}</section>
        {data.excluded.length > 0 && <section><h2 className="h2">מחוץ לחישוב ({data.excluded.length})</h2>
          {data.excluded.map((r) => <Report key={r.id} r={r}><button type="button" className="btn white" onClick={() => act(r, 'include')}>להחזיר</button></Report>)}</section>}
        {open.length > 0 && <section><h2 className="h2">מקצועות שנוספו ({open.length})</h2>
          {open.map((r) => <Waiting key={r.id} role={r} run={run} />)}</section>}
        <button type="button" className="link start" onClick={() => run('POST', '/admin/logout')}>יציאה מהניהול</button>
      </div>} />
  );
}

const name = (id, roles) => label('role', id) || roles?.find((r) => r.id === id)?.label || id;

function Report({ r, children }) {
  const o = OFFICIAL[r.role];
  return (
    <div className="desk-row"><div><b dir="ltr">{exact(r.salary)}</b> {PERIOD[r.period]}{r.period !== 'month' && <> (<span dir="ltr">{money(r.monthly)}</span> לחודש)</>}, <strong>{name(r.role)}</strong>
      <p className="small muted">{describe(r)} · {monthName(r.month)}{o && <> · רשמי: <span dir="ltr">{money(o.med ?? o.avg)}</span></>}</p></div><div className="wrap">{children}</div></div>
  );
}

function Flag({ flag, run, act }) {
  const [list, setList] = useState(null);
  const look = async () => setList(list ? null : (await api('GET', `/admin/reports?role=${flag.role}`)).reports);
  return (
    <div className="desk-group">
      <div className="desk-row"><div><strong>{name(flag.role)}</strong><p className="small muted">{kind(flag.kind)?.l} · {flag.n === 1 ? 'פעם אחת' : `${flag.n} פעמים`}</p></div>
        <div className="wrap">{kind(flag.kind)?.about === 'pay' && <button type="button" className="btn white" aria-expanded={!!list} onClick={look}>הגבוהים והנמוכים</button>}
          <button type="button" className="btn dark" onClick={() => run('POST', '/admin/flags/done', { role: flag.role, kind: flag.kind }, 'טופל.')}>טופל</button></div></div>
      {list?.map((r) => <Report key={r.id} r={r}><button type="button" className="btn white" onClick={async () => { await act(r, 'exclude'); setList(list.filter((x) => x.id !== r.id)); }}>להוציא מהחישוב</button></Report>)}
      {list && !list.length && <p className="small muted">אין דיווחים אמיתיים בתפקיד הזה.</p>}
    </div>
  );
}

function Waiting({ role, run }) {
  const [text, setText] = useState(role.label);
  const [group, setGroup] = useState(role.grp);
  const [into, setInto] = useState('');
  const send = (body, done) => run('POST', `/admin/roles/${role.id}`, body, done);
  // Likely the same thing: roles sharing a word with this name.
  const near = allRoles().filter((r) => r.id !== role.id && role.label.split(/[\s/]+/).some((w) => w.length > 2 && matchesRole(r, w)));
  const rest = allRoles().filter((r) => r.id !== role.id && !near.includes(r));
  return (
    <div className="desk-group">
      <div className="desk-row"><div><strong>{role.label}</strong><p className="small muted">{role.jobs === 1 ? 'דיווח אחד' : `${role.jobs} דיווחים`}</p></div></div>
      <div className="desk-form">
        <input className="field" value={text} maxLength={40} aria-label={`שם המקצוע, ${role.label}`} onChange={(e) => setText(e.target.value)} />
        <select className="field" value={group} aria-label={`תחום, ${role.label}`} onChange={(e) => setGroup(e.target.value)}><option value="">תחום…</option>{ROLE_GROUPS.map((g) => <option key={g.g}>{g.g}</option>)}</select>
        <button type="button" className="btn accent" disabled={!group} onClick={() => send({ action: 'approve', label: text, group }, 'המקצוע מאושר ומופיע לכולם.')}>{role.status === 'approved' ? 'שמירה' : 'אישור'}</button>
      </div>
      <div className="desk-form">
        <select className="field" value={into} aria-label={`מיזוג, ${role.label}`} onChange={(e) => setInto(e.target.value)}><option value="">זה אותו דבר כמו…</option>{near.length > 0 && <optgroup label="דומים">{near.map((r) => <option key={r.id} value={r.id}>{r.l}</option>)}</optgroup>}<optgroup label="כל השאר">{rest.map((r) => <option key={r.id} value={r.id}>{r.l}</option>)}</optgroup></select>
        <button type="button" className="btn dark" disabled={!into} onClick={() => send({ action: 'merge', into }, 'הדיווחים עברו למקצוע הקיים.')}>מיזוג</button>
        <button type="button" className="btn white" onClick={() => send({ action: 'reject' }, 'המקצוע לא אושר.')}>לא לאשר</button>
      </div>
    </div>
  );
}
