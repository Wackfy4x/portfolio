import { useEffect, useMemo, useState } from 'react';
import { NavLink, Navigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { AIcon } from '../icons.jsx';
import { FieldGrid } from '../fields.jsx';
import { PROFILE_SECTIONS, SETTINGS_PAGES } from '../schema.js';
import { Button, Card, PageHeader, Skeleton, Switch, useToast, useUnsavedWarning } from '../ui.jsx';

const errorsOf = err => Object.fromEntries((err?.fields || []).map(f => [f.field, f.message]));

/** Charge un document, suit les modifications, enregistre avec PUT */
function useDocument(url) {
  const [value, setValue] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const toast = useToast();

  useEffect(() => {
    setValue(null);
    api.get(url).then(v => { setValue(v); setSaved(JSON.stringify(v)); }).catch(err => toast(err.message, 'error'));
  }, [url, toast]);

  const dirty = useMemo(() => value && JSON.stringify(value) !== saved, [value, saved]);
  useUnsavedWarning(dirty);

  const save = async (override) => {
    const body = override || value;
    setSaving(true); setErrors({});
    try {
      const { avatar, ...clean } = body;
      const result = await api.put(url, clean);
      setValue(result); setSaved(JSON.stringify(result));
      toast('Modifications enregistrées');
    } catch (err) { setErrors(errorsOf(err)); toast(err.message, 'error'); }
    finally { setSaving(false); }
  };

  useEffect(() => {
    const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (dirty && !saving) save(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const reset = () => setValue(JSON.parse(saved));
  return { value, setValue, save, saving, dirty, errors, reset };
}

function SaveBar({ doc }) {
  return (
    <div className={`savebar${doc.dirty ? ' is-visible' : ''}`}>
      <span className="savebar__text"><span className="savebar__dot" /> Modifications non enregistrées</span>
      <Button variant="ghost" onClick={doc.reset}>Annuler</Button>
      <Button loading={doc.saving} onClick={() => doc.save()} icon="check">Enregistrer</Button>
    </div>
  );
}

/* ── Profil ── */
export function ProfilePage() {
  const doc = useDocument('/api/admin/profile');
  if (!doc.value) return <><PageHeader title="Profil" /><Skeleton rows={8} /></>;
  return (
    <div className="editor">
      <PageHeader title="Profil" subtitle="Votre identité, vos coordonnées et vos réseaux." />
      <div className="editor__main editor__main--narrow">
        {PROFILE_SECTIONS.map(s => (
          <Card key={s.title} title={s.title}>
            <FieldGrid fields={s.fields} value={doc.value} onChange={doc.setValue} errors={doc.errors} />
          </Card>
        ))}
      </div>
      <SaveBar doc={doc} />
    </div>
  );
}

/* ── Recherche d'emploi : profil + bloc contact ── */
export function JobSearchPage() {
  const profile = useDocument('/api/admin/profile');
  const contact = useDocument('/api/admin/settings/contact');
  if (!profile.value || !contact.value) return <><PageHeader title="Recherche d'emploi" /><Skeleton rows={6} /></>;

  const p = profile.value;
  const dirty = profile.dirty || contact.dirty;
  const saving = profile.saving || contact.saving;
  const saveAll = async () => {
    if (profile.dirty) await profile.save();
    if (contact.dirty) await contact.save();
  };

  return (
    <div className="editor">
      <PageHeader title="Recherche d'emploi" subtitle="Ce que les recruteurs voient en arrivant sur votre site." />
      <div className="editor__main editor__main--narrow">
        <Card title="Statut">
          <div className={`status-hero${p.available ? ' is-on' : ''}`}>
            <Switch checked={p.available} onChange={v => profile.setValue(x => ({ ...x, available: v }))}
              label={p.available ? 'Je suis en recherche' : 'Je ne suis pas en recherche'}
              description={p.available ? 'Badge vert « Ouvert aux opportunités » en haut du site.' : 'Le site affiche « En poste ».'} />
          </div>
          <FieldGrid value={p} onChange={profile.setValue} errors={profile.errors} fields={[
            { key: 'seekingRole', label: 'Poste / contrat recherché', type: 'text', placeholder: 'Alternance Data Engineer — septembre 2026', hint: 'Affiché à côté du badge quand vous êtes en recherche.' },
            { key: 'statusLabel', label: 'Texte du badge (optionnel)', type: 'text', placeholder: p.available ? 'Ouvert aux opportunités' : 'En poste' },
            { key: 'mobility', label: 'Mobilité', type: 'text', width: 'half' },
            { key: 'cvLink', label: 'CV (PDF)', type: 'file' },
          ]} />
        </Card>
        <Card title="Section contact" description="Le message affiché à côté du formulaire de contact.">
          <FieldGrid value={contact.value} onChange={contact.setValue} errors={contact.errors} fields={[
            { key: 'availability', label: 'Message de disponibilité', type: 'textarea', rows: 3 },
            { key: 'responseTime', label: 'Délai de réponse', type: 'text', width: 'half', placeholder: 'Réponse sous 24h' },
          ]} />
        </Card>
        <div className="preview-badge">
          <p className="field__label">Aperçu</p>
          <span className={`preview-badge__pill${p.available ? '' : ' is-off'}`}>
            <span className="dot" />{p.statusLabel || (p.available ? 'Ouvert aux opportunités' : 'En poste')}
            {p.available && p.seekingRole && <span className="preview-badge__role">{p.seekingRole}</span>}
          </span>
        </div>
      </div>
      <div className={`savebar${dirty ? ' is-visible' : ''}`}>
        <span className="savebar__text"><span className="savebar__dot" /> Modifications non enregistrées</span>
        <Button variant="ghost" onClick={() => { profile.reset(); contact.reset(); }}>Annuler</Button>
        <Button loading={saving} onClick={saveAll} icon="check">Enregistrer</Button>
      </div>
    </div>
  );
}

/* ── Pages du site (en-tête, à propos…) avec onglets ── */
export function SiteSettingsPage() {
  const { key } = useParams();
  const page = SETTINGS_PAGES.find(p => p.key === key);
  const doc = useDocument(`/api/admin/settings/${page?.key || 'hero'}`);
  if (!page) return <Navigate to="/admin/pages/hero" replace />;

  return (
    <div className="editor">
      <PageHeader title="Pages du site" subtitle="Les textes des différentes sections de la page d'accueil." />
      <nav className="tabs">
        {SETTINGS_PAGES.map(p => (
          <NavLink key={p.key} to={`/admin/pages/${p.key}`} className={({ isActive }) => (isActive ? 'is-active' : '')}>{p.label}</NavLink>
        ))}
      </nav>
      <div className="editor__main editor__main--narrow">
        {!doc.value ? <Skeleton rows={5} /> : (
          <Card title={page.label} description={page.description}
            actions={<a className="link" href={`/#${{ hero: 'hero', about: 'about', education: 'formations', footer: 'contact' }[page.key]}`} target="_blank" rel="noreferrer"><AIcon name="external" size={14} /> Voir</a>}>
            <FieldGrid fields={page.fields} value={doc.value} onChange={doc.setValue} errors={doc.errors} />
          </Card>
        )}
      </div>
      <SaveBar doc={doc} />
    </div>
  );
}
