import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { AIcon } from '../icons.jsx';
import {
  Badge, Button, EmptyState, IconButton, PageHeader, Skeleton, useApi, useConfirm, useToast, timeAgo,
} from '../ui.jsx';

export default function CollectionList({ config }) {
  const { data, loading, error, setData, reload } = useApi(`/api/admin/${config.api}`);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const items = useMemo(() => (data || []).filter(it => {
    if (status === 'published' && !it.published) return false;
    if (status === 'draft' && it.published) return false;
    return !q || config.search(it).toLowerCase().includes(q.toLowerCase());
  }), [data, q, status, config]);

  const filtering = q || status !== 'all';
  const drafts = (data || []).filter(it => !it.published).length;

  const patch = async (item, changes, message) => {
    setData(d => d.map(x => (x.id === item.id ? { ...x, ...changes } : x)));
    try {
      await api.patch(`/api/admin/${config.api}/${item.id}`, changes);
      toast(message);
    } catch (err) { toast(err.message, 'error'); reload(); }
  };

  const move = async (index, dir) => {
    const list = [...data];
    [list[index], list[index + dir]] = [list[index + dir], list[index]];
    setData(list);
    try { await api.post(`/api/admin/${config.api}/reorder`, { ids: list.map(x => x.id) }); }
    catch (err) { toast(err.message, 'error'); reload(); }
  };

  const duplicate = async item => {
    try {
      const copy = await api.post(`/api/admin/${config.api}/${item.id}/duplicate`);
      toast('Copie créée (brouillon)');
      navigate(`/admin/${config.path}/${copy.id}`);
    } catch (err) { toast(err.message, 'error'); }
  };

  const remove = async item => {
    const ok = await confirm({
      title: `Supprimer cette ${config.singular} ?`,
      message: `« ${config.title(item)} » sera supprimé${config.singular.endsWith('e') ? 'e' : ''} définitivement du site.`,
      danger: true, confirmLabel: 'Supprimer',
    });
    if (!ok) return;
    try {
      await api.del(`/api/admin/${config.api}/${item.id}`);
      setData(d => d.filter(x => x.id !== item.id));
      toast('Supprimé');
    } catch (err) { toast(err.message, 'error'); }
  };

  const renderRow = item => {
    const index = data.indexOf(item);
    const thumb = config.thumb?.(item);
    const emoji = config.emoji?.(item);
    const badges = (config.badges?.(item) || []).filter(Boolean);
    return (
      <li key={item.id} className={`row${item.published ? '' : ' row--draft'}`}>
        {!filtering && (
          <div className="row__order">
            <IconButton icon="arrowUp" label="Monter" disabled={index === 0} onClick={() => move(index, -1)} />
            <IconButton icon="arrowDown" label="Descendre" disabled={index === data.length - 1} onClick={() => move(index, 1)} />
          </div>
        )}
        {!config.compact && (
          <span className="row__thumb">
            {thumb ? <img src={thumb} alt="" /> : emoji ? <span>{emoji}</span> : <AIcon name={config.icon} size={20} />}
          </span>
        )}
        {config.compact && emoji && <span className="row__emoji">{emoji}</span>}
        <Link to={`/admin/${config.path}/${item.id}`} className="row__main">
          <span className="row__title">{config.title(item)}</span>
          {config.subtitle?.(item) && <span className="row__subtitle">{config.subtitle(item)}</span>}
        </Link>
        <div className="row__badges">
          {!item.published && <Badge tone="warning">Brouillon</Badge>}
          {badges.map(([text, tone]) => <Badge key={text} tone={tone}>{text}</Badge>)}
        </div>
        {item.updatedAt && <span className="row__date" title={new Date(item.updatedAt).toLocaleString('fr-FR')}>{timeAgo(item.updatedAt)}</span>}
        <div className="row__actions">
          <IconButton icon={item.published ? 'eye' : 'eyeOff'} label={item.published ? 'Masquer du site' : 'Publier'}
            onClick={() => patch(item, { published: !item.published }, item.published ? 'Masqué du site' : 'Publié sur le site')} />
          {config.publicUrl && item.published && (
            <a className="icon-btn" href={config.publicUrl(item)} target="_blank" rel="noreferrer" title="Voir sur le site" aria-label="Voir sur le site">
              <AIcon name="external" size={16} />
            </a>
          )}
          <IconButton icon="copy" label="Dupliquer" onClick={() => duplicate(item)} />
          <IconButton icon="trash" label="Supprimer" variant="danger" onClick={() => remove(item)} />
        </div>
      </li>
    );
  };

  const groups = config.groupBy && !filtering
    ? Object.entries(items.reduce((acc, it) => { (acc[config.groupBy(it)] ||= []).push(it); return acc; }, {}))
    : null;

  return (
    <>
      <PageHeader title={config.label} subtitle={config.description}
        actions={<Button icon="plus" onClick={() => navigate(`/admin/${config.path}/nouveau`)}>Ajouter</Button>} />

      <div className="toolbar">
        <div className="search">
          <AIcon name="search" size={16} />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder={`Rechercher dans les ${config.label.toLowerCase()}…`} aria-label="Rechercher" />
        </div>
        <div className="segmented">
          {[['all', `Tout (${data?.length ?? 0})`], ['published', 'Publiés'], ['draft', `Brouillons${drafts ? ` (${drafts})` : ''}`]].map(([k, l]) => (
            <button key={k} className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>{l}</button>
          ))}
        </div>
      </div>

      {loading && !data ? <Skeleton rows={6} /> : error ? (
        <EmptyState icon="x" title="Chargement impossible" text={error.message} action={<Button variant="ghost" onClick={reload}>Réessayer</Button>} />
      ) : items.length === 0 ? (
        filtering
          ? <EmptyState icon="search" title="Aucun résultat" text="Essayez un autre mot-clé ou filtre." />
          : <EmptyState icon={config.icon} title={`Aucune ${config.singular} pour l'instant`}
              action={<Button icon="plus" onClick={() => navigate(`/admin/${config.path}/nouveau`)}>Ajouter</Button>} />
      ) : groups ? (
        groups.map(([name, list]) => (
          <section key={name} className="group">
            <h2 className="group__title">{name} <span>{list.length}</span></h2>
            <ul className="rows-list">{list.map(renderRow)}</ul>
          </section>
        ))
      ) : (
        <ul className="rows-list">{items.map(renderRow)}</ul>
      )}
      {filtering && items.length > 0 && <p className="muted-note">Videz la recherche pour réordonner les éléments.</p>}
    </>
  );
}
