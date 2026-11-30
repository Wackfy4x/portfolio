import { useRef, useState } from 'react';
import { api } from './api.js';

/* ── Accès par chemin « profile.social.github » ── */
export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function setPath(obj, path, value) {
  const [key, ...rest] = path.split('.');
  const base = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  base[key] = rest.length ? setPath(base[key], rest.join('.'), value) : value;
  return base;
}

const nextId = list => list.reduce((m, it) => Math.max(m, Number(it?.id) || 0), 0) + 1;

/* ── Champ générique ── */
export function Field({ field, value, onChange, content }) {
  const id = useRef(`f-${Math.random().toString(36).slice(2, 9)}`).current;
  const { type, label, hint } = field;

  if (type === 'group') {
    return (
      <fieldset className="adm-group">
        {field.title && <legend>{field.title}</legend>}
        <Fields fields={field.fields} value={value || {}} onChange={onChange} content={content} />
      </fieldset>
    );
  }
  if (type === 'list') return <ListField field={field} value={value || []} onChange={onChange} content={content} />;

  if (type === 'bool') {
    return (
      <div className={`adm-field adm-field--bool${field.half ? ' adm-field--half' : ''}`}>
        <label className="adm-switch">
          <input type="checkbox" checked={Boolean(value)} onChange={e => onChange(e.target.checked)} />
          <span className="adm-switch__track"><span /></span>
          <span className="adm-switch__label">{label}</span>
        </label>
        {hint && <p className="adm-hint">{hint}</p>}
      </div>
    );
  }

  return (
    <div className={`adm-field${field.half ? ' adm-field--half' : ''}`}>
      {label && <label htmlFor={id} className="adm-label">{label}{field.required && <span aria-hidden="true"> *</span>}</label>}
      <Control id={id} field={field} value={value} onChange={onChange} content={content} />
      {hint && <p className="adm-hint">{hint}</p>}
    </div>
  );
}

export function Fields({ fields, value, onChange, content }) {
  return (
    <div className="adm-fields">
      {fields.map(f => (
        <Field
          key={f.key || f.path}
          field={f}
          value={value?.[f.key]}
          onChange={v => onChange({ ...value, [f.key]: v })}
          content={content}
        />
      ))}
    </div>
  );
}

function Control({ id, field, value, onChange, content }) {
  switch (field.type) {
    case 'textarea':
      return <textarea id={id} className="adm-input" rows={field.rows || 4} value={value ?? ''} placeholder={field.placeholder} onChange={e => onChange(e.target.value)} />;
    case 'number':
      return <input id={id} className="adm-input" type="number" min={field.min} max={field.max} value={value ?? ''} onChange={e => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'select':
      return (
        <select id={id} className="adm-input" value={value ?? ''} onChange={e => onChange(e.target.value)}>
          {field.options(content).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    case 'tags':
      return <TagsInput id={id} value={value || []} onChange={onChange} />;
    case 'lines':
      return (
        <textarea id={id} className="adm-input" rows={Math.max(3, (value || []).length + 1)}
          placeholder="Une entrée par ligne"
          value={(value || []).join('\n')}
          onChange={e => onChange(e.target.value.split('\n'))}
          onBlur={() => onChange((value || []).map(s => s.trim()).filter(Boolean))} />
      );
    case 'paragraphs':
      return <ParagraphsInput value={value || []} onChange={onChange} />;
    case 'image':
      return <UploadInput id={id} value={value || ''} onChange={onChange} accept="image/png,image/jpeg,image/webp,image/gif" preview />;
    case 'file':
      return <UploadInput id={id} value={value || ''} onChange={onChange} accept="application/pdf,image/*" />;
    case 'images':
      return <ImagesInput value={value || []} onChange={onChange} />;
    default:
      return (
        <div className={field.prefix ? 'adm-prefixed' : undefined}>
          {field.prefix && <span className="adm-prefix">{field.prefix}</span>}
          <input id={id} className="adm-input" type={field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'}
            value={value ?? ''} placeholder={field.placeholder} onChange={e => onChange(e.target.value)} />
        </div>
      );
  }
}

/* ── Mots-clés : Entrée ou virgule pour ajouter ── */
function TagsInput({ id, value, onChange }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const parts = draft.split(',').map(s => s.trim()).filter(Boolean).filter(t => !value.includes(t));
    if (parts.length) onChange([...value, ...parts]);
    setDraft('');
  };
  return (
    <div className="adm-tags">
      {value.map((t, i) => (
        <span key={`${t}-${i}`} className="adm-tag">
          {t}
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Retirer ${t}`}>×</button>
        </span>
      ))}
      <input id={id} className="adm-tags__input" value={draft} placeholder="Ajouter…"
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); }
          if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={add} />
    </div>
  );
}

function ParagraphsInput({ value, onChange }) {
  return (
    <div className="adm-paragraphs">
      {value.map((p, i) => (
        <div key={i} className="adm-paragraph">
          <textarea className="adm-input" rows={4} value={p} onChange={e => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" className="adm-icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))} title="Supprimer ce paragraphe">✕</button>
        </div>
      ))}
      <button type="button" className="adm-btn adm-btn--ghost" onClick={() => onChange([...value, ''])}>+ Ajouter un paragraphe</button>
    </div>
  );
}

/* ── Envoi de fichier (image / PDF) ── */
function useUpload(onDone) {
  const [state, setState] = useState({ busy: false, error: '' });
  const upload = async file => {
    if (!file) return;
    setState({ busy: true, error: '' });
    try {
      onDone(await api.upload(file));
      setState({ busy: false, error: '' });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  };
  return [state, upload];
}

function UploadInput({ id, value, onChange, accept, preview }) {
  const [{ busy, error }, upload] = useUpload(onChange);
  return (
    <div className="adm-upload">
      {preview && (
        <div className="adm-upload__preview">
          {value ? <img src={value} alt="" /> : <span>Aucune image</span>}
        </div>
      )}
      <div className="adm-upload__controls">
        <input id={id} className="adm-input" type="text" value={value} placeholder="https://… ou envoyez un fichier"
          onChange={e => onChange(e.target.value)} />
        <div className="adm-upload__row">
          <label className="adm-btn adm-btn--ghost">
            {busy ? 'Envoi…' : 'Choisir un fichier'}
            <input type="file" accept={accept} hidden disabled={busy} onChange={e => { upload(e.target.files[0]); e.target.value = ''; }} />
          </label>
          {value && <a href={value} target="_blank" rel="noreferrer" className="adm-link">Ouvrir</a>}
          {value && <button type="button" className="adm-link adm-link--danger" onClick={() => onChange('')}>Retirer</button>}
        </div>
        {error && <p className="adm-error">{error}</p>}
      </div>
    </div>
  );
}

function ImagesInput({ value, onChange }) {
  const [{ busy, error }, upload] = useUpload(url => onChange([...value, url]));
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="adm-images">
      {value.map((src, i) => (
        <figure key={`${src}-${i}`} className="adm-images__item">
          <img src={src} alt="" />
          <figcaption>
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} title="Avancer">←</button>
            <button type="button" disabled={i === value.length - 1} onClick={() => move(i, 1)} title="Reculer">→</button>
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} title="Supprimer">✕</button>
          </figcaption>
        </figure>
      ))}
      <label className="adm-images__add">
        {busy ? 'Envoi…' : '+ Ajouter'}
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden disabled={busy}
          onChange={e => { upload(e.target.files[0]); e.target.value = ''; }} />
      </label>
      {error && <p className="adm-error">{error}</p>}
    </div>
  );
}

/* ── Liste d'objets (projets, expériences…) ── */
function ListField({ field, value, onChange, content }) {
  const [open, setOpen] = useState(null);

  const update = (i, item) => onChange(value.map((x, j) => (j === i ? item : x)));
  const remove = i => {
    const title = field.itemTitle?.(value[i]) || 'cet élément';
    if (window.confirm(`Supprimer « ${title} » ?`)) { onChange(value.filter((_, j) => j !== i)); setOpen(null); }
  };
  const move = (i, d) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
    if (open === i) setOpen(i + d);
  };
  const add = () => {
    const base = field.newItem ? field.newItem() : Object.fromEntries(field.fields.map(f => [f.key, f.type === 'tags' || f.type === 'lines' ? [] : f.type === 'bool' ? false : '']));
    onChange([...value, { id: nextId(value), ...base }]);
    setOpen(value.length);
  };

  return (
    <div className="adm-list">
      {field.label && <p className="adm-label">{field.label}</p>}
      <ol className="adm-list__items">
        {value.map((item, i) => (
          <li key={item.id ?? i} className={`adm-item${open === i ? ' is-open' : ''}`}>
            <div className="adm-item__head">
              <button type="button" className="adm-item__toggle" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
                <span className="adm-item__chevron">›</span>
                <span className="adm-item__title">{field.itemTitle?.(item) || `Élément ${i + 1}`}</span>
              </button>
              <div className="adm-item__actions">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} title="Monter">↑</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} title="Descendre">↓</button>
                <button type="button" onClick={() => remove(i)} title="Supprimer" className="danger">✕</button>
              </div>
            </div>
            {open === i && (
              <div className="adm-item__body">
                <Fields fields={field.fields} value={item} onChange={v => update(i, v)} content={content} />
              </div>
            )}
          </li>
        ))}
      </ol>
      <button type="button" className="adm-btn adm-btn--ghost" onClick={add}>+ {field.addLabel || 'Ajouter'}</button>
    </div>
  );
}
