import { useCallback, useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api, onUnauthorized } from './api.js';
import { AIcon } from './icons.jsx';
import { COLLECTIONS, COLLECTION_BY_PATH } from './schema.js';
import { ConfirmProvider, ToastProvider, Button, Spinner } from './ui.jsx';
import Dashboard from './pages/Dashboard.jsx';
import CollectionList from './pages/CollectionList.jsx';
import CollectionEdit from './pages/CollectionEdit.jsx';
import { ProfilePage, JobSearchPage, SiteSettingsPage } from './pages/FormPages.jsx';
import Messages from './pages/Messages.jsx';
import Account from './pages/Account.jsx';
import { MediaPage } from './MediaLibrary.jsx';
import './admin.css';

/* ── Connexion ── */
function Login({ onLogged, expired }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const { user } = await api.post('/api/auth/login', form);
      onLogged(user);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="login">
      <div className="login__art" aria-hidden="true">
        <span className="login__mark">wc</span>
        <p>Gérez votre portfolio :<br />profil, projets, expériences,<br />messages et médias.</p>
      </div>
      <form className="login__form" onSubmit={submit}>
        <span className="login__mark login__mark--small">wc</span>
        <h1>{expired ? 'Session expirée' : 'Connexion'}</h1>
        <p className="muted">{expired ? 'Reconnectez-vous pour continuer.' : 'Espace réservé à l\'administrateur du site.'}</p>
        <div className="field">
          <label className="field__label" htmlFor="login-email">E-mail</label>
          <input id="login-email" className="input" type="email" autoComplete="username" autoFocus required
            value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="login-pass">Mot de passe</label>
          <input id="login-pass" className="input" type="password" autoComplete="current-password" required
            value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
        </div>
        {error && <p className="alert alert--error"><AIcon name="x" size={15} /> {error}</p>}
        <Button type="submit" loading={busy} className="abtn--block">Se connecter</Button>
        <a href="/" className="link">← Retour au site</a>
      </form>
    </div>
  );
}

/* ── Navigation ── */
const NAV = [
  { title: null, items: [
    { to: '/admin', label: 'Tableau de bord', icon: 'dashboard', end: true },
    { to: '/admin/messages', label: 'Messages', icon: 'mail', badge: 'unread' },
  ] },
  { title: 'Moi', items: [
    { to: '/admin/profil', label: 'Profil', icon: 'user' },
    { to: '/admin/recherche', label: "Recherche d'emploi", icon: 'target' },
  ] },
  { title: 'Parcours', items: ['experiences', 'projects', 'formations', 'certifications', 'hackathons']
    .map(k => ({ to: `/admin/${COLLECTIONS[k].path}`, label: COLLECTIONS[k].label, icon: COLLECTIONS[k].icon })) },
  { title: 'Compétences', items: ['skills', 'softSkills', 'languages']
    .map(k => ({ to: `/admin/${COLLECTIONS[k].path}`, label: COLLECTIONS[k].label, icon: COLLECTIONS[k].icon })) },
  { title: 'Site', items: [
    { to: '/admin/pages', label: 'Pages du site', icon: 'layout' },
    { to: '/admin/medias', label: 'Médiathèque', icon: 'image' },
  ] },
];

function Layout({ user, unread, onLogout, children }) {
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); setMenu(false); }, [pathname]);

  const initials = (user.name && user.name !== 'Administrateur' ? user.name : user.email).slice(0, 2).toUpperCase();

  return (
    <div className="shell">
      <aside className={`sidebar${open ? ' is-open' : ''}`}>
        <div className="sidebar__brand">
          <span className="login__mark login__mark--small">wc</span>
          <div><strong>Portfolio</strong><small>Administration</small></div>
        </div>
        <nav className="sidebar__nav" aria-label="Administration">
          {NAV.map((group, i) => (
            <div key={i} className="sidebar__group">
              {group.title && <p className="sidebar__title">{group.title}</p>}
              {group.items.map(item => (
                <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `sidebar__link${isActive ? ' is-active' : ''}`}>
                  <AIcon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  {item.badge === 'unread' && unread > 0 && <span className="sidebar__badge">{unread}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <a className="sidebar__site" href="/" target="_blank" rel="noreferrer">
          <AIcon name="external" size={16} /> <span>Voir le site</span>
        </a>
      </aside>
      {open && <div className="sidebar-scrim" onClick={() => setOpen(false)} />}

      <div className="shell__main">
        <header className="topbar">
          <button className="icon-btn topbar__menu" onClick={() => setOpen(true)} aria-label="Ouvrir le menu"><AIcon name="menu" /></button>
          <div className="topbar__spacer" />
          <NavLink to="/admin/messages" className="icon-btn topbar__bell" aria-label={`${unread} message(s) non lu(s)`}>
            <AIcon name="mail" />
            {unread > 0 && <span className="topbar__count">{unread}</span>}
          </NavLink>
          <div className="usermenu">
            <button className="usermenu__btn" onClick={() => setMenu(m => !m)} aria-expanded={menu}>
              <span className="avatar">{initials}</span>
              <span className="usermenu__name">{user.name && user.name !== 'Administrateur' ? user.name : user.email}</span>
            </button>
            {menu && (
              <>
                <div className="usermenu__scrim" onClick={() => setMenu(false)} />
                <div className="usermenu__pop" role="menu">
                  <p className="usermenu__email">{user.email}</p>
                  <NavLink to="/admin/compte" role="menuitem"><AIcon name="settings" size={16} /> Mon compte</NavLink>
                  <button role="menuitem" onClick={onLogout}><AIcon name="logout" size={16} /> Se déconnecter</button>
                </div>
              </>
            )}
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

function CollectionRoute({ edit }) {
  const { pathname } = useLocation();
  const config = COLLECTION_BY_PATH[pathname.split('/')[2]];
  if (!config) return <Navigate to="/admin" replace />;
  return edit ? <CollectionEdit key={pathname} config={config} /> : <CollectionList key={config.path} config={config} />;
}

export default function Admin() {
  const [user, setUser] = useState(undefined);
  const [expired, setExpired] = useState(false);
  const [unread, setUnread] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    document.title = 'Administration — Portfolio';
    document.documentElement.classList.add('is-admin');
    const robots = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex, nofollow' });
    document.head.appendChild(robots);
    api.get('/api/auth/me').then(r => setUser(r.user)).catch(() => setUser(null));
    onUnauthorized.handler = () => { setExpired(true); setUser(null); };
    return () => { robots.remove(); document.documentElement.classList.remove('is-admin'); onUnauthorized.handler = null; };
  }, []);

  const refreshUnread = useCallback(() => {
    api.get('/api/admin/dashboard').then(d => setUnread(d.messages.unread)).catch(() => {});
  }, []);
  useEffect(() => { if (user) refreshUnread(); }, [user, refreshUnread]);

  const logout = async () => {
    await api.post('/api/auth/logout').catch(() => {});
    setUser(null); setExpired(false);
    navigate('/admin');
  };

  if (user === undefined) return <div className="boot"><Spinner size={28} /></div>;

  return (
    <ToastProvider>
      <ConfirmProvider>
        {!user ? <Login expired={expired} onLogged={u => { setUser(u); setExpired(false); }} /> : (
          <Layout user={user} unread={unread} onLogout={logout}>
            <Routes>
              <Route index element={<Dashboard user={user} />} />
              <Route path="messages" element={<Messages onUnreadChange={refreshUnread} />} />
              <Route path="profil" element={<ProfilePage />} />
              <Route path="recherche" element={<JobSearchPage />} />
              <Route path="pages" element={<Navigate to="/admin/pages/hero" replace />} />
              <Route path="pages/:key" element={<SiteSettingsPage />} />
              <Route path="medias" element={<MediaPage />} />
              <Route path="compte" element={<Account user={user} onUserChange={setUser} onLoggedOut={() => { setUser(null); navigate('/admin'); }} />} />
              <Route path=":collection" element={<CollectionRoute />} />
              <Route path=":collection/:id" element={<CollectionRoute edit />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </Layout>
        )}
      </ConfirmProvider>
    </ToastProvider>
  );
}
