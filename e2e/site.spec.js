import AxeBuilder from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';
import { generateCodes, randomHandle } from '../shared/catalog.js';

// Any script error or refused resource fails the test that caused it.
const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 40[0-9]/.test(m.text())) errors.push(m.text()); });
    await use(page);
    expect(errors).toEqual([]);
  },
});
const button = (page, name) => page.getByRole('button', { name, exact: true });
const PASSWORD = 'sod-gadol-1';

async function healthy(page) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, 'page scrolls sideways').toBeLessThanOrEqual(0);
  await page.waitForTimeout(500); // let entrance animations finish: axe reads colours mid-fade
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([]);
}
async function signUp(page, report = {}) {
  const handle = randomHandle();
  const res = await page.request.post('/api/signup', {
    data: { handle, password: PASSWORD, codes: generateCodes(), report: { role: 'be', sen: 's2', edu: 'e2', reg: '', salary: 31000, period: 'month', ...report } },
  });
  expect(res.status()).toBe(201);
  return handle;
}

test('visitor reports, creates an account and sees the numbers', async ({ page }) => {
  await page.goto('/');
  await healthy(page);
  await button(page, 'להוסיף את השכר שלי').click();
  await page.getByRole('button', { name: /^תפקיד:/ }).click();
  await page.getByLabel('חיפוש תפקיד').fill('מתכנתת');
  await button(page, 'מפתח/ת Backend\u200F').click();
  await button(page, '3–4 שנים').click();
  await button(page, 'סגירה').click();
  await button(page, 'המשך').click();
  await expect(page.getByRole('alert')).toContainText('השכלה');
  await button(page, 'תואר ראשון').click();
  await button(page, 'לא רוצה לציין').click();
  const salary = page.getByLabel('שכר ברוטו');
  await salary.fill('5000');
  await expect(page.locator('.note.warn')).toContainText('₪6,443.85');
  await button(page, 'שכר מינימום').click();
  await expect(salary).toHaveValue('6,443.85');
  await button(page, 'לשעה').click();
  await expect(salary).toHaveValue('35.4');
  await button(page, 'לחודש').click();
  await salary.fill('25000');
  await salary.evaluate((el) => el.setSelectionRange(3, 3)); // right after the comma
  await page.keyboard.press('Backspace');
  await expect(salary).toHaveValue('2,000');
  await salary.fill('150000');
  await button(page, 'המשך').click();
  await expect(page.getByRole('alert')).toContainText('לוחצים שוב');
  await salary.fill('31000');
  await button(page, 'אישה').click();
  await expect(button(page, 'אישה')).toHaveAttribute('aria-pressed', 'true');
  await healthy(page);
  await button(page, 'המשך').click();
  await page.getByLabel('סיסמה', { exact: true }).fill(PASSWORD);
  await button(page, 'לראות כמה מרוויחים').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('checkbox').check();
  await healthy(page);
  await button(page, 'לראות כמה מרוויחים').click();
  await expect(page.locator('.figure')).toHaveText(/^₪\d\d,[05]00$/);
  await expect(page.locator('.hero.mine')).toContainText('אני');
  await healthy(page);
});

test('the game: five guesses by keyboard, then where I stand', async ({ page }) => {
  await page.goto('/');
  await button(page, 'לנחש').click();
  const slider = page.getByRole('slider', { name: 'הניחוש שלי' });
  for (let i = 1; i <= 5; i += 1) {
    await expect(page.locator('.who')).toContainText(`${i} מתוך 5`);
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('.figure .sr')).toHaveText('₪15,500');
    await button(page, 'זה הניחוש שלי').click();
    await expect(button(page, i < 5 ? 'הבא' : 'לתוצאה')).toBeFocused(); // focus is never lost between rounds
    if (i === 1) await healthy(page);
    await button(page, i < 5 ? 'הבא' : 'לתוצאה').click();
  }
  await expect(page.locator('.recap li')).toHaveCount(5);
  await healthy(page);
  await button(page, 'ואיפה אני?').click();
  await page.getByLabel('השכר שלי, ברוטו לחודש').fill('16500');
  await expect(page.locator('.who')).toContainText(/גבוה מהחציון של 2023 ב-\d+ מתוך \d+/);
  await healthy(page);
  await button(page, 'להשוות לאנשים כמוני').click();
  await expect(page.getByLabel('שכר ברוטו')).toHaveValue('16,500');
});

test('the balls come to rest in piles without overlapping', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(3500);
  const at = () => page.locator('.pile .ball').evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }));
  const balls = await at();
  expect(await at()).toEqual(balls);
  for (const [i, a] of balls.entries()) for (const b of balls.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(a[2] - 1);
});

test('visitor never receives salary figures from reports', async ({ page }) => {
  const seen = [];
  page.on('response', async (r) => { if (r.url().includes('/api/stats')) seen.push(await r.json()); });
  await page.goto('/search?role=be');
  await expect(page.locator('.figure')).toHaveText('₪??,???');
  await expect.poll(() => seen.length).toBeGreaterThan(0);
  for (const s of seen) expect(Object.keys(s).sort()).toEqual(['enough', 'locked', 'n']);
});

test('member: people like me, chart by keyboard, shared link, comparison', async ({ page }) => {
  await signUp(page);
  await page.goto('/search');
  await button(page, 'מגדר').click();
  await expect(page.locator('.list div.line')).toHaveCount(2);
  await healthy(page);
  // The same dots move when the filter changes, instead of being drawn anew.
  await page.locator('.heap .ball').first().evaluate((el) => { el.dataset.same = '1'; });
  await page.getByRole('button', { name: /^אנשים כמוני/ }).click();
  await expect(page).toHaveURL(/role=be&sen=s2$/);
  await expect(page.locator('.blank').nth(1)).toContainText('3–4 שנים');
  await expect(page.locator('.ball[data-same]')).toHaveCount(1);
  await expect(page.locator('.who').first()).toContainText('החציון של כל התפקיד');
  await page.locator('.bin').first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.under-chart')).toContainText(/₪.*% מהמדווחים/);
  await page.reload();
  await expect(page.locator('.blank').nth(1)).toContainText('3–4 שנים');

  await button(page, 'השוואה לתפקיד אחר').click();
  await page.getByLabel('חיפוש תפקיד').fill('מורה');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/compare\?r=be,tc/);
  await expect(page.locator('.who.big')).toContainText(/Backend.*גבוה ב-/);
  await healthy(page);
  await page.goBack(); // the second role
  await expect(page.locator('.lane')).toHaveCount(1);
  await page.goBack();
  await expect(page.locator('.blank').nth(1)).toContainText('3–4 שנים');
  await page.goBack();
  await expect(page.locator('.blank').nth(1)).toContainText('בכל ותק ואזור');
  const me = page.getByRole('button', { name: /^החשבון שלי/ });
  await me.click();
  await page.goBack(); // closes the drawer, stays on the page
  await expect(page.locator('.drawer')).toHaveCount(0);
  await expect(me).toBeFocused();
  await expect(page).toHaveURL(/search/);
});

test('account: update keeps history, password change, logout, login, deletion', async ({ page }) => {
  const handle = await signUp(page, { role: 'tc', salary: 12000 });
  await page.goto('/');
  await page.getByRole('button', { name: /^החשבון שלי/ }).click();
  await healthy(page);
  await page.locator('.job').getByRole('button', { name: 'עדכון שכר' }).click();
  await page.getByLabel('שכר ברוטו').fill('13500');
  await button(page, 'שמירה').click();
  await page.getByRole('button', { name: /^החשבון שלי/ }).click();
  await expect(page.locator('.job')).toContainText('13,500');
  await button(page, 'החלפת סיסמה').first().click();
  await page.getByLabel('סיסמה נוכחית').fill(PASSWORD);
  await page.getByLabel('סיסמה חדשה').fill('hadash-meod-2');
  await page.locator('.drawer form').getByRole('button', { name: 'החלפת סיסמה' }).click();
  await expect(page.locator('.toast')).toContainText('הוחלפה');
  await button(page, 'התנתקות').click();
  await button(page, 'כניסה').click();
  await healthy(page);
  await page.getByLabel('שם משתמש').fill(handle);
  await page.getByLabel('סיסמה', { exact: true }).fill(PASSWORD);
  await button(page, 'כניסה').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('סיסמה', { exact: true }).fill('hadash-meod-2');
  await button(page, 'כניסה').click();
  await page.getByRole('button', { name: /^החשבון שלי/ }).click();
  await button(page, 'מחיקת החשבון והדיווחים').click();
  await page.locator('#sure').fill('hadash-meod-2');
  await button(page, 'למחוק לצמיתות').click();
  await expect(button(page, 'כניסה')).toBeVisible();
});

test('all roles: ranking, search, and on to one role', async ({ page }) => {
  await page.goto('/roles');
  await expect(page.locator('.rank').first()).toContainText('רופא/ה כללי/ת');
  const at = await page.locator('.rank .ball').evaluateAll((all) => all.map((x) => x.getBoundingClientRect().x));
  expect([...at].sort((a, b) => b - a)).toEqual(at); // the balls follow the order of the salaries
  await healthy(page);
  await page.getByRole('button', { name: /^עוד \d+ מקצועות/ }).click();
  expect(await page.locator('.rank').count()).toBeGreaterThan(40);
  await page.getByRole('button', { name: /^מגזר ציבורי/ }).click();
  await expect(page.locator('.rank').first()).toContainText('מומחה');
  await page.getByLabel('חיפוש מקצוע').fill('חשמל');
  await page.getByRole('button', { name: /חשמלאי\/ת מעשי\/ת/ }).click();
  await expect(page).toHaveURL('/search?role=ep');
  await expect(page.locator('.official')).toContainText('₪6,969');
  await healthy(page);
});

test('privacy page and unknown address', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page).toHaveTitle('פרטיות · גלוי');
  await healthy(page);
  await page.goto('/no-such-page');
  await expect(page).toHaveURL('/');
});

test('a button does not flicker when the pointer rests on its lower edge', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no pointer to hover with');
  await page.emulateMedia({ reducedMotion: 'reduce' }); // without a transition the flicker is constant
  await page.goto('/');
  const target = button(page, 'להוסיף את השכר שלי');
  const box = await target.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 0.5);
  await page.waitForTimeout(300);
  const seen = await target.evaluate((el) => new Promise((done) => {
    const ys = new Set(); const end = performance.now() + 700;
    const look = () => { ys.add(el.getBoundingClientRect().y.toFixed(1)); if (performance.now() < end) requestAnimationFrame(look); else done([...ys]); };
    look();
  }));
  expect(seen).toHaveLength(1);
});

test('scrolling over the balls with a finger changes nothing; dragging sideways does', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await page.goto('/?m=guess');
  const cdp = await page.context().newCDPSession(page);
  await page.waitForTimeout(1200);
  const swipe = async (dx, dy) => {
    const b = await page.locator('.pile').boundingBox();
    const x = b.x + b.width / 2; const y = b.y + b.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 8; i += 1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 8, y: y + (dy * i) / 8 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(200);
  };
  await swipe(0, -160);
  await expect(page.locator('.figure .sr')).toHaveText('₪15,000');
  await page.evaluate(() => window.scrollTo(0, 0));
  await swipe(110, 0);
  await expect(page.locator('.figure .sr')).not.toHaveText('₪15,000');
});

test('the first to report a role sees their salary against the official figure', async ({ page }) => {
  await signUp(page, { role: 'el', salary: 13500 });
  await page.goto('/search');
  await expect(page.locator('.who.big')).toContainText('גבוה ב-₪219 מהחציון הרשמי');
  await healthy(page);
  await page.goto('/search?role=be&sen=s2&edu=e2'); // an old link with two filters keeps the first
  await expect(page.locator('.figure')).toHaveText(/^₪\d\d,\d00$/);
});

test('the home link always leads to the first mode, and Back walks through the modes', async ({ page }) => {
  await page.goto('/');
  await button(page, 'לנחש').click();
  await button(page, 'איפה אני?').click();
  await page.getByLabel('השכר שלי, ברוטו לחודש').fill('9000');
  await page.goBack();
  await expect(button(page, 'לנחש')).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(page.getByLabel('השכר שלי, ברוטו לחודש')).toHaveValue('9,000'); // still there
  await page.getByRole('link', { name: 'בית', exact: true }).first().click();
  await expect(button(page, 'להכיר')).toHaveAttribute('aria-pressed', 'true');
});

test('a wage below the adult minimum: a note about youth, without a button', async ({ page }) => {
  await page.goto('/report');
  const salary = page.getByLabel('שכר ברוטו');
  const note = page.locator('.earn .note[role=status]');
  await button(page, 'לשעה').click();
  for (const [amount, text] of [['20', 'גם לבני נוער'], ['27', 'רק לבני נוער, עד גיל 16'], ['32', 'רק לבני נוער, עד גיל 18']]) {
    await salary.fill(amount);
    await expect(note).toContainText(text);
  }
  await healthy(page);
  await salary.fill('36');
  await expect(note).not.toContainText('נוער');
});

test('a missing role is added by name, waits, and opens to all once approved', async ({ page, browser, isMobile }) => {
  const name = isMobile ? 'מאלף דולפינים' : 'מאלפת אריות';
  await page.goto('/report');
  await page.getByRole('button', { name: /^תפקיד:/ }).click();
  await page.getByLabel('חיפוש תפקיד').fill(name);
  await healthy(page);
  await button(page, `להוסיף “${name}” כמקצוע חדש`).click();
  await button(page, '3–4 שנים').click();
  await button(page, 'תואר ראשון').click();
  await button(page, 'לא רוצה לציין').click();
  await page.getByLabel('שכר ברוטו').fill('12000');
  await button(page, 'המשך').click();
  await page.getByLabel('סיסמה', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox').check();
  await button(page, 'לראות כמה מרוויחים').click();
  await expect(page.locator('.stage')).toContainText('מחכה לאישור');
  await expect(page.locator('.stage')).toContainText(name);
  await healthy(page);

  const context = await browser.newContext({ baseURL: new URL(page.url()).origin });
  const admin = await context.newPage();
  await admin.goto('/admin');
  await admin.getByLabel('מפתח ניהול').fill('only-for-tests-0123456789');
  await button(admin, 'כניסה').click();
  const row = admin.locator('.desk-group', { has: admin.getByLabel(`שם המקצוע, ${name}`) });
  await healthy(admin);
  await row.getByLabel(`תחום, ${name}`).selectOption({ index: 1 });
  await row.getByRole('button', { name: 'אישור' }).click();
  await expect(admin.getByRole('status')).toContainText('מאושר');
  await admin.goto('/roles');
  await admin.getByLabel('חיפוש מקצוע').fill(name);
  await expect(button(admin, name)).toBeVisible();
  await context.close();
});

test('a mistake is reported in one tap', async ({ page }) => {
  await page.goto('/search?role=tc');
  await button(page, 'משהו כאן לא נכון?').click();
  await healthy(page);
  await button(page, 'השכר נראה גבוה מדי').click();
  await expect(page.locator('.toast')).toContainText('תודה');
});

test('the username is copied, before and after signing up', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const handle = await signUp(page);
  await page.goto('/');
  await page.getByRole('button', { name: /^החשבון שלי/ }).click();
  await button(page, 'העתקת השם').click();
  await expect(button(page, 'הועתק ✓')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(handle);
  await healthy(page);
});
