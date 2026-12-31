import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { MAX_JOBS, generateCodes, randomHandle } from '../shared/catalog.js';
import { CreateAccount, Drawer, Login } from './Account.jsx';
import Compare from './Compare.jsx';
import Contribute, { BLANK } from './Contribute.jsx';
import Home, { MODES } from './Home.jsx';
import Privacy from './Privacy.jsx';
import Roles from './Roles.jsx';
import Search from './Search.jsx';
import { api, clearStats, filterQuery, filtersFromUrl, isRole, setAddedRoles } from './lib.js';
import Logo from './Logo.jsx';
import { Alert, Avatar } from './parts.jsx';

const Admin = lazy(() => import('./Admin.jsx')); // only the owner ever loads it

const NAV = [['/', 'בית'], ['/search', 'חיפוש'], ['/roles', 'כל המקצועות'], ['/compare', 'השוואה']];
const FOOT = [...NAV, ['/privacy', 'פרטיות']];
const OPEN = FOOT.map(([p]) => p);
const TITLES = { '/search': 'חיפוש שכר', '/roles': 'כל המקצועות', '/compare': 'השוואה', '/privacy': 'פרטיות', '/login': 'כניסה', '/report': 'הוספת שכר', '/account': 'חשבון חדש', '/admin': 'ניהול' };
const NO_FILTERS = { sen: '', edu: '', reg: '' };
const comparedFromUrl = () => (new URLSearchParams(window.location.search).get('r') ?? '').split(',')
  .filter((id, i, a) => isRole(id) && a.indexOf(id) === i).slice(0, 3);

const homeMode = () => { const m = new URLSearchParams(window.location.search).get('m'); return MODES.some(([k]) => k === m) ? m : 'see'; };
const newAccount = () => ({ handle: randomHandle(), codes: generateCodes() });

export default function App() {
  const [me, keepMe] = useState(null);
  const setMe = useCallback((m) => { setAddedRoles(m.roles); keepMe(m); }, []);
  const [loadErr, setLoadErr] = useState('');
  const [path, setPath] = useState(window.location.pathname);
  const [filters, setFilters] = useState(() => filtersFromUrl() ?? { role: 'be', ...NO_FILTERS });
  const [compared, setCompared] = useState(comparedFromUrl);
  const [show, setShow] = useState(homeMode);
  const [amount, setAmount] = useState(''); // typed in "where am I"; never stored
  const [account, setAccount] = useState(newAccount);
  const [mode, setMode] = useState('new'); // new | add | update
  const [jobId, setJobId] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [report, setReport] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState('');
  const [party, setParty] = useState(0);
  const toastTimer = useRef();
  const partyTimer = useRef();
  const seen = useRef(null);

  const say = useCallback((text) => { clearTimeout(toastTimer.current); setToast(text); toastTimer.current = setTimeout(() => setToast(''), 3200); }, []);
  const go = useCallback((to, { replace = false, query = '' } = {}) => {
    if (to + query !== window.location.pathname + window.location.search) window.history[replace ? 'replaceState' : 'pushState'](null, '', to + query);
    if (to === '/') setShow(homeMode());
    setPath(to); setDrawer(false); window.scrollTo(0, 0);
  }, []);
  const search = (f, inUrl = true) => { setFilters(f); if (inUrl && `/search${filterQuery(f)}` !== window.location.pathname + window.location.search) window.history.pushState(null, '', `/search${filterQuery(f)}`); };
  const compare = (roles) => { setCompared(roles); window.history.pushState(null, '', roles.length ? `/compare?r=${roles.join(',')}` : '/compare'); };

  const load = useCallback(() => {
    setLoadErr('');
    api('GET', '/me').then((m) => { setMe(m); setCompared(comparedFromUrl()); const f = filtersFromUrl(); if (f || m.jobs[0]) setFilters(f ?? { ...NO_FILTERS, role: m.jobs[0].role }); }, (e) => setLoadErr(e.message));
  }, [setMe]);
  useEffect(load, [load]);
  useEffect(() => {
    const back = () => {
      setPath(window.location.pathname); setDrawer(false); setCompared(comparedFromUrl()); setShow(homeMode());
      const f = filtersFromUrl();
      if (f) setFilters(f);
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  const member = !!me?.user;
  // Steps that need something the page no longer holds (after a reload, say) fall back a step.
  let screen = [...OPEN, '/report', '/admin', ...(member ? [] : ['/account', '/login'])].includes(path) ? path : '/';
  if (screen === '/account' && !report) screen = '/report';
  if (screen === '/report' && member && mode === 'new') screen = '/';
  useEffect(() => { if (me && screen !== path) go(screen, { replace: true }); }, [me, screen, path, go]);
  useEffect(() => {
    if (seen.current && seen.current !== screen) document.querySelector('main h1')?.focus({ preventScroll: true });
    seen.current = screen;
    document.title = `${screen === '/' ? 'כמה מרוויחים?' : TITLES[screen]} · גלוי`;
  }, [screen]);

  // Nothing typed here is stored, so a refresh would lose it: ask first.
  const unsaved = (screen === '/account' && !!report) || (screen === '/report' && !!form.salary);
  useEffect(() => {
    if (!unsaved) return undefined;
    const ask = (e) => e.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [unsaved]);

  // A search always has its address, so Back returns to exactly this one.
  useEffect(() => { if (me && screen === '/search' && !filtersFromUrl()) window.history.replaceState(null, '', `/search${filterQuery(filters)}`); }, [me, screen, filters]);

  const enter = (m) => { clearStats(); setMe(m); setFilters({ ...NO_FILTERS, role: m.jobs[0]?.role ?? 'be' }); setForm(BLANK); setReport(null); go('/search', { replace: true, query: filterQuery({ role: m.jobs[0]?.role ?? 'be' }) }); };
  const leave = () => { clearStats(); setMe({ ...me, user: null, jobs: [] }); setMode('new'); setForm(BLANK); setReport(null); go('/', { replace: true }); };
  const startNew = ({ salary, role, newRole = '' } = {}) => { setMode('new'); setForm((f) => ({ ...f, ...(salary > 0 && { salary: String(salary), period: 'month' }), ...(role && { role, newRole }) })); go('/report'); };
  const changeShow = (m) => { if (m === show) return; setShow(m); window.history.pushState(null, '', m === 'see' ? '/' : `/?m=${m}`); };
  // The drawer is a step of its own, so Back closes it.
  const openDrawer = () => { window.history.pushState({ drawer: true }, ''); setDrawer(true); };
  const closeDrawer = () => { if (window.history.state?.drawer) window.history.back(); else setDrawer(false); };
  const startUpdate = (j) => {
    setMode('update'); setJobId(j.id);
    setForm({ role: j.role, newRole: '', sen: j.sen, edu: j.edu, reg: j.reg || '-', gender: j.gender, salary: String(j.salary), period: j.period }); go('/report', { replace: !!window.history.state?.drawer });
  };
  const startAdd = () => { setMode('add'); setForm(BLANK); go('/report', { replace: !!window.history.state?.drawer }); };

  const submitReport = async (r) => {
    if (mode === 'new') { setReport(r); go('/account'); return; }
    const m = mode === 'add' ? await api('POST', '/jobs', r) : await api('PUT', `/jobs/${jobId}`, r);
    const { role } = mode === 'add' ? m.jobs.at(-1) : m.jobs.find((j) => j.id === jobId); // a new role has its id only now
    clearStats(); setMe(m); setFilters({ ...NO_FILTERS, role }); setForm(BLANK); go('/search', { replace: true, query: filterQuery({ role }) });
    say(mode === 'add' ? 'המשרה נוספה. היא תיכנס לנתונים יחד עם עוד דיווחים.' : 'נשמר. העדכון ייכנס לנתונים יחד עם עוד דיווחים.');
  };
  const celebrate = () => { clearTimeout(partyTimer.current); setParty((n) => n + 1); partyTimer.current = setTimeout(() => setParty(0), 3200); };
  const create = async (account) => {
    const m = await api('POST', '/signup', { ...account, report });
    const { counts } = await api('GET', '/roles').catch(() => ({}));
    enter(m);
    say('השכר נשמר. הוא ייכלל בחישוב יחד עם עוד דיווחים.');
    setAccount(newAccount());
    if (counts?.[report.role]) celebrate();
  };
  const link = (to) => ({
    href: to,
    'aria-current': screen === to ? 'page' : undefined,
    onClick: (e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); go(to, { query: to === '/compare' && compared.length ? `?r=${compared.join(',')}` : '' }); } },
  });

  if (!me) return loadErr ? <main className="page"><div className="card"><Alert>{loadErr}</Alert><button type="button" className="btn accent start" onClick={load}>לנסות שוב</button></div></main> : null;

  const flow = screen === '/admin' ? 'רק למי שמנהל את האתר' : screen === '/account' ? 'שלב 2 מתוך 2' : screen === '/report' ? { new: 'שלב 1 מתוך 2', add: 'משרה נוספת', update: 'עדכון שכר' }[mode] : null;
  const open = OPEN.includes(screen);
  return (
    <div className="shell">
      {me.demo && <aside className="demo" aria-label="הודעה"><b>הדגמה:</b> הדיווחים מומצאים. לא להזין שכר אמיתי.</aside>}
      <header className="top"><div className="bar">
        <button type="button" className="logo" aria-label="גלוי, לדף הבית" onClick={() => go('/')}><Logo /></button>
        {open && <nav className="nav" aria-label="ראשי">{NAV.map(([to, l]) => <a key={to} {...link(to)}>{l}</a>)}</nav>}
        <div className="grow" />
        {open && !member && <button type="button" className="btn white" onClick={() => go('/login')}>כניסה</button>}
        {open && member && <>
          {me.jobs[0] && <button type="button" className="btn white wide-only" onClick={() => startUpdate(me.jobs[0])}>עדכון שכר</button>}
          <button type="button" className="me" aria-label={`החשבון שלי, ${me.user.handle}`} onClick={openDrawer}><Avatar handle={me.user.handle} /><span dir="ltr">{me.user.handle}</span></button>
        </>}
        {flow && <span className="flow">{flow}</span>}
      </div></header>

      {screen === '/' && <Home member={member} mode={show} setMode={changeShow} amount={amount} setAmount={setAmount} onContribute={startNew} link={link} say={say} celebrate={celebrate} />}
      {screen === '/search' && <Search demo={me.demo} key={`${me.user?.handle}`} filters={filters} setFilters={search} chosen={!!filtersFromUrl()} jobs={me.jobs} member={member} onContribute={startNew} say={say}
        onCompare={(role) => { const next = compared.includes(role) || compared.length === 3 ? [role] : [...compared, role]; setCompared(next); go('/compare', { query: `?r=${next.join(',')}` }); }} />}
      {screen === '/roles' && <Roles onAdd={(name) => (member ? (startAdd(), setForm({ ...BLANK, role: 'new', newRole: name })) : startNew({ role: 'new', newRole: name }))} onPick={(role) => { const f = { ...NO_FILTERS, role }; setFilters(f); go('/search', { query: filterQuery(f) }); }} />}
      {screen === '/compare' && <Compare roles={compared} setRoles={compare} member={member} onContribute={startNew} />}
      {screen === '/privacy' && <Privacy />}
      {screen === '/admin' && <Suspense fallback={null}><Admin say={say} /></Suspense>}
      {screen === '/report' && <Contribute demo={me.demo} key={`${mode}-${jobId}`} mode={mode} form={form} setForm={setForm} onNext={submitReport} onBack={() => go(member ? '/search' : '/')} />}
      {screen === '/account' && <CreateAccount account={account} setAccount={setAccount} onCreate={create} onBack={() => go('/report')} />}
      {screen === '/login' && <Login onDone={enter} onContribute={startNew} />}

      {open && (
        <footer className="foot"><div>
          <p>שכר בישראל, מדווח אנונימית. הדיווחים אינם מאומתים ואינם ייעוץ.</p>
          <nav aria-label="תחתון">{FOOT.map(([to, l]) => <a key={to} {...link(to)}>{l}</a>)}</nav>
        </div></footer>
      )}
      {drawer && member && <Drawer me={me} maxJobs={MAX_JOBS} toast={say} onClose={closeDrawer} onUpdate={startUpdate} onAdd={startAdd}
        onLogout={async () => { await api('POST', '/logout'); leave(); }} onLogoutAll={async () => { await api('POST', '/logout-all'); leave(); say('התנתקת מכל המכשירים.'); }}
        onDeleted={() => { leave(); say('החשבון והדיווחים נמחקו.'); }} />}
      {party > 0 && <Confetti key={party} />}
      <div className="toast-region" role="status">{toast && <div className="toast">{toast}</div>}</div>
    </div>
  );
}

const BITS = ['orange', 'ink', 'orange', 'peach', 'ink'];
const Confetti = () => (
  <div className="confetti" aria-hidden="true">{Array.from({ length: 44 }, (_, i) => (
    <i key={i} style={{ left: `${(i * 37) % 100}%`, background: `var(--${BITS[i % 5]})`, borderRadius: i % 3 ? '50%' : '4px', animationDelay: `${(i * 53) % 700}ms` }} />
  ))}</div>
);
