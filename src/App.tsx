import { useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Link, Router as WouterRouter } from 'wouter';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, getIdToken, getIdTokenResult, type User } from 'firebase/auth';
import { collection, doc, getFirestore, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { ArrowDown, ArrowUp, Bell, CalendarDays, CarFront, Check, Copy, FileText, Image as ImageIcon, LayoutDashboard, LoaderCircle, LockKeyhole, LogOut, MapPin, MessageCircle, Package, Plus, Send, ShieldCheck, Smartphone, Store, UploadCloud, Video, X } from 'lucide-react';

const queryClient = new QueryClient();
const firebaseConfig = {
  apiKey: 'AIzaSyAlumyyH_QKhS86Xnr70MbdseqfauELVBw',
  authDomain: 'aletwende.firebaseapp.com',
  projectId: 'aletwende',
  storageBucket: 'aletwende.firebasestorage.app',
  messagingSenderId: '142861545293',
  appId: '1:142861545293:web:68937455173fb34ce19104',
};
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
type MediaRef = { url: string; type: 'image' | 'video' };
type Banner = { enabled: boolean; id: string; text: string; image?: string };
type Dashboard = { headline: string; banner: Banner; rideCard?: MediaRef; scheduleCard?: MediaRef; sendCard?: MediaRef; scheduleButton?: MediaRef };
type SendDoc = { heading: string; sub: string; cards: Record<string, MediaRef> };
type ScheduleDoc = { termsTitle: string; termsBody: string };
type RideDoc = { calendarImage?: MediaRef; howTitle: string; howBody: string; infoTitle: string; infoBlocks: { title: string; body: string }[] };
type Content = Dashboard | SendDoc | ScheduleDoc | RideDoc;
type DocId = 'clientDashboard' | 'clientAletwende' | 'clientSchedule' | 'clientRides';
const EMPTY_MEDIA: MediaRef = { url: '', type: 'image' };
const CARD_KEYS = ['package', 'foodies', 'delivery-truck', 'clothes', 'towing', 'hardware', 'soweto-market', 'small-shops'];
const CARD_LABELS: Record<string, string> = { package: 'Package', foodies: 'Foodies', 'delivery-truck': 'Delivery truck', clothes: 'Clothes', towing: 'Towing', hardware: 'Hardware', 'soweto-market': 'Soweto market', 'small-shops': 'Small shops' };
const DEFAULTS: Record<DocId, Content> = {
  clientDashboard: { headline: "Let's go places.", banner: { enabled: true, id: '', text: 'Book a ride, get there safely.' }, rideCard: undefined, scheduleCard: undefined, sendCard: undefined, scheduleButton: undefined } as Dashboard,
  clientAletwende: { heading: 'Aletwende Send', sub: 'Send anything, anywhere.', cards: Object.fromEntries(CARD_KEYS.map(k => [k, { ...EMPTY_MEDIA }])) } as SendDoc,
  clientSchedule: { termsTitle: 'Schedule terms', termsBody: '' },
  clientRides: { howTitle: 'Learn how it works', howBody: '', infoTitle: 'Ride information', infoBlocks: [] },
};
const PAGE_DOC: Record<string, DocId> = { '/': 'clientDashboard', '/send': 'clientAletwende', '/schedule': 'clientSchedule', '/rides': 'clientRides' };
const PAGE_INFO: Record<string, { title: string; subtitle: string; section: string }> = {
  '/': { title: 'Dashboard', subtitle: 'Shape the first thing customers see in the Client App.', section: 'Client App' },
  '/send': { title: 'Aletwende Send', subtitle: 'Update the services and categories customers can explore.', section: 'Client App' },
  '/schedule': { title: 'Schedule', subtitle: 'Keep your scheduling terms clear and up to date.', section: 'Client App' },
  '/rides': { title: 'Rides', subtitle: 'Edit ride guidance and the information customers need.', section: 'Client App' },
  '/media': { title: 'Media Library', subtitle: 'Images and videos currently referenced by the apps, plus this session’s uploads.', section: 'Workspace' },
};

function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined).map(([k, v]) => [k, clean(v)]));
  return value;
}
function withDefaults(id: DocId, raw: Record<string, unknown> | undefined): Content {
  const def = DEFAULTS[id] as unknown as Record<string, unknown>;
  if (!raw) return structuredClone(DEFAULTS[id]);
  const source = { ...raw };
  delete source.updatedAt;
  if (id === 'clientAletwende') {
    const cards = (source.cards as Record<string, MediaRef> | undefined) || {};
    return { ...def, ...source, cards: Object.fromEntries(CARD_KEYS.map(k => [k, cards[k] || { ...EMPTY_MEDIA }])) } as unknown as Content;
  }
  if (id === 'clientDashboard') return { ...def, ...source, banner: { ...(def.banner as Banner), ...(source.banner as object || {}) } } as unknown as Content;
  if (id === 'clientRides') return { ...def, ...source, infoBlocks: Array.isArray(source.infoBlocks) ? source.infoBlocks : [] } as unknown as Content;
  return { ...def, ...source } as Content;
}
function transformedUrl(url: string, type: MediaRef['type']) {
  const transform = type === 'image' ? 'f_auto,q_auto,w_800' : 'f_auto,q_auto,vc_auto,w_600,du_5';
  return url.replace('/upload/', `/upload/${transform}/`);
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={''}><RoutedErrorBoundary><Switch>
    <Route path="/" component={Platform} /><Route path="/send" component={Platform} /><Route path="/schedule" component={Platform} /><Route path="/rides" component={Platform} /><Route path="/media" component={Platform} /><Route path="/store" component={Platform} /><Route path="/driver" component={Platform} /><Route path="/support" component={Platform} /><Route component={NotFound} />
  </Switch></RoutedErrorBoundary></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}
function RoutedErrorBoundary({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function Platform() {
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [authMessage, setAuthMessage] = useState('');
  const [path] = useLocation();
  const [signingOut, setSigningOut] = useState(false);
  const [sessionMedia, setSessionMedia] = useState<MediaRef[]>([]);
  const registerMedia = (media: MediaRef) => setSessionMedia(prev => [media, ...prev]);
  useEffect(() => onAuthStateChanged(auth, async current => {
    if (!current) { setUser(null); setChecking(false); return; }
    try {
      const token = await getIdTokenResult(current);
      if (token.claims.admin !== true) {
        await signOut(auth); setUser(null); setAuthMessage('This account is not an admin');
      } else { setUser(current); setAuthMessage(''); }
    } catch { await signOut(auth); setUser(null); setAuthMessage('Unable to verify this admin account. Please sign in again.'); }
    setChecking(false);
  }), []);
  const logout = async () => { setSigningOut(true); try { await signOut(auth); } finally { setSigningOut(false); } };
  if (checking) return <div className="login-page"><div className="login-form-wrap"><div className="login-card"><div className="skeleton" /><p style={{ marginTop: 15 }}>Checking your admin access…</p></div></div></div>;
  if (!user) return <SignIn message={authMessage} onMessage={setAuthMessage} />;
  const info = PAGE_INFO[path] || PAGE_INFO['/'];
  const placeholder = ['/store', '/driver', '/support'].includes(path);
  return <div className="app-shell">
    <Sidebar path={path} />
    <main className="main-area">
      <header className="topbar"><div className="crumb">{info.section}<span>/</span>{info.title}</div><div className="top-actions"><div className="live-pill"><i className="live-dot" />Live in apps</div><div className="account"><div className="avatar">{(user.email || 'A').slice(0, 1).toUpperCase()}</div><div><div className="account-name">{user.email?.split('@')[0] || 'Admin'}</div><div className="account-sub">Aletwende admin</div></div></div><button className="signout" data-testid="button-sign-out" onClick={logout} disabled={signingOut}><LogOut size={15} /><span>{signingOut ? 'Signing out' : 'Sign out'}</span></button></div></header>
      {placeholder ? <ComingNext path={path} /> : path === '/media' ? <MediaLibrary user={user} uploads={sessionMedia} onUpload={registerMedia} /> : <Editor key={path} path={path} user={user} onUpload={registerMedia} />}
    </main>
  </div>;
}
function SignIn({ message, onMessage }: { message: string; onMessage: (s: string) => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(''); onMessage('');
    try { const credential = await signInWithEmailAndPassword(auth, email.trim(), password); const token = await getIdTokenResult(credential.user); if (token.claims.admin !== true) { await signOut(auth); onMessage('This account is not an admin'); } }
    catch (err) { setError(err instanceof Error ? err.message.replace('Firebase: ', '') : 'Sign in failed. Check your details and try again.'); }
    finally { setBusy(false); }
  };
  return <div className="login-page"><section className="login-art"><div className="brand" style={{ color: 'white', padding: 0 }}><span className="brand-mark" style={{ background: 'white', color: '#5128c8' }}>A</span>Aletwende</div><div className="login-copy"><div className="eyebrow" style={{ color: '#d8cbff' }}>Platform CMS</div><h1>Every update,<br />right where it belongs.</h1><p>Make a precise change here. See it in the live app before you publish.</p></div><div className="login-quote">Aletwende Platform · Content operations</div></section>
    <div className="login-form-wrap"><form className="login-card" onSubmit={submit}><div style={{ color: '#6335df', marginBottom: 18 }}><ShieldCheck size={25} /></div><h2>Welcome back</h2><p>Sign in with your Aletwende admin account.</p>{(error || message) && <div className="auth-error" role="alert" data-testid="status-auth-error">{message || error}</div>}<div className="field"><label className="field-label" htmlFor="admin-email">Email address</label><input className="input" id="admin-email" data-testid="input-email" type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@aletwende.com" /></div><div className="field"><label className="field-label" htmlFor="admin-password">Password</label><input className="input" id="admin-password" data-testid="input-password" type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /></div><button className="primary-btn" type="submit" disabled={busy} data-testid="button-sign-in">{busy ? <LoaderCircle size={15} className="spin" /> : <LockKeyhole size={15} />}{busy ? 'Signing in…' : 'Sign in'}</button></form></div></div>;
}

function Sidebar({ path }: { path: string }) {
  const nav = (href: string, label: string, Icon: typeof LayoutDashboard, extra?: string) => <Link href={href} className={`nav-link ${path === href ? 'active' : ''}`} data-testid={`link-${href.slice(1) || 'dashboard'}`} title={label} aria-label={label}><Icon />{label}{extra && <span style={{ marginLeft: 'auto', fontSize: 9, color: '#999' }}>{extra}</span>}</Link>;
  return <aside className="sidebar"><Link href="/" className="brand" data-testid="link-home"><span className="brand-mark">A</span>Aletwende</Link><div className="nav-section-label">Client App</div>{nav('/', 'Dashboard', LayoutDashboard)}{nav('/send', 'Aletwende Send', Send)}{nav('/schedule', 'Schedule', CalendarDays)}{nav('/rides', 'Rides', CarFront)}<div className="nav-section-label">Coming next</div>{nav('/store', 'Store App', Store)}{nav('/driver', 'Driver App', CarFront)}{nav('/support', 'Support Inbox', MessageCircle)}<div className="nav-section-label">Library</div>{nav('/media', 'Media Library', ImageIcon)}<div className="sidebar-footer">Aletwende Platform<br />Content that travels with you.</div></aside>;
}
function ComingNext({ path }: { path: string }) {
  const name = path === '/store' ? 'Store App' : path === '/driver' ? 'Driver App' : 'Support Inbox';
  const Icon = path === '/support' ? MessageCircle : path === '/store' ? Store : CarFront;
  return <div className="content-wrap"><div className="page-heading"><div><div className="eyebrow">Coming next</div><h1>{name}</h1><p className="page-subtitle">This area is part of the Aletwende Platform roadmap.</p></div></div><div className="empty-state" style={{ maxWidth: 580, margin: '54px auto' }}><Icon size={27} /><h3>{name} is coming next</h3><p>For now, manage the live Client App content from the sections in the sidebar.</p></div></div>;
}

function Editor({ path, user, onUpload }: { path: string; user: User; onUpload: (m: MediaRef) => void }) {
  const docId = PAGE_DOC[path] || 'clientDashboard'; const info = PAGE_INFO[path] || PAGE_INFO['/'];
  const [form, setForm] = useState<Content>(structuredClone(DEFAULTS[docId]));
  const [loaded, setLoaded] = useState(false); const [loadError, setLoadError] = useState(''); const [saving, setSaving] = useState(false); const [saveError, setSaveError] = useState(''); const [toast, setToast] = useState('');
  const [serverForm, setServerForm] = useState<Content>(structuredClone(DEFAULTS[docId]));
  const [remoteUpdatePending, setRemoteUpdatePending] = useState(false);
  const formRef = useRef(form);
  const serverFormRef = useRef(serverForm);
  const dirty = useMemo(() => loaded && JSON.stringify(form) !== JSON.stringify(serverForm), [form, serverForm, loaded]);
  useEffect(() => {
    setLoaded(false); setLoadError('');
    return onSnapshot(doc(db, 'appContent', docId), snap => {
      const next = withDefaults(docId, snap.exists() ? snap.data() : undefined);
      const hasLocalChanges = JSON.stringify(formRef.current) !== JSON.stringify(serverFormRef.current);
      serverFormRef.current = next;
      setServerForm(next);
      if (hasLocalChanges) {
        setRemoteUpdatePending(true);
      } else {
        formRef.current = next;
        setForm(next);
        setRemoteUpdatePending(false);
      }
      setLoaded(true); setLoadError('');
    }, err => { setLoadError(`Could not load ${docId}: ${err.message}`); setLoaded(true); });
  }, [docId]);
  const setField = (key: string, value: unknown) => {
    const next = { ...formRef.current, [key]: value } as Content;
    formRef.current = next;
    setForm(next);
  };
  const save = async () => {
    if (!dirty || saving || loadError) return;
    setSaving(true); setSaveError('');
    try {
      const payload: Record<string, unknown> = { ...form } as Record<string, unknown>;
      if (docId === 'clientDashboard') {
        const dashboard = form as Dashboard;
        const original = serverForm as Dashboard;
        payload.banner = { ...dashboard.banner, id: JSON.stringify(dashboard.banner) !== JSON.stringify(original.banner) ? Date.now().toString() : dashboard.banner.id };
        for (const key of ['rideCard', 'scheduleCard', 'sendCard', 'scheduleButton']) if (!(dashboard as unknown as Record<string, unknown>)[key]) delete payload[key];
      }
      if (docId === 'clientRides' && !(form as RideDoc).calendarImage) delete payload.calendarImage;
      const normalized = { ...(clean(payload) as Record<string, unknown>), updatedAt: serverTimestamp() };
      await setDoc(doc(db, 'appContent', docId), normalized);
      const saved = { ...form } as Content;
      if (docId === 'clientDashboard') (saved as Dashboard).banner.id = (payload.banner as Banner).id;
      formRef.current = saved; serverFormRef.current = saved;
      setForm(saved); setServerForm(saved); setRemoteUpdatePending(false); setToast('Saved — live in the apps now'); window.setTimeout(() => setToast(''), 3300);
    } catch (err) { setSaveError(err instanceof Error ? err.message : 'Could not save changes. Please try again.'); }
    finally { setSaving(false); }
  };
  return <div className="content-wrap">
    <div className="page-heading"><div><div className="eyebrow">{info.section} / Content</div><h1>{info.title}</h1><p className="page-subtitle">{info.subtitle}</p></div></div>
    {loadError && <div className="error-box" data-testid="status-load-error">{loadError} <button className="secondary-btn" onClick={() => window.location.reload()}>Retry</button></div>}
     {remoteUpdatePending && <div className="error-box" role="status" data-testid="status-remote-update">This content changed elsewhere while you were editing. Your draft is preserved; publishing it will replace the latest version.</div>}
    {!loaded ? <div className="editor-layout"><div><div className="skeleton" /><div className="skeleton" style={{ marginTop: 14, height: 230 }} /></div><div className="skeleton" style={{ height: 530 }} /></div> : <div className="editor-layout">
      <div className="editor-column">{docId === 'clientDashboard' ? <DashboardEditor value={form as Dashboard} onChange={setField} upload={onUpload} user={user} /> : docId === 'clientAletwende' ? <SendEditor value={form as SendDoc} onChange={setField} upload={onUpload} user={user} /> : docId === 'clientSchedule' ? <ScheduleEditor value={form as ScheduleDoc} onChange={setField} /> : <RidesEditor value={form as RideDoc} onChange={setField} upload={onUpload} user={user} />}
        {saveError && <div className="error-box" data-testid="status-save-error">{saveError}</div>}
      </div><PhonePreview path={path} data={form} /></div>}
     {loaded && <div className="sticky-save"><div className="unsaved" data-testid="status-unsaved"><i />{dirty ? 'Unsaved changes' : 'All changes saved'}</div><button className="primary-btn" onClick={save} disabled={!dirty || saving || !loaded || !!loadError} data-testid="button-save-publish">{saving ? <LoaderCircle size={15} /> : <Send size={14} />}{saving ? 'Saving…' : 'Save & publish'}</button></div>}
    {toast && <div className="save-toast" role="status" data-testid="status-save-success"><Check size={15} style={{ verticalAlign: 'middle', marginRight: 7 }} />{toast}</div>}
  </div>;
}

function DashboardEditor({ value, onChange, upload, user }: { value: Dashboard; onChange: (k: string, v: unknown) => void; upload: (m: MediaRef) => void; user: User }) {
  const setBanner = (next: Partial<Banner>) => onChange('banner', { ...value.banner, ...next });
  return <>
    <section className="panel"><PanelHead icon={<FileText />} title="Home headline" /><div className="panel-body"><Field label="Headline" helper="A short welcome message shown at the top of the Client App."><input className="input" data-testid="input-headline" maxLength={60} value={value.headline} onChange={e => onChange('headline', e.target.value)} /><div className="counter" style={{ textAlign: 'right', marginTop: 5 }}>{value.headline.length}/60</div></Field></div></section>
    <section className="panel"><PanelHead icon={<MapPin />} title="Map banner" right={<div className="toggle-row"><button type="button" className={`toggle ${value.banner.enabled ? 'on' : ''}`} aria-label="Toggle banner" aria-pressed={value.banner.enabled} data-testid="toggle-banner-enabled" onClick={() => setBanner({ enabled: !value.banner.enabled })}><span /></button>{value.banner.enabled ? 'Enabled' : 'Disabled'}</div>} /><div className="panel-body"><div className="banner-grid"><div><Field label="Message (shown on map)" helper="Keep it welcoming and easy to read at a glance."><textarea className="textarea" rows={3} maxLength={100} data-testid="input-banner-text" value={value.banner.text} onChange={e => setBanner({ text: e.target.value })} /><div className="counter" style={{ textAlign: 'right', marginTop: 5 }}>{value.banner.text.length}/100</div></Field><MediaUpload label="Upload map banner image" helper="Recommended: 800 × 300 px. Images up to 8 MB; videos up to 40 MB." value={value.banner.image ? { url: value.banner.image, type: 'image' } : undefined} kind="image" user={user} onComplete={m => { setBanner({ image: m.url }); upload(m); }} testId="upload-map-banner" /></div><div className="upload-box" style={{ height: 165 }} data-testid="preview-banner-image">{value.banner.image ? <img className="upload-preview" src={value.banner.image} alt="Map banner preview" /> : <div className="upload-content"><MapPin size={24} /><span>Map banner preview</span><small>Your uploaded artwork appears here</small></div>}<div className="upload-overlay">{value.banner.enabled ? 'Enabled' : 'Hidden'}</div></div></div></div></section>
    <section className="panel"><PanelHead icon={<Smartphone />} title="App cards" /><div className="panel-body"><div className="media-grid">
      <MediaSlot label="Rides card" icon={<CarFront />} helper="Shown on the Rides card, square, at least 400 px." value={value.rideCard} user={user} onChange={m => onChange('rideCard', m)} upload={upload} testId="upload-ride-card" />
      <MediaSlot label="Schedule card" icon={<CalendarDays />} helper="Shown on the Schedule card, square, at least 400 px." value={value.scheduleCard} user={user} onChange={m => onChange('scheduleCard', m)} upload={upload} testId="upload-schedule-card" />
      <MediaSlot label="Aletwende Send card" icon={<Send />} helper="Shown on the Send card, square, at least 400 px." value={value.sendCard} user={user} onChange={m => onChange('sendCard', m)} upload={upload} testId="upload-send-card" />
      <MediaSlot label="Schedule button icon" icon={<Bell />} helper="Small image icon for the Schedule button." value={value.scheduleButton} user={user} onChange={m => onChange('scheduleButton', m)} upload={upload} kind="image" testId="upload-schedule-button" />
    </div></div></section>
  </>;
}
function SendEditor({ value, onChange, upload, user }: { value: SendDoc; onChange: (k: string, v: unknown) => void; upload: (m: MediaRef) => void; user: User }) {
  const setCard = (key: string, media?: MediaRef) => onChange('cards', { ...value.cards, [key]: media || { ...EMPTY_MEDIA } });
  return <>
    <section className="panel"><PanelHead icon={<Send />} title="Aletwende Send introduction" /><div className="panel-body"><Field label="Heading" helper="The title customers see on the Aletwende Send screen."><input className="input" data-testid="input-send-heading" value={value.heading} onChange={e => onChange('heading', e.target.value)} /></Field><Field label="Subheading" helper="A quick explanation of what customers can send."><input className="input" data-testid="input-send-sub" value={value.sub} onChange={e => onChange('sub', e.target.value)} /></Field></div></section>
    <section className="panel"><PanelHead icon={<Package />} title="Service cards" /><div className="panel-body"><p className="helper" style={{ marginTop: 0, marginBottom: 14 }}>Each card needs an image or video. Upload square artwork, at least 400 px.</p><div className="media-grid">{CARD_KEYS.map(key => <MediaSlot key={key} label={CARD_LABELS[key]} icon={<Package />} helper={`Shown on the ${CARD_LABELS[key]} card, square, at least 400 px.`} value={value.cards[key]} user={user} onChange={m => setCard(key, m)} upload={upload} testId={`upload-send-${key}`} />)}</div></div></section>
  </>;
}
function ScheduleEditor({ value, onChange }: { value: ScheduleDoc; onChange: (k: string, v: unknown) => void }) {
  return <section className="panel"><PanelHead icon={<CalendarDays />} title="Schedule terms" /><div className="panel-body"><Field label="Terms title" helper="A clear heading shown before the terms."><input className="input" data-testid="input-terms-title" value={value.termsTitle} onChange={e => onChange('termsTitle', e.target.value)} /></Field><Field label="Terms and conditions" helper="Use short paragraphs so customers can scan the details."><textarea className="textarea" style={{ minHeight: 250 }} data-testid="input-terms-body" value={value.termsBody} onChange={e => onChange('termsBody', e.target.value)} placeholder="Write the scheduling terms here…" /></Field></div></section>;
}
function RidesEditor({ value, onChange, upload, user }: { value: RideDoc; onChange: (k: string, v: unknown) => void; upload: (m: MediaRef) => void; user: User }) {
  const setBlock = (index: number, key: 'title' | 'body', text: string) => onChange('infoBlocks', value.infoBlocks.map((b, i) => i === index ? { ...b, [key]: text } : b));
  const reorder = (index: number, delta: number) => { const next = [...value.infoBlocks]; const target = index + delta; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target], next[index]]; onChange('infoBlocks', next); };
  return <>
    <section className="panel"><PanelHead icon={<CarFront />} title="Rides guidance" /><div className="panel-body"><Field label="“Learn how it works” title" helper="Title for the Rides pop-up."><input className="input" data-testid="input-how-title" value={value.howTitle} onChange={e => onChange('howTitle', e.target.value)} /></Field><Field label="How it works" helper="Explain the booking process in simple steps."><textarea className="textarea" data-testid="input-how-body" value={value.howBody} onChange={e => onChange('howBody', e.target.value)} /></Field><div className="field"><Field label="Calendar image" helper="Shown on the Rides calendar. Use an image or a short video, at least 400 px wide."><MediaUpload label="Upload calendar image" helper="" value={value.calendarImage} user={user} onComplete={m => { onChange('calendarImage', m); upload(m); }} testId="upload-calendar-image" /></Field></div></div></section>
    <section className="panel"><PanelHead icon={<FileText />} title="Ride information" right={<button className="secondary-btn" data-testid="button-add-info-block" onClick={() => onChange('infoBlocks', [...value.infoBlocks, { title: '', body: '' }])}><Plus size={14} />Add block</button>} /><div className="panel-body"><Field label="Section title"><input className="input" data-testid="input-info-title" value={value.infoTitle} onChange={e => onChange('infoTitle', e.target.value)} /></Field><div className="blocks-list">{value.infoBlocks.length === 0 && <div className="empty-state" style={{ padding: 22 }}><FileText size={21} /><h3>No information blocks yet</h3><p>Add a block to explain a ride detail to customers.</p></div>}{value.infoBlocks.map((block, i) => <div className="block-card" key={`block-${i}`} data-testid={`card-info-block-${i}`}><div className="field-label"><span>Information block {i + 1}</span><div className="block-actions"><button className="icon-btn" aria-label="Move block up" disabled={i === 0} data-testid={`button-move-block-up-${i}`} onClick={() => reorder(i, -1)}><ArrowUp size={14} /></button><button className="icon-btn" aria-label="Move block down" disabled={i === value.infoBlocks.length - 1} data-testid={`button-move-block-down-${i}`} onClick={() => reorder(i, 1)}><ArrowDown size={14} /></button><button className="danger-btn" data-testid={`button-remove-block-${i}`} onClick={() => onChange('infoBlocks', value.infoBlocks.filter((_, index) => index !== i))}><X size={13} />Remove</button></div></div><div className="field"><label className="field-label" htmlFor={`block-title-${i}`}>Title</label><input id={`block-title-${i}`} className="input" data-testid={`input-block-title-${i}`} value={block.title} onChange={e => setBlock(i, 'title', e.target.value)} /></div><div><label className="field-label" htmlFor={`block-body-${i}`}>Body</label><textarea id={`block-body-${i}`} className="textarea" data-testid={`input-block-body-${i}`} value={block.body} onChange={e => setBlock(i, 'body', e.target.value)} /></div></div>)}</div></div></section>
  </>;
}

function PanelHead({ icon, title, right }: { icon: React.ReactNode; title: string; right?: React.ReactNode }) { return <div className="panel-head"><h2 className="panel-title">{icon}{title}</h2>{right}</div>; }
function Field({ label, helper, children }: { label: string; helper?: string; children: React.ReactNode }) { return <div className="field"><div className="field-label">{label}</div>{children}{helper && <div className="helper">{helper}</div>}</div>; }
function MediaSlot({ label, icon, helper, value, onChange, user, upload, kind, testId }: { label: string; icon: React.ReactNode; helper: string; value?: MediaRef; onChange: (m?: MediaRef) => void; user: User; upload: (m: MediaRef) => void; kind?: 'image' | 'video'; testId: string }) {
  return <div className="media-slot"><div className="slot-title">{icon}{label}</div><div className="slot-preview" data-testid={`preview-${testId}`}>{value?.url ? value.type === 'video' ? <video src={value.url} autoPlay muted loop playsInline /> : <img src={value.url} alt={`${label} preview`} /> : <div className="slot-empty">No media selected</div>}</div><div className="helper" style={{ minHeight: 32 }}>{helper}</div><MediaUpload label={value?.url ? 'Replace media' : 'Upload media'} helper="" value={value} kind={kind} user={user} onComplete={m => { onChange(m); upload(m); }} onRemove={value ? () => onChange(undefined) : undefined} testId={testId} compact /></div>;
}

function MediaUpload({ label, helper, value, kind, user, onComplete, onRemove, testId, compact = false }: { label: string; helper: string; value?: MediaRef; kind?: 'image' | 'video'; user: User; onComplete: (m: MediaRef) => void; onRemove?: () => void; testId: string; compact?: boolean }) {
  const [progress, setProgress] = useState(0); const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [warning, setWarning] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const selectFile = async (file?: File) => {
    if (!file) return;
    setError(''); setWarning('');
    const detected: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : kind || 'image';
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) { setError('Choose an image or video file.'); return; }
    if (kind === 'image' && detected !== 'image') { setError('This upload accepts images only.'); return; }
    if (detected === 'image' && file.size > 8 * 1024 * 1024) { setError('Images must be 8 MB or smaller.'); return; }
    if (detected === 'video' && file.size > 40 * 1024 * 1024) { setError('Videos must be 40 MB or smaller.'); return; }
    if (detected === 'video') {
      try {
        const duration = await inspectVideo(file);
        if (duration > 5) setWarning('This video is longer than 5 seconds and will be cut to the first 5 seconds.');
      } catch { setError('Could not read this video. Try another file.'); return; }
    }
    setBusy(true); setProgress(0);
    try {
      const token = await getIdToken(user, true);
      const signatureResponse = await fetch('https://aletwend-render-backend.onrender.com/admin/upload-signature', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: detected }) });
      if (!signatureResponse.ok) throw new Error(await responseMessage(signatureResponse, 'Could not get a secure upload signature.'));
      const signed = await signatureResponse.json() as { cloudName: string; apiKey: string; resourceType: string; params: Record<string, string | number>; signature: string };
      const formData = new FormData(); formData.append('file', file); formData.append('api_key', signed.apiKey); formData.append('signature', signed.signature);
      Object.entries(signed.params || {}).forEach(([key, val]) => formData.append(key, String(val)));
      const result = await cloudinaryUpload(`https://api.cloudinary.com/v1_1/${signed.cloudName}/${signed.resourceType}/upload`, formData, setProgress);
      if (!result.secure_url) throw new Error('Cloudinary did not return a secure media URL.');
      const media = { url: transformedUrl(result.secure_url, detected), type: detected };
      onComplete(media); setProgress(100);
    } catch (err) { setError(err instanceof Error ? err.message : 'Upload failed. Please try again.'); }
    finally { setBusy(false); if (inputRef.current) inputRef.current.value = ''; }
  };
  return <div>
    <div className={compact ? 'slot-upload' : 'upload-box'} data-testid={testId}>
       {busy ? <div className="upload-content"><LoaderCircle size={19} /><span>Uploading {progress}%</span><small>Keep this page open</small></div> : value?.url && !compact ? <><PhoneAsset media={value} alt="Selected media" className="upload-preview" /><span className="upload-overlay">{label}</span></> : <div className="upload-content"><UploadCloud size={compact ? 14 : 22} /><span>{label}</span>{!compact && <small>{helper || 'Choose an image or video'}</small>}</div>}
      <input ref={inputRef} className="upload-input" type="file" accept={kind === 'image' ? 'image/*' : kind === 'video' ? 'video/*' : 'image/*,video/*'} disabled={busy} aria-label={label} data-testid={`input-${testId}`} onChange={e => void selectFile(e.target.files?.[0])} />
    </div>
    {busy && <div className="helper" role="status" data-testid={`progress-${testId}`}>Uploading securely… {progress}%</div>}
    {warning && <div className="helper" role="status" data-testid={`warning-${testId}`} style={{ color: '#9b6a19' }}>{warning}</div>}
    {error && <div className="helper" role="alert" data-testid={`error-${testId}`} style={{ color: '#b34242' }}>{error}</div>}
    {onRemove && value?.url && <button className="danger-btn" style={{ marginTop: 6 }} onClick={onRemove} data-testid={`button-remove-${testId}`}><X size={12} />Remove</button>}
  </div>;
}
function inspectVideo(file: File) {
  return new Promise<number>((resolve, reject) => {
    const video = document.createElement('video'); const src = URL.createObjectURL(file);
    video.preload = 'metadata'; video.onloadedmetadata = () => { URL.revokeObjectURL(src); resolve(video.duration); }; video.onerror = () => { URL.revokeObjectURL(src); reject(new Error('metadata unavailable')); }; video.src = src;
  });
}
async function responseMessage(response: Response, fallback: string) {
  try { const data = await response.json(); return data.error || data.message || fallback; } catch { return fallback; }
}
function cloudinaryUpload(url: string, formData: FormData, onProgress: (n: number) => void) {
  return new Promise<{ secure_url?: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest(); xhr.open('POST', url); xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => { try { const data = JSON.parse(xhr.responseText); if (xhr.status >= 200 && xhr.status < 300) resolve(data); else reject(new Error(data.error?.message || `Upload failed (HTTP ${xhr.status}).`)); } catch { reject(new Error('Could not read the upload response.')); } };
    xhr.onerror = () => reject(new Error('Network error while uploading. Check your connection and retry.')); xhr.onabort = () => reject(new Error('Upload was cancelled.')); xhr.send(formData);
  });
}

function PhoneAsset({ media, alt, className, style }: { media?: MediaRef; alt: string; className?: string; style?: React.CSSProperties }) {
  if (!media?.url) return null;
  if (media.type === 'video') return <video src={media.url} className={className} style={style} autoPlay muted loop playsInline aria-label={alt} />;
  return <img src={media.url} className={className} style={style} alt={alt} />;
}

function PhonePreview({ path, data }: { path: string; data: Content }) {
  const dashboard = data as Dashboard; const send = data as SendDoc; const schedule = data as ScheduleDoc; const rides = data as RideDoc;
  return <aside className="phone-column"><div className="preview-head"><strong><Smartphone size={15} />Live Preview</strong><i className="live-dot" /></div><div className="phone-stage"><div className="phone" data-testid="preview-live-phone"><div className="phone-status"><span>9:41</span><span>▮▮ ︱ ▰</span></div><div className="phone-brand"><span className="phone-brand-name"><span className="phone-logo">A</span>Aletwende</span><Bell size={16} /></div><div className="phone-screen">
      {path === '/' && <><h2 className="phone-title" data-testid="preview-headline">{dashboard.headline || "Let's go places."}</h2><div className="phone-banner">{dashboard.banner.image && <img src={dashboard.banner.image} alt="" />}{dashboard.banner.enabled && <div className="phone-banner-copy">{dashboard.banner.text}</div>}</div><div className="phone-shortcuts"><div className="phone-shortcut"><span className="shortcut-icon">{dashboard.rideCard?.url ? <PhoneAsset media={dashboard.rideCard} alt="Rides card preview" className="phone-shortcut-image" /> : <CarFront size={20} />}</span>Rides</div><div className="phone-shortcut"><span className="shortcut-icon">{dashboard.scheduleButton?.url ? <PhoneAsset media={dashboard.scheduleButton} alt="Schedule button preview" className="phone-shortcut-image" /> : <CalendarDays size={20} />}</span>Schedule</div><div className="phone-shortcut"><span className="shortcut-icon">{dashboard.sendCard?.url ? <PhoneAsset media={dashboard.sendCard} alt="Aletwende Send card preview" className="phone-shortcut-image" /> : <Send size={19} />}</span>Aletwende Send</div></div><h3 className="phone-section-title">App cards</h3><div className="phone-preview-cards">{[['Rides', dashboard.rideCard], ['Schedule', dashboard.scheduleCard], ['Aletwende Send', dashboard.sendCard]].map(([label, media]) => <div className="phone-preview-card" key={label as string}><div className="phone-preview-card-media">{media ? <PhoneAsset media={media as MediaRef} alt={`${label as string} artwork`} /> : <ImageIcon size={16} />}</div><strong>{label as string}</strong></div>)}</div></>}
    {path === '/send' && <><h2 className="phone-title">{send.heading}</h2><p style={{ color: '#827b8b', fontSize: 11 }}>{send.sub}</p><div className="phone-shortcuts" style={{ gridTemplateColumns: 'repeat(2,1fr)' }}>{CARD_KEYS.map(key => <div className="phone-shortcut" key={key}>{send.cards[key]?.url ? send.cards[key].type === 'video' ? <video src={send.cards[key].url} autoPlay muted loop playsInline style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 8 }} /> : <img src={send.cards[key].url} alt="" style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 8 }} /> : <span className="shortcut-icon"><Package size={20} /></span>}{CARD_LABELS[key]}</div>)}</div></>}
    {path === '/schedule' && <><h2 className="phone-title">{schedule.termsTitle}</h2><div className="phone-terms" data-testid="preview-terms-body">{schedule.termsBody || 'Your scheduling terms will appear here.'}</div></>}
    {path === '/rides' && <><h2 className="phone-title">Rides</h2>{rides.calendarImage?.url && <div className="phone-banner" style={{ height: 115 }}>{rides.calendarImage.type === 'video' ? <video src={rides.calendarImage.url} autoPlay muted loop playsInline /> : <img src={rides.calendarImage.url} alt="" />}</div>}<div className="phone-card"><strong>{rides.howTitle}</strong><div className="phone-terms" style={{ marginTop: 6 }}>{rides.howBody || 'Ride guidance appears here.'}</div></div><h3 className="phone-section-title">{rides.infoTitle}</h3>{rides.infoBlocks.map((b, i) => <div className="phone-card" key={i}><strong>{b.title || `Information ${i + 1}`}</strong><div className="phone-terms" style={{ marginTop: 5 }}>{b.body}</div></div>)}</>}
  </div></div></div></aside>;
}

function MediaLibrary({ user, uploads, onUpload }: { user: User; uploads: MediaRef[]; onUpload: (m: MediaRef) => void }) {
  const [docs, setDocs] = useState<Record<string, Record<string, unknown>>>({});
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  useEffect(() => {
    const ids: DocId[] = ['clientDashboard', 'clientAletwende', 'clientSchedule', 'clientRides'];
    const unsub = ids.map(id => onSnapshot(doc(db, 'appContent', id), snap => {
      setDocs(prev => ({ ...prev, [id]: snap.exists() ? snap.data() : {} })); setError('');
    }, err => setError(err.message)));
    return () => unsub.forEach(fn => fn());
  }, []);
  const media = useMemo(() => {
    const found: { media: MediaRef; source: string; key: string }[] = [];
    const visit = (value: unknown, source: string, key: string) => {
      if (!value || typeof value !== 'object') return;
      if ('url' in value && typeof (value as MediaRef).url === 'string' && (value as MediaRef).url) found.push({ media: value as MediaRef, source, key });
      else Object.entries(value as Record<string, unknown>).forEach(([child, val]) => visit(val, source, child));
    };
    Object.entries(docs).forEach(([id, data]) => visit(data, id, id));
    uploads.forEach((m, i) => found.unshift({ media: m, source: 'Uploaded this session', key: `session-${i}` }));
    return found.filter((item, i, all) => all.findIndex(other => other.media.url === item.media.url) === i);
  }, [docs, uploads]);
  const copyUrl = async (url: string) => { try { await navigator.clipboard.writeText(url); setCopied(url); setTimeout(() => setCopied(''), 1800); } catch { setError('Clipboard access is unavailable in this browser.'); } };
  return <div className="content-wrap"><div className="page-heading"><div><div className="eyebrow">Workspace / Assets</div><h1>Media Library</h1><p className="page-subtitle">{PAGE_INFO['/media'].subtitle}</p></div></div>{error && <div className="error-box" data-testid="status-library-error">{error}</div>}
    <div className="panel"><PanelHead icon={<ImageIcon />} title="App media" right={<span className="helper" data-testid="text-media-count">{media.length} {media.length === 1 ? 'asset' : 'assets'}</span>} /><div className="panel-body">{media.length ? <div className="library-grid">{media.map((item, i) => <article className="library-item" key={`${item.media.url}-${i}`} data-testid={`card-library-item-${i}`}><div className="library-preview">{item.media.type === 'video' ? <video src={item.media.url} autoPlay muted loop playsInline /> : <img src={item.media.url} alt={`${item.source} media`} />}</div><div className="library-meta"><div className="field-label"><span>{item.source}</span>{item.media.type === 'video' ? <Video size={13} /> : <ImageIcon size={13} />}</div><p className="library-url" title={item.media.url}>{item.media.url}</p><button className="secondary-btn" data-testid={`button-copy-url-${i}`} onClick={() => void copyUrl(item.media.url)}>{copied === item.media.url ? <Check size={13} /> : <Copy size={13} />}{copied === item.media.url ? 'Copied' : 'Copy URL'}</button></div></article>)}</div> : <div className="empty-state"><ImageIcon size={25} /><h3>No app media yet</h3><p>Media referenced in your app content and uploads from this session will appear here.</p></div>}</div></div>
    <section className="panel"><PanelHead icon={<UploadCloud />} title="Upload media" /><div className="panel-body"><p className="helper" style={{ marginTop: 0 }}>Choose a media type, then place the upload in its content field. Media is not stored in a separate library collection.</p><div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><LibraryUpload label="Upload an image" kind="image" user={user} onComplete={onUpload} testId="library-upload-image" /><LibraryUpload label="Upload a video" kind="video" user={user} onComplete={onUpload} testId="library-upload-video" /></div></div></section>
  </div>;
}
function LibraryUpload({ label, kind, user, onComplete, testId }: { label: string; kind: 'image' | 'video'; user: User; onComplete: (m: MediaRef) => void; testId: string }) {
  return <div style={{ width: 'min(100%,310px)' }}><MediaUpload label={label} helper="Images up to 8 MB; videos up to 40 MB." kind={kind} user={user} onComplete={onComplete} testId={testId} /></div>;
}

export default App;
