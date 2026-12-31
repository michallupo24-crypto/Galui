import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { generateCodes, passwordScore, randomHandle } from '../shared/catalog.js';
import { api, hebrewWord, label, money, monthName, roleStatus } from './lib.js';
import { Alert, Avatar, Codes, CopyHandle, Page, PasswordInput, describe } from './parts.jsx';

const SCORE = ['לפחות 8 תווים, כולל מספר או סימן.', 'חלשה', 'סבירה', 'טובה', 'חזקה'];

function Strength({ password }) {
  const score = passwordScore(password);
  return (
    <>
      <div className="strength" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={i < score ? `s${score}` : ''} />)}</div>
      <span className="small muted" aria-live="polite">{SCORE[score]}</span>
    </>
  );
}

export function CreateAccount({ account, setAccount, onCreate, onBack }) {
  // Kept by the app, so that going back and forth does not replace names and codes already written down.
  const { handle, codes } = account;
  const setHandle = (h) => setAccount((a) => ({ ...a, handle: h }));
  const [turns, setTurns] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [password, setPassword] = useState('');
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearInterval(timer.current), []);

  const roll = () => {
    if (rolling) return;
    setRolling(true); setTurns(turns + 1); setSaved(false);
    let n = 0;
    timer.current = setInterval(() => {
      setHandle(randomHandle());
      n += 1;
      if (n >= 12) { clearInterval(timer.current); setRolling(false); }
    }, 70);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (rolling) return;
    if (passwordScore(password) < 2) { document.getElementById('pass').focus(); setErr({ at: 'pass', text: 'הסיסמה חלשה מדי. לפחות 8 תווים, עם מספר או סימן.' }); return; }
    if (!saved) { setErr({ at: 'saved', text: 'צריך לאשר ששמרת את שם המשתמש ואת קודי השחזור.' }); return; }
    setBusy(true); setErr(null);
    try { await onCreate({ handle, password, codes }); } catch (x) {
      if (x.code === 'handle_taken') { setHandle(randomHandle()); setSaved(false); }
      setErr({ at: 'end', text: x.message }); setBusy(false);
    }
  };
  const parts = handle.split('.');
  return (
    <Page title="כמעט סיימנו" lead="יוצרים חשבון אנונימי, כדי שאפשר יהיה לחזור ולעדכן. השם נוצר אקראית ואין מאחוריו שום פרט עליך." narrow below={
      <form className="stack" onSubmit={submit}>
        <section className="card handle-card">
          <Avatar handle={handle} size="large" turns={turns} />
          <div className="handle" dir="ltr">{parts.map((p, i) => (
            <div key={i}>{i > 0 && <b>.</b>}<span><strong className={`h${i}`}>{p}</strong><small dir="rtl">{i < 2 ? hebrewWord(p) : 'מספר'}</small></span></div>
          ))}</div>
          <button type="button" className="btn dark" onClick={roll}><span aria-hidden="true">↻</span> הגרלה</button>
          <CopyHandle handle={handle} />
        </section>
        <section className="card tight">
          <input type="text" name="username" autoComplete="username" value={handle} readOnly hidden />
          <label className="h3" htmlFor="pass">סיסמה</label>
          <PasswordInput id="pass" value={password} autoComplete="new-password" onChange={(v) => { setPassword(v); setErr(null); }} />
          <Strength password={password} />
          <Alert>{err?.at === 'pass' && err.text}</Alert>
        </section>
        <section className="card">
          <div className="row between"><h2 className="h3">קודי שחזור</h2><span className="small muted">אין שחזור דרך מייל. כל קוד עובד פעם אחת.</span></div>
          <Codes codes={codes} handle={handle} />
          <label className="check"><input type="checkbox" checked={saved} onChange={(e) => { setSaved(e.target.checked); setErr(null); }} /><span>שמרתי את שם המשתמש ואת הקודים במקום בטוח</span></label>
          <Alert>{err?.at === 'saved' && err.text}</Alert>
        </section>
        <Alert>{err?.at === 'end' && err.text}</Alert>
        <div className="row between"><button type="button" className="link" onClick={onBack}>חזרה</button><button type="submit" className="btn accent" disabled={busy}>{busy ? 'רגע…' : 'לראות כמה מרוויחים'}</button></div>
      </form>} />
  );
}

export function Login({ onDone, onContribute }) {
  const [recover, setRecover] = useState(false);
  const [f, setF] = useState({ handle: '', password: '', code: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => { setF({ ...f, [k]: v }); setErr(''); };
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { onDone(await api('POST', recover ? '/recover' : '/login', f)); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <Page title={recover ? 'שחזור עם קוד' : 'כניסה'} lead={recover ? 'הקוד יימחק אחרי השימוש, והחשבון יתנתק מכל המכשירים האחרים.' : 'שם המשתמש הוא שתי מילים ומספר, למשל sulam.tapuz.421'} narrow below={
      <form className="stack" onSubmit={submit}>
        <section className="card tight">
          <label className="h3" htmlFor="handle">שם משתמש</label>
          <input id="handle" className="field" dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck="false" required value={f.handle} onChange={(e) => set('handle')(e.target.value)} />
          {recover && <><label className="h3" htmlFor="code">קוד שחזור</label><input id="code" className="field" dir="ltr" autoComplete="off" placeholder="XXXX-XXXX" required value={f.code} onChange={(e) => set('code')(e.target.value)} /></>}
          <label className="h3" htmlFor="pass">{recover ? 'סיסמה חדשה' : 'סיסמה'}</label>
          <PasswordInput id="pass" value={f.password} autoComplete={recover ? 'new-password' : 'current-password'} onChange={set('password')} />
          {recover && <Strength password={f.password} />}
        </section>
        <Alert>{err}</Alert>
        <div className="row between">
          <button type="button" className="link" onClick={() => { setRecover(!recover); setErr(''); }}>{recover ? 'חזרה לכניסה' : 'שכחתי את הסיסמה'}</button>
          <button type="submit" className="btn accent" disabled={busy}>{recover ? 'החלפת סיסמה' : 'כניסה'}</button>
        </div>
        <p className="small muted">אין לך חשבון? <button type="button" className="link" onClick={() => onContribute()}>מתחילים בהוספת שכר</button></p>
      </form>} />
  );
}

function ChangePassword({ handle, onDone }) {
  const [f, setF] = useState({ current: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { await api('POST', '/password', f); onDone(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  return (
    <form className="card tight" onSubmit={submit}>
      <input type="text" name="username" autoComplete="username" value={handle} readOnly hidden />
      <label className="h3" htmlFor="current">סיסמה נוכחית</label>
      <PasswordInput id="current" value={f.current} autoComplete="current-password" onChange={(v) => setF({ ...f, current: v })} />
      <label className="h3" htmlFor="next">סיסמה חדשה</label>
      <PasswordInput id="next" value={f.password} autoComplete="new-password" onChange={(v) => setF({ ...f, password: v })} />
      <Strength password={f.password} />
      <Alert>{err}</Alert>
      <button type="submit" className="btn dark start" disabled={busy}>החלפת סיסמה</button>
    </form>
  );
}

/** Earlier salaries of the same job, newest first, and the change since the first one. */
function History({ job }) {
  if (!job.history.length) return null;
  const first = job.history.at(-1);
  const change = Math.round((job.monthly / first.monthly - 1) * 100);
  return (
    <div className="history">
      {change !== 0 && job.role === first.role && <strong className="small">{change > 0 ? `עלייה של ${change}%` : `ירידה של ${-change}%`} מאז {monthName(first.month)}</strong>}
      {job.history.map((h, i) => <div key={i} className="small muted"><span>{monthName(h.month)}</span><i /><span dir="ltr">{money(h.monthly)}</span></div>)}
    </div>
  );
}

export function Drawer({ me, maxJobs, onClose, onUpdate, onAdd, onLogout, onLogoutAll, onDeleted, toast }) {
  const ref = useRef(null);
  const [codes, setCodes] = useState(null);
  const [changing, setChanging] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  useLayoutEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []); // closing returns focus to the button
  const attempt = async (fn) => { setErr(''); try { await fn(); } catch (x) { setErr(x.message); } };
  const newCodes = () => attempt(async () => {
    const next = generateCodes();
    await api('POST', '/codes', { codes: next });
    setCodes(next); toast('נוצרו 8 קודים חדשים. הקודמים בוטלו.');
  });
  return (
    <dialog className="drawer" ref={ref} aria-label="החשבון שלי" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="drawer-body">
        <div className="row between"><h2 className="h2">החשבון שלי</h2><button type="button" className="round" aria-label="סגירה" onClick={onClose}>✕</button></div>
        <div className="row"><Avatar handle={me.user.handle} size="medium" /><div><strong className="h3" dir="ltr">{me.user.handle}</strong><div className="small muted">הצטרפות: {monthName(me.user.since)}</div></div><CopyHandle handle={me.user.handle} look="white" /></div>
        {me.jobs.map((j) => (
          <section className="card job" key={j.id}>
            <div className="row between"><h3 className="h3">{label('role', j.role)}</h3><span className="tag" dir="ltr">{money(j.monthly)}</span></div>
            <span className="small muted">{describe(j)}</span>
            <strong className="small">{j.excluded ? 'לא נכלל בחישוב, כי הסכום נראה שגוי. אפשר לעדכן אותו.' : roleStatus(j.role) === 'rejected' ? 'המקצוע לא אושר. אפשר לעדכן ולבחור מקצוע אחר.' : roleStatus(j.role) === 'pending' ? 'ממתין לאישור המקצוע' : j.pending ? 'ממתין. ייכלל בחישוב יחד עם עוד דיווחים' : `פורסם · ${monthName(j.month)}`}</strong>
            <History job={j} />
            <button type="button" className="btn soft start" onClick={() => onUpdate(j)}>עדכון שכר</button>
          </section>
        ))}
        {me.jobs.length < maxJobs && <button type="button" className="btn white" onClick={onAdd}>+ משרה נוספת</button>}
        {codes && <section className="card"><h3 className="h3">קודי שחזור חדשים</h3><p className="small muted">הם מוצגים רק עכשיו. צריך לשמור אותם.</p><Codes codes={codes} handle={me.user.handle} /></section>}
        <Alert>{err}</Alert>
        <div className="drawer-links">
          <button type="button" className="link" onClick={newCodes}>יצירת קודי שחזור חדשים</button>
          <button type="button" className="link" aria-expanded={changing} onClick={() => setChanging(!changing)}>החלפת סיסמה</button>
          {changing && <ChangePassword handle={me.user.handle} onDone={() => { setChanging(false); toast('הסיסמה הוחלפה. שאר המכשירים נותקו.'); }} />}
          <button type="button" className="link" onClick={() => attempt(onLogout)}>התנתקות</button>
          <button type="button" className="link" onClick={() => attempt(onLogoutAll)}>התנתקות מכל המכשירים</button>
          {!confirm ? <button type="button" className="link danger" onClick={() => setConfirm(true)}>מחיקת החשבון והדיווחים</button> : (
            <form className="card tight" onSubmit={(e) => { e.preventDefault(); attempt(async () => { await api('DELETE', '/me', { password: confirm }); onDeleted(); }); }}>
              <label className="h3" htmlFor="sure">למחוק את החשבון ואת כל הדיווחים שלו?</label><p className="small muted">אי אפשר לבטל. כדי לאשר, מקלידים את הסיסמה.</p>
              <PasswordInput id="sure" value={confirm === true ? '' : confirm} autoComplete="current-password" onChange={(v) => setConfirm(v || true)} />
              <div className="wrap"><button type="submit" className="btn danger" disabled={confirm === true}>למחוק לצמיתות</button><button type="button" className="btn soft" onClick={() => setConfirm(false)}>ביטול</button></div>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
