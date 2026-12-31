// Israel's adult minimum wage for a full-time job, gross, in shekels.
// It changes by law every 1 April (47.5% of the average wage). Add the new line when it is
// announced, even in advance: the site switches by itself on the day. A test fails if it is late.
export const MIN_WAGES = [
  { from: '2026-04-01', monthly: 6443.85, hourly: 35.4 }, // based on 182 hours a month
];

export function minWage(now = Date.now()) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem' }).format(now); // YYYY-MM-DD
  return MIN_WAGES.filter((w) => w.from <= today).at(-1) ?? MIN_WAGES[0];
}
export const minWageFor = (period, w = minWage()) =>
  period === 'hour' ? w.hourly : period === 'year' ? Math.round(w.monthly * 1200) / 100 : w.monthly;

/** By law a share of the adult wage, by age; the hourly rate divides the month by 173. */
const YOUTH_HOURS = 173;
export const YOUTH = [{ until: 16, share: 0.7 }, { until: 17, share: 0.75 }, { until: 18, share: 0.83 }];
const youthWage = (share, period, w) => Math.round((w.monthly * share * (period === 'year' ? 12 : 1) * 100) / (period === 'hour' ? YOUTH_HOURS : 1)) / 100;
export const youthFloor = (period, w = minWage()) => youthWage(YOUTH[0].share, period, w);

/** Up to which birthday a wage below the adult minimum is still legal; 0 if at no age. */
export function legalUntilAge(amount, period, w = minWage()) {
  return YOUTH.filter((y) => amount >= youthWage(y.share, period, w)).at(-1)?.until ?? 0;
}
