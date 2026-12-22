import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_JOBS } from '../shared/catalog.js';
import { CreateAccount, Drawer, Login } from './Account.jsx';
import Contribute, { BLANK } from './Contribute.jsx';
import Search from './Search.jsx';
import { api } from './lib.js';
import logo from './logo.png';
import { Alert, Avatar } from './parts.jsx';

const GUEST_PATHS = ['/report', '/account', '/login'];
const MEMBER_PATHS = ['/report'];
const NO_FILTERS = { sen: '', edu: '', reg: '' };

export default function App() {
  const [me, setMe] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [path, setPath] = useState(window.location.pathname);
  const [filters, setFilters] = useState({ role: 'be', ...NO_FILTERS });
  const [mode, setMode] = useState('new'); // new | add | update
  const [jobId, setJobId] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [report, setReport] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [toast, setToast] = useState('');
  const toastTimer = useRef();

  const say = useCallback((text) => { clearTimeout(toastTimer.current); setToast(text); toastTimer.current = setTimeout(() => setToast(''), 3200); }, []);
  const go = useCallback((to, replace = false) => {
    if (to !== window.location.pathname) window.history[replace ? 'replaceState' : 'pushState'](null, '', to);
    setPath(to); setDrawer(false); window.scrollTo(0, 0);
  }, []);
  const load = useCallback(() => {
    setLoadErr('');
    api('GET', '/me').then((m) => { setMe(m); if (m.jobs[0]) setFilters({ ...NO_FILTERS, role: m.jobs[0].role }); }, (e) => setLoadErr(e.message));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    const back = () => { setPath(window.location.pathname); setDrawer(false); };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);

  const member = !!me?.user;
  // Steps that need something the page no longer holds (after a reload, say) fall back a step.
  let screen = (member ? MEMBER_PATHS : GUEST_PATHS).includes(path) ? path : '/';
  if (screen === '/account' && !report) screen = '/report';
  if (screen === '/report' && member && mode === 'new') screen = '/';
  useEffect(() => { if (me && screen !== path) go(screen, true); }, [me, screen, path, go]);

  const enter = (m) => { setMe(m); setFilters({ ...NO_FILTERS, role: m.jobs[0]?.role ?? 'be' }); setForm(BLANK); setReport(null); go('/', true); };
  const leave = () => { setMe({ ...me, user: null, jobs: [] }); setMode('new'); setForm(BLANK); setReport(null); go('/', true); };
  const startNew = () => { setMode('new'); go('/report'); };
  const startUpdate = (j) => {
    setMode('update'); setJobId(j.id);
    setForm({ role: j.role, sen: j.sen, edu: j.edu, reg: j.reg || '-', salary: String(j.salary), period: j.period }); go('/report');
  };
  const startAdd = () => { setMode('add'); setForm(BLANK); go('/report'); };

  const submitReport = async (r) => {
    if (mode === 'new') { setReport(r); go('/account'); return; }
    const m = mode === 'add' ? await api('POST', '/jobs', r) : await api('PUT', `/jobs/${jobId}`, r);
    setMe(m); setFilters({ ...NO_FILTERS, role: r.role }); setForm(BLANK); go('/', true);
    say(mode === 'add' ? 'המשרה נוספה ותתפרסם בתוך שבוע.' : 'נשמר. העדכון יתפרסם בתוך שבוע.');
  };
  const create = async (account) => { enter(await api('POST', '/signup', { ...account, report })); say('הדיווח נשמר ויתפרסם בתוך שבוע.'); };

  if (!me) return loadErr ? <main className="page"><div className="card"><Alert>{loadErr}</Alert><button type="button" className="btn soft start" onClick={load}>לנסות שוב</button></div></main> : null;

  const flow = screen === '/account' ? 'שלב 2 מתוך 2' : screen === '/report' ? { new: 'שלב 1 מתוך 2', add: 'משרה נוספת', update: 'עדכון שכר' }[mode] : null;
  return (
    <>
      {me.demo && <div className="demo" role="note">גרסת הדגמה: הנתונים כאן מומצאים ואינם שכר אמיתי.</div>}
      <div className="top"><div className="bar">
        <button type="button" className="logo" aria-label="גלוי, לדף הבית" onClick={() => go('/')}><img src={logo} alt="" /></button>
        <div className="grow" />
        {screen === '/' && !member && <button type="button" className="btn white" onClick={() => go('/login')}>כניסה</button>}
        {screen === '/' && member && <>
          {me.jobs[0] && <button type="button" className="btn white wide-only" onClick={() => startUpdate(me.jobs[0])}>עדכון שכר</button>}
          <button type="button" className="me" aria-label="החשבון שלי" onClick={() => setDrawer(true)}><Avatar handle={me.user.handle} /><span dir="ltr">{me.user.handle}</span></button>
        </>}
        {flow && <span className="flow">{flow}</span>}
      </div></div>

      {screen === '/' && <Search key={`${me.user?.handle}`} filters={filters} setFilters={setFilters} jobs={me.jobs} member={member} onContribute={startNew} />}
      {screen === '/report' && <Contribute key={`${mode}-${jobId}`} mode={mode} form={form} setForm={setForm} onNext={submitReport} onBack={() => go('/')} />}
      {screen === '/account' && <CreateAccount onCreate={create} onBack={() => go('/report')} />}
      {screen === '/login' && <Login onDone={enter} onContribute={startNew} />}
      {drawer && member && <Drawer me={me} maxJobs={MAX_JOBS} toast={say} onClose={() => setDrawer(false)} onUpdate={startUpdate} onAdd={startAdd}
        onLogout={async () => { await api('POST', '/logout'); leave(); }} onDeleted={() => { leave(); say('החשבון והדיווחים נמחקו.'); }} />}
      <div className="toast-region" role="status">{toast && <div className="toast">{toast}</div>}</div>
    </>
  );
}
