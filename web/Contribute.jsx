import { useState } from 'react';
import { GENDERS, MIN_PER_GENDER, toMonthly } from '../shared/catalog.js';
import { minWageFor } from '../shared/minwage.js';
import { DIM_LABEL, exact, rounded } from './lib.js';
import { Alert, Tiles } from './parts.jsx';

export const BLANK = { role: '', sen: '', edu: '', reg: '', gender: '', salary: '', period: 'month' };
export const toReport = (f) => ({ ...f, reg: f.reg === '-' ? '' : f.reg, salary: Number(f.salary) });
const typed = (text) => {
  const [whole, ...rest] = text.replace(/[^\d.]/g, '').split('.');
  return whole.slice(0, 7) + (rest.length ? `.${rest.join('').slice(0, 2)}` : '');
};
const grouped = (s) => { const [whole, cents] = s.split('.'); return whole && Number(whole).toLocaleString('he-IL') + (cents === undefined ? '' : `.${cents}`); };
const REQUIRED = ['role', 'sen', 'edu'];
const HEAD = {
  new: ['השכר שלי, בלי שם', 'לוחצים על כל אריח וממלאים. בסוף מקלידים את השכר.', 'המשך'],
  add: ['משרה נוספת', 'לוחצים על כל אריח וממלאים. בסוף מקלידים את השכר.', 'שמירה'],
  update: ['מעדכנים את השכר', 'הדיווח הקודם ממשיך להופיע עד שהחדש מתפרסם.', 'שמירה'],
};

export default function Contribute({ mode, form, setForm, onNext, onBack }) {
  const nextOpen = (f) => ['role', 'sen', 'edu', 'reg'].find((k) => !f[k]) ?? null;
  const [open, setOpen] = useState(mode === 'update' ? null : nextOpen(form));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [title, eyebrow, nextLabel] = HEAD[mode];
  const amount = Number(form.salary);
  const done = [...REQUIRED.map((k) => !!form[k]), amount > 0];
  const count = done.filter(Boolean).length;

  const set = (patch) => { setForm({ ...form, ...patch }); setErr(''); };
  const pick = (k, v) => { set({ [k]: v }); setOpen(nextOpen({ ...form, [k]: v })); };
  const submit = async (e) => {
    e.preventDefault();
    const missing = REQUIRED.find((k) => !form[k]);
    if (missing) { setOpen(missing); setErr(`נשאר להשלים את ה${DIM_LABEL[missing]}.`); return; }
    if (!(amount > 0)) { setErr('נשאר להזין את השכר.'); return; }
    setBusy(true);
    try { await onNext(toReport(form)); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const least = minWageFor(form.period);
  const isLeast = amount === least;
  // Someone on minimum wage stays on it when switching between month, year and hour.
  const setPeriod = (period) => set({ period, ...(isLeast && { salary: String(minWageFor(period)) }) });
  const below = amount > 0 && amount < least;
  const hint = below && form.period === 'hour' ? `פחות משכר המינימום לשעה, ${exact(least)}. כדאי לבדוק את הסכום.`
    : below ? `פחות משכר המינימום למשרה מלאה, ${exact(least)}. אם המשרה חלקית, עדיף להזין שכר לשעה, כדי שההשוואה תהיה הוגנת.`
    : form.period !== 'month' && amount > 0 ? `כ-${rounded(toMonthly(amount, form.period))} לחודש במשרה מלאה`
    : 'ברוטו: הסכום המלא לפני ניכויים, כמו בשורה הראשונה בתלוש.';

  return (
    <main className="page">
      <header className="head"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1></header>
      <Tiles reporting values={form} open={open} setOpen={setOpen} pick={pick} />
      <form className="stack" onSubmit={submit}>
        <section className="device salary">
          <div className="row"><span className="equals" aria-hidden="true">=</span><b>השכר שלי, ברוטו</b></div>
          <div className="amount" dir="ltr"><span>₪</span>
            <input inputMode="decimal" autoComplete="off" aria-label="שכר ברוטו" placeholder="0" value={grouped(form.salary)} onChange={(e) => set({ salary: typed(e.target.value) })} /></div>
          <div className="wrap"><div className="segments dark">{[['month', 'לחודש'], ['year', 'לשנה'], ['hour', 'לשעה']].map(([v, l]) => <button type="button" key={v} aria-pressed={form.period === v} onClick={() => setPeriod(v)}>{l}</button>)}</div>
            <button type="button" className="least" aria-pressed={isLeast} onClick={() => set({ salary: isLeast ? '' : String(least) })}>שכר מינימום</button></div>
          <span className={`note ${below ? 'warn' : ''}`} role="status">{hint}</span>
        </section>
        <fieldset className="gender">
          <legend>מגדר <span className="muted">לא חובה</span></legend>
          <div className="segments white">{GENDERS.map((g) => <button type="button" key={g.id} aria-pressed={form.gender === g.id} onClick={() => set({ gender: form.gender === g.id ? '' : g.id })}>{g.l}</button>)}</div>
          <span className="small muted">משמש רק להשוואת החציון של נשים וגברים בתפקיד, כשיש לפחות {MIN_PER_GENDER} דיווחים מכל צד.</span>
        </fieldset>
        <div className="row between">
          <div className="row"><div className="progress" aria-hidden="true">{done.map((d, i) => <i key={i} className={d ? `on p${i}` : ''} />)}</div><span className="small muted">{count < 4 ? `${count} מתוך 4 חלקי חובה` : 'הכול מוכן'}</span></div>
          <div className="row actions"><button type="button" className="link" onClick={onBack}>{mode === 'new' ? 'ביטול' : 'חזרה'}</button><button type="submit" className={`btn primary ${count < 4 ? 'faint' : ''}`} disabled={busy}>{nextLabel}</button></div>
        </div>
        <Alert>{err}</Alert>
        <p className="small muted">לאחרים מוצגים רק סיכומים וטווחים של קבוצות. בלי שם, בלי מייל ובלי טלפון.</p>
      </form>
    </main>
  );
}
