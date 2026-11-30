import { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import { SECTIONS } from './schema.js';
import { Field, getPath, setPath } from './fields.jsx';
import { slugify, projectSlug, experienceSlug } from '../content/ContentContext.jsx';
import './admin.css';

/* ── Connexion ── */
function Login({ onLogged, overlay = false }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async e => {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.login(password);
      onLogged();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`adm-login${overlay ? ' adm-login--overlay' : ''}`}>
      <form className="adm-login__card" onSubmit={submit}>
        <span className="adm-login__mark">wc</span>
        <h1>{overlay ? 'Session expirée' : 'Espace administrateur'}</h1>
        <p>{overlay
          ? 'Reconnectez-vous : vos modifications en cours sont conservées.'
          : 'Connectez-vous pour modifier le contenu de votre portfolio.'}</p>
        <label className="adm-label" htmlFor="adm-pass">Mot de passe</label>
        <input id="adm-pass" className="adm-input" type="password" autoComplete="current-password" autoFocus
          value={password} onChange={e => setPassword(e.target.value)} required />
        {error && <p className="adm-error">{error}</p>}
        <button className="adm-btn adm-btn--primary" disabled={busy || !password}>{busy ? 'Connexion…' : 'Se connecter'}</button>
        {!overlay && <a href="/" className="adm-link">← Retour au site</a>}
      </form>
    </div>
  );
}

/* Remplit les adresses vides et vérifie qu'elles sont uniques avant d'enregistrer */
function prepare(content) {
  const fill = (list, slugOf) => list.map(it => ({ ...it, slug: it.slug ? slugify(it.slug) : slugOf(it) }));
  const out = {
    ...content,
    projects: fill(content.projects, projectSlug),
    experiences: fill(content.experiences, experienceSlug),
  };
  for (const [key, label] of [['projects', 'projet'], ['experiences', 'expérience']]) {
    const seen = new Set();
    for (const it of out[key]) {
      if (seen.has(it.slug)) throw new Error(`Deux ${label}s ont la même adresse « ${it.slug} ». Modifiez l'une d'elles.`);
      seen.add(it.slug);
    }
  }
  for (const section of SECTIONS) {
    for (const f of section.fields) {
      const items = f.type === 'list' ? getPath(out, f.path) || [] : null;
      if (f.required && !String(getPath(out, f.path) ?? '').trim()) throw new Error(`« ${f.label} » est obligatoire (${section.label}).`);
      if (items) {
        items.forEach((it, i) => f.fields.forEach(sub => {
          if (sub.required && !String(it[sub.key] ?? '').trim()) {
            throw new Error(`${section.label} n°${i + 1} : « ${sub.label} » est obligatoire.`);
          }
        }));
      }
    }
  }
  return out;
}

function download(content) {
  const blob = new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `portfolio-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ── Éditeur ── */
function Editor({ onLogout }) {
  const [content, setContent] = useState(null);
  const [saved, setSaved] = useState(null);
  const [section, setSection] = useState(() => (location.hash.slice(1) && SECTIONS.find(s => s.id === location.hash.slice(1)) ? location.hash.slice(1) : SECTIONS[0].id));
  const [status, setStatus] = useState({ kind: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [needLogin, setNeedLogin] = useState(false);

  useEffect(() => {
    api.load().then(c => { setContent(c); setSaved(JSON.stringify(c)); })
      .catch(err => setStatus({ kind: 'error', text: err.message }));
  }, []);

  const dirty = content && JSON.stringify(content) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const warn = e => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => { history.replaceState(null, '', `#${section}`); }, [section]);

  const save = async () => {
    setSaving(true);
    try {
      const ready = prepare(content);
      await api.save(ready);
      setContent(ready);
      setSaved(JSON.stringify(ready));
      setStatus({ kind: 'ok', text: `Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} — le site est à jour.` });
    } catch (err) {
      if (err.status === 401) { setNeedLogin(true); setStatus({ kind: '', text: '' }); }
      else setStatus({ kind: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  /* Ctrl/Cmd + S */
  useEffect(() => {
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (dirty && !saving) save(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const current = useMemo(() => SECTIONS.find(s => s.id === section), [section]);

  if (!content) {
    return <div className="adm-loading">{status.text || 'Chargement…'}</div>;
  }

  return (
    <div className="adm">
      {needLogin && <Login overlay onLogged={() => { setNeedLogin(false); setStatus({ kind: 'ok', text: 'Reconnecté — cliquez sur Enregistrer.' }); }} />}
      <aside className={`adm-side${menuOpen ? ' is-open' : ''}`}>
        <div className="adm-side__brand">
          <span className="adm-login__mark">wc</span>
          <div>
            <strong>Administration</strong>
            <small>{content.profile.name}</small>
          </div>
        </div>
        <nav className="adm-side__nav">
          {SECTIONS.map(s => (
            <button key={s.id} className={s.id === section ? 'is-active' : ''} onClick={() => { setSection(s.id); setMenuOpen(false); window.scrollTo(0, 0); }}>
              <span aria-hidden="true">{s.icon}</span> {s.label}
            </button>
          ))}
        </nav>
        <div className="adm-side__foot">
          <button className="adm-link" onClick={() => download(content)}>Télécharger une sauvegarde (JSON)</button>
          <a className="adm-link" href="/" target="_blank" rel="noreferrer">Voir le site ↗</a>
          <button className="adm-link adm-link--danger" onClick={async () => {
            if (dirty && !window.confirm('Des modifications ne sont pas enregistrées. Se déconnecter quand même ?')) return;
            await api.logout().catch(() => {});
            onLogout();
          }}>Se déconnecter</button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-bar">
          <button className="adm-bar__menu" onClick={() => setMenuOpen(o => !o)} aria-label="Sections">☰</button>
          <h1>{current.icon} {current.label}</h1>
          <span className={`adm-status adm-status--${dirty ? 'dirty' : status.kind}`}>
            {dirty ? 'Modifications non enregistrées' : status.text}
          </span>
          <button className="adm-btn adm-btn--ghost" disabled={!dirty || saving} onClick={() => setContent(JSON.parse(saved))}>Annuler</button>
          <button className="adm-btn adm-btn--primary" disabled={!dirty || saving} onClick={save}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
        </header>
        {dirty && status.kind === 'error' && <p className="adm-error adm-error--bar">{status.text}</p>}

        <div className="adm-panel">
          {current.fields.map(f => (
            <Field key={f.path} field={f} content={content}
              value={getPath(content, f.path)}
              onChange={v => setContent(c => setPath(c, f.path, v))} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Admin() {
  const [auth, setAuth] = useState(null);

  useEffect(() => {
    document.title = 'Administration — Portfolio';
    const robots = document.createElement('meta');
    robots.name = 'robots'; robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    api.session().then(s => setAuth(s.authenticated)).catch(() => setAuth(false));
    return () => robots.remove();
  }, []);

  if (auth === null) return <div className="adm-loading">Chargement…</div>;
  if (!auth) return <Login onLogged={() => setAuth(true)} />;
  return <Editor onLogout={() => setAuth(false)} />;
}
