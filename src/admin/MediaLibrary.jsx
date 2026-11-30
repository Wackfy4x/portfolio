import { useRef, useState } from 'react';
import { api } from './api.js';
import { AIcon } from './icons.jsx';
import {
  Button, Modal, PageHeader, EmptyState, Skeleton, IconButton, useApi, useToast, useConfirm, formatBytes, formatDate,
} from './ui.jsx';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,application/pdf';

/** Zone de dépôt + bouton d'envoi */
function Uploader({ onUploaded, compact }) {
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const toast = useToast();

  const send = async files => {
    if (!files.length) return;
    setBusy(true);
    try {
      const saved = await api.upload([...files]);
      toast(saved.length > 1 ? `${saved.length} fichiers ajoutés` : 'Fichier ajouté');
      onUploaded(saved);
    } catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className={`dropzone${over ? ' is-over' : ''}${compact ? ' dropzone--compact' : ''}`}
      onDragOver={e => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); send(e.dataTransfer.files); }}>
      <AIcon name="upload" size={22} />
      <p><strong>{busy ? 'Envoi en cours…' : 'Glissez vos fichiers ici'}</strong> ou</p>
      <Button variant="ghost" loading={busy} onClick={() => input.current.click()}>Parcourir</Button>
      <small>PNG, JPEG, WebP, GIF ou PDF — 8 Mo max</small>
      <input ref={input} type="file" accept={ACCEPT} multiple hidden onChange={e => { send(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

const isImage = m => m.mime.startsWith('image/');

function Thumb({ m }) {
  return isImage(m)
    ? <img src={m.url} alt={m.alt} loading="lazy" />
    : <span className="media-card__file"><AIcon name="file" size={30} /><small>PDF</small></span>;
}

/** Fenêtre de choix d'un fichier (utilisée par les champs image) */
export function MediaPicker({ onPick, onClose, accept = 'image', multiple = false }) {
  const { data, loading, setData } = useApi('/api/admin/media');
  const [selected, setSelected] = useState([]);
  const items = (data || []).filter(m => accept === 'any' || isImage(m));

  const toggle = m => {
    if (!multiple) return onPick(m);
    setSelected(s => (s.some(x => x.id === m.id) ? s.filter(x => x.id !== m.id) : [...s, m]));
  };

  return (
    <Modal title="Médiathèque" onClose={onClose} size="lg"
      footer={multiple && <>
        <Button variant="ghost" onClick={onClose}>Annuler</Button>
        <Button disabled={!selected.length} onClick={() => onPick(selected)}>Ajouter {selected.length || ''}</Button>
      </>}>
      <Uploader compact onUploaded={saved => {
        setData(d => [...saved, ...(d || [])]);
        if (!multiple && saved[0]) onPick(saved[0]);
        else setSelected(s => [...s, ...saved]);
      }} />
      {loading ? <Skeleton /> : items.length === 0 ? (
        <EmptyState icon="image" title="Aucun fichier" text="Envoyez une première image ci-dessus." />
      ) : (
        <div className="media-grid media-grid--picker">
          {items.map(m => (
            <button key={m.id} type="button" className={`media-card${selected.some(x => x.id === m.id) ? ' is-selected' : ''}`} onClick={() => toggle(m)}>
              <span className="media-card__thumb"><Thumb m={m} /></span>
              <span className="media-card__name">{m.originalName || m.filename}</span>
              {selected.some(x => x.id === m.id) && <span className="media-card__check"><AIcon name="check" size={14} /></span>}
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

/** Page « Médiathèque » */
export function MediaPage() {
  const { data, loading, setData } = useApi('/api/admin/media');
  const [open, setOpen] = useState(null);
  const [filter, setFilter] = useState('all');
  const toast = useToast();
  const confirm = useConfirm();

  const items = (data || []).filter(m => filter === 'all' || (filter === 'image' ? isImage(m) : !isImage(m)));
  const total = (data || []).reduce((s, m) => s + m.size, 0);

  const copy = async m => {
    await navigator.clipboard?.writeText(location.origin + m.url).catch(() => {});
    toast('Lien copié');
  };
  const remove = async m => {
    if (!(await confirm({ title: 'Supprimer le fichier ?', message: `« ${m.originalName || m.filename} » sera supprimé définitivement. Les pages qui l'utilisent n'afficheront plus l'image.`, danger: true, confirmLabel: 'Supprimer' }))) return;
    try {
      await api.del(`/api/admin/media/${m.id}`);
      setData(d => d.filter(x => x.id !== m.id));
      setOpen(null);
      toast('Fichier supprimé');
    } catch (err) { toast(err.message, 'error'); }
  };
  const saveAlt = async (m, alt) => {
    try {
      const updated = await api.patch(`/api/admin/media/${m.id}`, { alt });
      setData(d => d.map(x => (x.id === m.id ? updated : x)));
      setOpen(updated);
      toast('Description enregistrée');
    } catch (err) { toast(err.message, 'error'); }
  };

  return (
    <>
      <PageHeader title="Médiathèque" subtitle={data ? `${data.length} fichier(s) · ${formatBytes(total)}` : 'Images et documents du site'} />
      <Uploader onUploaded={saved => setData(d => [...saved, ...(d || [])])} />
      <div className="toolbar">
        <div className="segmented">
          {[['all', 'Tout'], ['image', 'Images'], ['doc', 'Documents']].map(([k, l]) => (
            <button key={k} className={filter === k ? 'is-active' : ''} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
      </div>
      {loading ? <Skeleton rows={6} /> : items.length === 0 ? (
        <EmptyState icon="image" title="Aucun fichier" text="Les images envoyées apparaîtront ici." />
      ) : (
        <div className="media-grid">
          {items.map(m => (
            <button key={m.id} type="button" className="media-card" onClick={() => setOpen(m)}>
              <span className="media-card__thumb"><Thumb m={m} /></span>
              <span className="media-card__name">{m.originalName || m.filename}</span>
              <span className="media-card__meta">{formatBytes(m.size)}</span>
            </button>
          ))}
        </div>
      )}

      {open && (
        <Modal title={open.originalName || open.filename} onClose={() => setOpen(null)} size="lg"
          footer={<>
            <Button variant="danger-ghost" icon="trash" onClick={() => remove(open)}>Supprimer</Button>
            <span style={{ flex: 1 }} />
            <Button variant="ghost" icon="copy" onClick={() => copy(open)}>Copier le lien</Button>
            <a className="abtn abtn--primary" href={open.url} target="_blank" rel="noreferrer"><AIcon name="external" size={16} /><span>Ouvrir</span></a>
          </>}>
          <div className="media-detail">
            <div className="media-detail__preview"><Thumb m={open} /></div>
            <dl className="media-detail__meta">
              <dt>Type</dt><dd>{open.mime}</dd>
              <dt>Taille</dt><dd>{formatBytes(open.size)}</dd>
              <dt>Ajouté le</dt><dd>{formatDate(open.createdAt)}</dd>
              <dt>Adresse</dt><dd><code>{open.url}</code> <IconButton icon="copy" label="Copier" onClick={() => copy(open)} /></dd>
            </dl>
            <AltEditor media={open} onSave={saveAlt} />
          </div>
        </Modal>
      )}
    </>
  );
}

function AltEditor({ media, onSave }) {
  const [alt, setAlt] = useState(media.alt || '');
  return (
    <form className="media-detail__alt" onSubmit={e => { e.preventDefault(); onSave(media, alt); }}>
      <label className="field__label" htmlFor="alt">Description (texte alternatif)</label>
      <div className="inline-form">
        <input id="alt" className="input" value={alt} onChange={e => setAlt(e.target.value)} placeholder="Ex. : capture de l'écran d'accueil" />
        <Button type="submit" variant="ghost" disabled={alt === (media.alt || '')}>Enregistrer</Button>
      </div>
    </form>
  );
}
