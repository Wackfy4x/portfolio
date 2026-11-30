import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { AIcon } from '../icons.jsx';
import { Button, EmptyState, IconButton, PageHeader, Skeleton, useApi, useConfirm, useToast, timeAgo } from '../ui.jsx';

export default function Messages({ onUnreadChange }) {
  const [params, setParams] = useSearchParams();
  const box = params.get('box') === 'archived' ? 'archived' : 'inbox';
  const { data, loading, setData } = useApi(`/api/admin/messages?box=${box}`);
  const selectedId = Number(params.get('id')) || null;
  const selected = data?.find(m => m.id === selectedId) || null;
  const toast = useToast();
  const confirm = useConfirm();

  const select = id => setParams(p => { const n = new URLSearchParams(p); if (id) n.set('id', id); else n.delete('id'); return n; });

  const update = async (m, changes) => {
    try {
      const updated = await api.patch(`/api/admin/messages/${m.id}`, changes);
      setData(d => d.map(x => (x.id === m.id ? updated : x)));
      onUnreadChange?.();
      return updated;
    } catch (err) { toast(err.message, 'error'); }
  };

  /* Ouvrir un message le marque comme lu */
  useEffect(() => {
    if (selected && !selected.read) update(selected, { read: true });
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const archive = async m => {
    await update(m, { archived: !m.archived });
    setData(d => d.filter(x => x.id !== m.id));
    select(null);
    toast(m.archived ? 'Message restauré' : 'Message archivé');
  };

  const remove = async m => {
    if (!(await confirm({ title: 'Supprimer le message ?', message: `Le message de ${m.name} sera supprimé définitivement.`, danger: true, confirmLabel: 'Supprimer' }))) return;
    try {
      await api.del(`/api/admin/messages/${m.id}`);
      setData(d => d.filter(x => x.id !== m.id));
      select(null);
      onUnreadChange?.();
      toast('Message supprimé');
    } catch (err) { toast(err.message, 'error'); }
  };

  const reply = m => {
    const subject = m.subject ? `Re: ${m.subject}` : 'Re: votre message';
    const quote = m.body.split('\n').map(l => `> ${l}`).join('\n');
    return `mailto:${m.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(`\n\n${quote}`)}`;
  };

  return (
    <>
      <PageHeader title="Messages" subtitle="Les messages envoyés depuis le formulaire de contact du site." />
      <div className="tabs tabs--inline">
        <button className={box === 'inbox' ? 'is-active' : ''} onClick={() => setParams({})}>
          <AIcon name="inbox" size={15} /> Boîte de réception
        </button>
        <button className={box === 'archived' ? 'is-active' : ''} onClick={() => setParams({ box: 'archived' })}>
          <AIcon name="archive" size={15} /> Archives
        </button>
      </div>

      {loading && !data ? <Skeleton rows={6} /> : !data?.length ? (
        <EmptyState icon="mail" title={box === 'inbox' ? 'Aucun message' : 'Aucun message archivé'}
          text={box === 'inbox' ? 'Les messages du formulaire de contact arriveront ici.' : undefined} />
      ) : (
        <div className={`inbox${selected ? ' has-selection' : ''}`}>
          <ul className="inbox__list">
            {data.map(m => (
              <li key={m.id}>
                <button className={`inbox__item${m.id === selectedId ? ' is-active' : ''}${m.read ? '' : ' is-unread'}`} onClick={() => select(m.id)}>
                  <span className="inbox__avatar">{m.name.slice(0, 1).toUpperCase()}</span>
                  <span className="inbox__text">
                    <span className="inbox__top"><strong>{m.name}</strong><time>{timeAgo(m.createdAt)}</time></span>
                    <span className="inbox__subject">{m.subject || 'Sans objet'}</span>
                    <span className="inbox__preview">{m.body.slice(0, 90)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <article className="inbox__reader">
            {!selected ? (
              <EmptyState icon="mail" title="Sélectionnez un message" />
            ) : (
              <>
                <header className="reader__head">
                  <button className="back-link inbox__back" onClick={() => select(null)}><AIcon name="arrowLeft" size={15} /> Messages</button>
                  <h2>{selected.subject || 'Sans objet'}</h2>
                  <p className="reader__from">
                    <strong>{selected.name}</strong> &lt;<a href={`mailto:${selected.email}`}>{selected.email}</a>&gt;
                    <time>{new Date(selected.createdAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</time>
                  </p>
                  <div className="reader__actions">
                    <a className="abtn abtn--primary abtn--sm" href={reply(selected)}><AIcon name="reply" size={15} /><span>Répondre</span></a>
                    <Button variant="ghost" className="abtn--sm" icon="archive" onClick={() => archive(selected)}>{selected.archived ? 'Restaurer' : 'Archiver'}</Button>
                    <IconButton icon="mail" label="Marquer comme non lu" onClick={() => update(selected, { read: false }).then(() => select(null))} />
                    <IconButton icon="trash" label="Supprimer" variant="danger" onClick={() => remove(selected)} />
                  </div>
                </header>
                <div className="reader__body">{selected.body}</div>
              </>
            )}
          </article>
        </div>
      )}
    </>
  );
}
