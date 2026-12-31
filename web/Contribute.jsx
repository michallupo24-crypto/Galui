import { useEffect, useState } from 'react';
import { GENDERS, MIN_PER_GENDER, MONTHLY_MAX, MONTHLY_MIN, toMonthly } from '../shared/catalog.js';
import { minWageFor } from '../shared/minwage.js';
import { DIM_LABEL, MoneyInput, api, money, wageNote } from './lib.js';
import { OFFICIAL } from './official.js';
import { Alert, ReportSentence } from './parts.jsx';

export const BLANK = { role: '', newRole: '', sen: '', edu: '', reg: '', gender: '', salary: '', period: 'month' };
export const toReport = (f) => ({ ...f, reg: f.reg === '-' ? '' : f.reg, salary: Number(f.salary) });
const REQUIRED = ['role', 'sen', 'edu'];
const HEAD = {
  new: ['השכר שלי, בלי שם', 'לאחרים מוצגים רק סיכומים וטווחים של קבוצות. בלי שם, בלי מייל ובלי טלפון.', 'המשך'],
  add: ['משרה נוספת', 'לאחרים מוצגים רק סיכומים וטווחים של קבוצות.', 'שמירה'],
  update: ['מעדכנים את השכר', 'הדיווח הקודם נשאר בסיכומים עד העדכון הבא של התפקיד.', 'שמירה'],
};

export default function Contribute({ demo, mode, form, setForm, onNext, onBack }) {
  const nextOpen = (f) => ['role', 'sen', 'edu', 'reg'].find((k) => !f[k]) ?? null;
  const [open, setOpen] = useState(null);
  const [err, setErr] = useState(null); // { at, text }
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(0);
  const [counts, setCounts] = useState(null);
  useEffect(() => { api('GET', '/roles').then((r) => setCounts(r.counts), () => {}); }, []);
  const [title, eyebrow, nextLabel] = HEAD[mode];
  const amount = Number(form.salary);
  const done = [...REQUIRED.map((k) => !!form[k]), amount > 0];
  const count = done.filter(Boolean).length;
  const monthly = toMonthly(amount, form.period);
  const official = OFFICIAL[form.role]?.med ?? OFFICIAL[form.role]?.avg;
  const unusual = monthly > 100000 || (official && (monthly > official * 4 || monthly * 4 < official));

  const set = (patch) => { setForm({ ...form, ...patch }); setErr(null); };
  const pick = (k, v, newRole = '') => { set({ [k]: v, ...(k === 'role' && { newRole }) }); setOpen(nextOpen({ ...form, [k]: v })); };
  const submit = async (e) => {
    e.preventDefault();
    const missing = REQUIRED.find((k) => !form[k]);
    if (missing) { setOpen(missing); setErr({ at: 'who', text: `חסר פרט: ${DIM_LABEL[missing]}.` }); return; }
    const wrong = !(amount > 0) ? 'חסר שכר.' : monthly < MONTHLY_MIN ? 'הסכום נמוך מדי לשכר חודשי. כדאי לבדוק אותו, או לעבור לשכר לשעה.' : monthly > MONTHLY_MAX ? 'הסכום גבוה מדי. כדאי לבדוק אותו ואת התקופה.'
      : unusual && sure !== amount ? `${money(monthly)} לחודש?${official ? ` הנתון הרשמי לתפקיד הזה הוא ${money(official)}.` : ''} אם הסכום נכון, לוחצים שוב.` : '';
    if (wrong) { if (unusual) setSure(amount); setErr({ at: 'pay', text: wrong }); document.querySelector('.amount input').focus(); return; }
    setBusy(true);
    try { await onNext(toReport(form)); } catch (x) { setErr({ at: 'end', text: x.message }); setBusy(false); }
  };
  const least = minWageFor(form.period);
  const isLeast = amount === least;
  // Someone on minimum wage stays on it when switching between month, year and hour.
  const setPeriod = (period) => set({ period, ...(isLeast && { salary: String(minWageFor(period)) }) });
  const low = wageNote(amount, form.period);
  const hint = low ? low
    : form.period !== 'month' && amount > 0 ? `כ-${money(Math.round(monthly / 50) * 50)} לחודש במשרה מלאה`
    : 'ברוטו: הסכום המלא לפני ניכויים, כמו בשורה הראשונה בתלוש.';

  return (
    <main>
      <form onSubmit={submit}>
      <section className="stage"><div className="in report">
        <h1 className="small-title" tabIndex={-1}>{title}</h1>
        <ReportSentence values={form} open={open} setOpen={setOpen} pick={pick} />
        <Alert>{err?.at === 'who' && err.text}</Alert>
        {form.role === 'new' && <p className="note">מקצוע חדש. השכר נשמר כבר עכשיו, והמקצוע מופיע לאחרים אחרי אישור.</p>}
        {mode === 'new' && counts && form.role && form.role !== 'new' && !counts[form.role] && <p className="note">בתפקיד הזה עוד אין מספיק דיווחים. בינתיים רואים את השכר שלך מול הנתון הרשמי, ונפתחים כל התפקידים שיש בהם מספיק דיווחים.</p>}
        <div className="earn">
          <span className="sentence">ומרוויח/ה, ברוטו</span>
          <div className="amount" dir="ltr"><span>₪</span>
            <MoneyInput label="שכר ברוטו" value={form.salary} onChange={(salary) => set({ salary })} /></div>
          <Alert>{err?.at === 'pay' && err.text}</Alert>
          <div className="wrap"><div className="segments dark">{[['month', 'לחודש'], ['year', 'לשנה'], ['hour', 'לשעה']].map(([v, l]) => <button type="button" key={v} aria-pressed={form.period === v} onClick={() => setPeriod(v)}>{l}</button>)}</div>
            <button type="button" className="least" aria-pressed={isLeast} onClick={() => set({ salary: isLeast ? '' : String(least) })}>שכר מינימום</button></div>
          {demo && <strong className="note hot">זו הדגמה. אפשר להזין סכום לדוגמה.</strong>}
          <span className={`note ${low ? 'warn' : ''}`} role="status">{hint}</span>
        </div>
        <fieldset className="gender">
          <legend>מגדר, לא חובה</legend>
          <div className="segments dark">{GENDERS.map((g) => <button type="button" key={g.id} aria-pressed={form.gender === g.id} onClick={() => set({ gender: form.gender === g.id ? '' : g.id })}>{g.l}</button>)}</div>
          <span className="note">רק להשוואת חציון נשים וגברים, מ-{MIN_PER_GENDER} דיווחים מכל צד.</span>
        </fieldset>
        <div className="under">
          <div><Alert>{err?.at === 'end' && err.text}</Alert>{!err && <p className="note">{count < 4 ? `${4 - count === 1 ? 'נשאר עוד פרט אחד' : `נשארו ${4 - count} פרטים`}.` : eyebrow}</p>}</div>
          <div className="row actions"><button type="button" className="link" onClick={onBack}>{mode === 'new' ? 'ביטול' : 'חזרה'}</button><button type="submit" className={`btn accent ${count < 4 ? 'faint' : ''}`} disabled={busy}>{nextLabel}</button></div>
        </div>
      </div></section>
      </form>
    </main>
  );
}
