import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { AIcon } from '../icons.jsx';
import { FieldGrid } from '../fields.jsx';
import {
  Button, Card, EmptyState, PageHeader, Skeleton, Switch, useApi, useConfirm, useToast, useUnsavedWarning, formatDate,
} from '../ui.jsx';

/** Listes utilisées par les menus déroulants et les suggestions */
function useEditorContext() {
  const experiences = useApi('/api/admin/experiences');
  const skills = useApi('/api/admin/skills');
  const projects = useApi('/api/admin/projects');
  return { experiences: experiences.data || [], skills: skills.data || [], projects: projects.data || [] };
}

/* Les erreurs de validation de l'API désignent un champ (« companyInfo.website ») */
const errorsOf = err => Object.fromEntries((err?.fields || []).map(f => [f.field, f.message]));

export default function CollectionEdit({ config }) {
  const { id } = useParams();
  const isNew = id === 'nouveau';
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const context = useEditorContext();

  const [item, setItem] = useState(isNew ? structuredClone(config.empty) : null);
  const [saved, setSaved] = useState(isNew ? JSON.stringify(config.empty) : null);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isNew) { setItem(structuredClone(config.empty)); setSaved(JSON.stringify(config.empty)); return; }
    let alive = true;
    setItem(null);
    api.get(`/api/admin/${config.api}/${id}`)
      .then(data => { if (alive) { setItem(data); setSaved(JSON.stringify(data)); } })
      .catch(err => alive && setLoadError(err));
    return () => { alive = false; };
  }, [id, isNew, config]);

  const dirty = useMemo(() => item && JSON.stringify(item) !== saved, [item, saved]);
  useUnsavedWarning(dirty);

  const save = async () => {
    setSaving(true); setErrors({});
    try {
      const { id: _id, updatedAt, ...body } = item;
      const result = isNew
        ? await api.post(`/api/admin/${config.api}`, body)
        : await api.put(`/api/admin/${config.api}/${id}`, body);
      setItem(result); setSaved(JSON.stringify(result));
      toast(isNew ? `${config.singular[0].toUpperCase()}${config.singular.slice(1)} créé${config.singular.endsWith('e') ? 'e' : ''}` : 'Modifications enregistrées');
      if (isNew) navigate(`/admin/${config.path}/${result.id}`, { replace: true });
    } catch (err) {
      setErrors(errorsOf(err));
      toast(err.message, 'error');
    } finally { setSaving(false); }
  };

  /* Ctrl/Cmd + S */
  useEffect(() => {
    const onKey = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (dirty && !saving) save(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const leave = async () => {
    if (dirty && !(await confirm({ title: 'Quitter sans enregistrer ?', message: 'Vos modifications seront perdues.', confirmLabel: 'Quitter', danger: true }))) return;
    navigate(`/admin/${config.path}`);
  };

  const remove = async () => {
    if (!(await confirm({ title: 'Supprimer ?', message: `« ${config.title(item)} » sera supprimé définitivement.`, danger: true, confirmLabel: 'Supprimer' }))) return;
    try {
      await api.del(`/api/admin/${config.api}/${id}`);
      toast('Supprimé');
      navigate(`/admin/${config.path}`);
    } catch (err) { toast(err.message, 'error'); }
  };

  if (loadError) {
    return <EmptyState icon="x" title="Élément introuvable" text={loadError.message}
      action={<Link className="abtn abtn--ghost" to={`/admin/${config.path}`}>Retour à la liste</Link>} />;
  }
  if (!item) return <Skeleton rows={10} />;

  const back = (
    <button type="button" className="back-link" onClick={leave}>
      <AIcon name="arrowLeft" size={15} /> {config.label}
    </button>
  );

  return (
    <div className="editor">
      <PageHeader back={back} title={isNew ? `Nouvelle ${config.singular}` : config.title(item)}
        subtitle={!isNew && item.updatedAt ? `Modifié le ${formatDate(item.updatedAt, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : undefined} />

      <div className="editor__layout">
        <div className="editor__main">
          {config.sections.map(section => (
            <Card key={section.title} title={section.title} description={section.description}>
              <FieldGrid fields={section.fields} value={item} onChange={setItem} errors={errors} context={context} />
            </Card>
          ))}
        </div>

        <aside className="editor__side">
          <Card title="Publication">
            <Switch checked={item.published} onChange={v => setItem(i => ({ ...i, published: v }))}
              label={item.published ? 'Visible sur le site' : 'Brouillon'}
              description={item.published ? 'Tout le monde peut le voir.' : 'Seul vous le voyez ici.'} />
            {!isNew && config.publicUrl && item.published && (
              <a className="side-link" href={config.publicUrl(JSON.parse(saved))} target="_blank" rel="noreferrer">
                <AIcon name="external" size={15} /> Voir la page publique
              </a>
            )}
          </Card>
          {config.side && (
            <Card title="Paramètres">
              <FieldGrid fields={config.side} value={item} onChange={setItem} errors={errors} context={context} />
            </Card>
          )}
          {!isNew && (
            <Button variant="danger-ghost" icon="trash" onClick={remove} className="editor__delete">Supprimer</Button>
          )}
        </aside>
      </div>

      <div className={`savebar${dirty || isNew ? ' is-visible' : ''}`}>
        <span className="savebar__text"><span className="savebar__dot" /> {isNew ? 'Nouvel élément' : 'Modifications non enregistrées'}</span>
        <Button variant="ghost" onClick={() => (isNew ? leave() : setItem(JSON.parse(saved)))}>Annuler</Button>
        <Button loading={saving} onClick={save} icon="check">{isNew ? 'Créer' : 'Enregistrer'}</Button>
      </div>
    </div>
  );
}
