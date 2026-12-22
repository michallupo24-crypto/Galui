// Option lists used by both the server (validation) and the browser (display).
// Ids are stored in the database: never reuse or rename one, only add.
export const ROLES = [
  { id: 'be', l: 'מפתח/ת Backend\u200F' },
  { id: 'fe', l: 'מפתח/ת Frontend\u200F' },
  { id: 'pd', l: 'מעצב/ת מוצר' },
  { id: 'pm', l: 'מנהל/ת מוצר' },
  { id: 'da', l: 'אנליסט/ית נתונים' },
  { id: 'qa', l: 'בודק/ת תוכנה' },
  { id: 'do', l: 'DevOps\u200F' },
  { id: 'cs', l: 'נציג/ת שירות' },
  { id: 'mk', l: 'מנהל/ת שיווק' },
  { id: 'ac', l: 'רואה/ת חשבון' },
  { id: 'ns', l: 'אח/ות מוסמך/ת' },
  { id: 'tc', l: 'מורה' },
];
export const SEN = [
  { id: 's0', l: 'עד שנה', t: 'פחות משנה' },
  { id: 's1', l: '1 עד 3 שנים', t: '1–3 שנים' },
  { id: 's2', l: '3 עד 5 שנים', t: '3–5 שנים' },
  { id: 's3', l: '5 עד 8 שנים', t: '5–8 שנים' },
  { id: 's4', l: '8+ שנים', t: '8+ שנים' },
];
export const EDU = [
  { id: 'e0', l: 'תעודת בגרות' },
  { id: 'e1', l: 'תעודה מקצועית' },
  { id: 'e2', l: 'תואר ראשון' },
  { id: 'e3', l: 'תואר שני' },
  { id: 'e4', l: 'דוקטורט' },
];
export const REG = [
  { id: 'r0', l: 'תל אביב' },
  { id: 'r1', l: 'מרכז' },
  { id: 'r2', l: 'שרון' },
  { id: 'r3', l: 'ירושלים' },
  { id: 'r4', l: 'חיפה והצפון' },
  { id: 'r5', l: 'דרום' },
];
export const OPTIONS = { role: ROLES, sen: SEN, edu: EDU, reg: REG };
export const DIMS = ['sen', 'edu', 'reg'];

// Words for random handles: [latin, hebrew].
export const WORDS = [['sulam', 'סולם'], ['tapuz', 'תפוז'], ['gezer', 'גזר'], ['kova', 'כובע'], ['dag', 'דג'], ['anan', 'ענן'], ['tsipor', 'ציפור'], ['sus', 'סוס'], ['chatul', 'חתול'], ['ner', 'נר'], ['yareach', 'ירח'], ['shemesh', 'שמש'], ['zayit', 'זית'], ['rimon', 'רימון'], ['tamar', 'תמר'], ['gal', 'גל'], ['sela', 'סלע'], ['kinor', 'כינור'], ['tof', 'תוף'], ['kadur', 'כדור'], ['sefer', 'ספר'], ['agas', 'אגס'], ['tsav', 'צב'], ['nahar', 'נהר'], ['pil', 'פיל'], ['dvash', 'דבש'], ['shaked', 'שקד']];

export const MIN_REPORTS = 5;
export const MAX_JOBS = 3;
export const HOURS_PER_MONTH = 182;
export const MONTHLY_MIN = 3000;
export const MONTHLY_MAX = 200000;

export const toMonthly = (salary, period) =>
  period === 'year' ? salary / 12 : period === 'hour' ? salary * HOURS_PER_MONTH : salary;

/** 0–4. Signup requires at least 2, on both sides. */
export function passwordScore(p) {
  if (!p || p.length < 8) return p ? 1 : 0;
  return 1 + (/[A-Zא-ת]/.test(p) ? 1 : 0) + (/\d/.test(p) ? 1 : 0)
    + (/[^A-Za-z0-9א-ת]/.test(p) || p.length >= 12 ? 1 : 0);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 symbols: `byte & 31` is unbiased
export const CODE_RE = /^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
export const CODE_COUNT = 8;
export function generateCodes() {
  const one = () => {
    const s = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => CODE_ALPHABET[b & 31]).join('');
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  };
  const codes = new Set();
  while (codes.size < CODE_COUNT) codes.add(one());
  return [...codes];
}

const randInt = (n) => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * n);
export function randomHandle() {
  const a = randInt(WORDS.length);
  const b = (a + 1 + randInt(WORDS.length - 1)) % WORDS.length;
  return `${WORDS[a][0]}.${WORDS[b][0]}.${100 + randInt(900)}`;
}
export function isHandle(h) {
  const m = /^([a-z]+)\.([a-z]+)\.(\d{3})$/.exec(typeof h === 'string' ? h : '');
  const known = (w) => WORDS.some(([x]) => x === w);
  return !!m && known(m[1]) && known(m[2]) && m[1] !== m[2] && m[3] >= '100';
}
