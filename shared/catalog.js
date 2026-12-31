// Option lists used by both the server (validation) and the browser (display).
// Ids are stored in the database: never reuse or rename one, only add.
export const ROLE_GROUPS = [
  { g: "הייטק", roles: [
    { id: 'be', l: "מפתח/ת Backend\u200F" },
    { id: 'fe', l: "מפתח/ת Frontend\u200F" },
    { id: 'do', l: "DevOps\u200F" },
    { id: 'qa', l: "בודק/ת תוכנה" },
    { id: 'da', l: "אנליסט/ית נתונים" },
    { id: 'pm', l: "מנהל/ת מוצר" },
    { id: 'pd', l: "מעצב/ת מוצר" },
  ] },
  { g: "ניהול, כספים ומשפט", roles: [
    { id: 'mk', l: "מנהל/ת שיווק" },
    { id: 'rm', l: "מנהל/ת בקמעונאות ובסיטונאות" },
    { id: 'hr', l: "משאבי אנוש וגיוס" },
    { id: 'ac', l: "רואה/ת חשבון" },
    { id: 'bk', l: "מנהל/ת חשבונות" },
    { id: 'py', l: "חשב/ת שכר" },
    { id: 'lw', l: "עורך/ת דין" },
    { id: 'by', l: "קניין/ית" },
  ] },
  { g: "הנדסה ועיצוב", roles: [
    { id: 'me', l: "מהנדס/ת מכונות" },
    { id: 'ce', l: "מהנדס/ת אזרחי/ת" },
    { id: 'mt', l: "הנדסאי/ת וטכנאי/ת מכונות" },
    { id: 'ct', l: "הנדסאי/ת וטכנאי/ת בניין" },
    { id: 'in', l: "מעצב/ת פנים" },
  ] },
  { g: "בריאות", roles: [
    { id: 'ms', l: "רופא/ה מומחה/ית" },
    { id: 're', l: "רופא/ה מתמחה" },
    { id: 'gp', l: "רופא/ה כללי/ת" },
    { id: 'ns', l: "אח/ות מוסמך/ת" },
    { id: 'ph', l: "רוקח/ת" },
    { id: 'xr', l: "רנטגנאי/ת" },
    { id: 'pt', l: "פיזיותרפיסט/ית" },
    { id: 'ot', l: "מרפא/ה בעיסוק" },
    { id: 'sl', l: "קלינאי/ת תקשורת" },
    { id: 'vt', l: "וטרינר/ית" },
  ] },
  { g: "חינוך וחברה", roles: [
    { id: 'tc', l: "מורה" },
    { id: 'sp', l: "מנהל/ת בית ספר" },
    { id: 'ta', l: "סייע/ת בחינוך" },
    { id: 'sw', l: "עובד/ת סוציאלי/ת" },
    { id: 'ps', l: "פסיכולוג/ית" },
  ] },
  { g: "משרד, מכירות ושירות", roles: [
    { id: 'cs', l: "נציג/ת שירות" },
    { id: 'oc', l: "פקיד/ת משרד" },
    { id: 'se', l: "מזכיר/ה" },
    { id: 'sa', l: "סוכן/ת מכירות" },
    { id: 'ss', l: "מוכר/ת בחנות" },
    { id: 'sh', l: "סדרן/ית סחורה" },
    { id: 'ck', l: "טבח/ית" },
    { id: 'kh', l: "עוזר/ת מטבח" },
    { id: 'cl', l: "עובד/ת ניקיון" },
  ] },
  { g: "בנייה, תעשייה ותחבורה", roles: [
    { id: 'fo', l: "מנהל/ת עבודה בבנייה" },
    { id: 'el', l: "חשמלאי/ת מוסמך/ת או ראשי/ת" },
    { id: 'ep', l: "חשמלאי/ת מעשי/ת" },
    { id: 'et', l: "טכנאי/ת התקנות ושירות" },
    { id: 'im', l: "מכונאי/ת תעשייה" },
    { id: 'am', l: "מכונאי/ת רכב" },
    { id: 'wl', l: "מסגר/ית" },
    { id: 'si', l: "מפקח/ת בתעשייה" },
    { id: 'ea', l: "מרכיב/ת ציוד אלקטרוני" },
    { id: 'pk', l: "מפעיל/ת מכונות אריזה" },
    { id: 'fw', l: "פועל/ת ייצור" },
    { id: 'ik', l: "פקיד/ת מלאי" },
    { id: 'fl', l: "מלגזן/ית" },
    { id: 'td', l: "נהג/ת משאית" },
    { id: 'bd', l: "נהג/ת אוטובוס" },
    { id: 'gr', l: "גנן/ית נוי" },
  ] },
];
export const ROLES = ROLE_GROUPS.flatMap((x) => x.roles);
export const SEN = [
  { id: 's0', l: 'פחות משנה', t: 'פחות משנה' },
  { id: 's1', l: '1–2 שנים', t: '1–2 שנים' },
  { id: 's2', l: '3–4 שנים', t: '3–4 שנים' },
  { id: 's3', l: '5–7 שנים', t: '5–7 שנים' },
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
/** Optional, never a filter: only used to compare the medians of women and men. */
export const GENDERS = [{ id: 'f', l: 'אישה' }, { id: 'm', l: 'גבר' }, { id: 'x', l: 'אחר' }];
export const MIN_PER_GENDER = 10;
export const OPTIONS = { role: ROLES, sen: SEN, edu: EDU, reg: REG };
/** What a visitor may report as wrong. Fixed choices, no free text: nobody can write about anybody. */
export const FLAG_KINDS = [
  { id: 'name', about: 'role', l: 'השם שגוי או לא מובן' },
  { id: 'double', about: 'role', l: 'המקצוע מופיע פעמיים' },
  { id: 'offensive', about: 'role', l: 'השם פוגעני או לא מקצוע' },
  { id: 'high', about: 'pay', l: 'השכר נראה גבוה מדי' },
  { id: 'low', about: 'pay', l: 'השכר נראה נמוך מדי' },
  { id: 'official', about: 'pay', l: 'הנתון הרשמי שגוי' },
];
export const DIMS = ['sen', 'edu', 'reg'];

// Words for random handles: [latin, hebrew].
export const WORDS = [['sulam', 'סולם'], ['tapuz', 'תפוז'], ['gezer', 'גזר'], ['kova', 'כובע'], ['dag', 'דג'], ['anan', 'ענן'], ['tsipor', 'ציפור'], ['sus', 'סוס'], ['chatul', 'חתול'], ['ner', 'נר'], ['yareach', 'ירח'], ['shemesh', 'שמש'], ['zayit', 'זית'], ['rimon', 'רימון'], ['tamar', 'תמר'], ['gal', 'גל'], ['sela', 'סלע'], ['kinor', 'כינור'], ['tof', 'תוף'], ['kadur', 'כדור'], ['sefer', 'ספר'], ['agas', 'אגס'], ['tsav', 'צב'], ['nahar', 'נהר'], ['pil', 'פיל'], ['dvash', 'דבש'], ['shaked', 'שקד']];

export const MIN_OPEN = 5; // a whole role opens here, with one rough figure
export const MIN_REPORTS = 10; // below this no median, and no filtered group at all
export const MIN_DETAIL = 20; // below this only the median: five figures about ten people would give them all away
/** Exact counts are never shown: 163 reports are "100+". */
export const band = (n) => [1000, 500, 200, 100, 50, 20, 10, 5].find((b) => n >= b) ?? 0;
export const MIN_BATCH = 10; // figures of a role change only when at least this many jobs changed, once it has opened
export const MAX_JOBS = 3;
export const HOURS_PER_MONTH = 182;
export const MONTHLY_MIN = 3000;
export const MONTHLY_MAX = 200000;

export const toMonthly = (salary, period) =>
  period === 'year' ? salary / 12 : period === 'hour' ? salary * HOURS_PER_MONTH : salary;

/** 0–4. Signup requires at least 2, on both sides. */
export function passwordScore(p) {
  if (!p || p.length < 8) return p ? 1 : 0;
  if (/^\d+$/.test(p) || new Set(p).size < 5) return 1; // 12345678, aaaaaaa1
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

/** A tidy label, or null. Free text could hold a phone number, an address or a name of a place on the web: refuse what looks like one. */
export function cleanLabel(text) {
  if (typeof text !== 'string') return null;
  const label = text.normalize('NFC').replace(/\s+/g, ' ').trim();
  const letters = label.match(/[\u05d0-\u05eaa-z]/gi)?.length ?? 0;
  if (label.length > 40 || letters < 2 || !/^[\u05d0-\u05eaa-z0-9 "'׳״/()&+.,\-–]+$/i.test(label) || /\d{3}|www|\.(com|co|il|net)/i.test(label)) return null;
  return label;
}
