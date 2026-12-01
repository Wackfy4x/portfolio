import { useId, useState } from 'react';
import { AIcon } from './icons.jsx';
import { IconButton } from './ui.jsx';
import { MediaPicker } from './MediaLibrary.jsx';

/* ── Accès par chemin « social.github » ── */
export function getPath(obj, path) {
  return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}
export function setPath(obj, path, value) {
  const [key, ...rest] = path.split('.');
  const base = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  base[key] = rest.length ? setPath(base[key], rest.join('.'), value) : value;
  return base;
}

/** Affiche une liste de champs (définis dans schema.js) liés à `value` */
export function FieldGrid({ fields, value, onChange, errors = {}, context }) {
  return (
    <div className="fgrid">
      {fields.map(f => (
        <Field key={f.key} field={f} value={getPath(value, f.key)} error={errors[f.key]} context={context}
          onChange={v => onChange(setPath(value, f.key, v))} />
      ))}
    </div>
  );
}

export function Field({ field, value, onChange, error, context }) {
  const id = useId();
  const { type, label, hint, width = 'full' } = field;

  if (type === 'bool') {
    return (
      <div className={`field field--${width}`}>
        <label className="switch">
          <input id={id} type="checkbox" checked={Boolean(value)} onChange={e => onChange(e.target.checked)} />
          <span className="switch__track"><span /></span>
          <span className="switch__text"><strong>{label}</strong>{hint && <small>{hint}</small>}</span>
        </label>
      </div>
    );
  }

  return (
    <div className={`field field--${width}${error ? ' field--error' : ''}`}>
      {label && (
        <label htmlFor={id} className="field__label">
          {label}{field.required && <span className="field__req" aria-hidden="true">*</span>}
        </label>
      )}
      <Control id={id} field={field} value={value} onChange={onChange} context={context} />
      {error ? <p className="field__error">{error}</p> : hint && <p className="field__hint">{hint}</p>}
    </div>
  );
}

function Control({ id, field, value, onChange, context }) {
  switch (field.type) {
    case 'textarea':
      return <textarea id={id} className="input" rows={field.rows || 4} value={value ?? ''} placeholder={field.placeholder}
        maxLength={field.max} onChange={e => onChange(e.target.value)} />;
    case 'number':
      return <input id={id} className="input" type="number" min={field.min} max={field.max} value={value ?? ''}
        onChange={e => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />;
    case 'range':
      return (
        <div className="range">
          <input id={id} type="range" min={field.min ?? 0} max={field.max ?? 100} value={value ?? 0} onChange={e => onChange(Number(e.target.value))} />
          <output>{value ?? 0}%</output>
        </div>
      );
    case 'select': {
      const options = typeof field.options === 'function' ? field.options(context) : field.options;
      return (
        <select id={id} className="input" value={value ?? ''} onChange={e => onChange(e.target.value)}>
          {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    }
    case 'tags': return <TagsInput id={id} value={value || []} onChange={onChange} suggestions={field.suggestions?.(context)} />;
    case 'lines': return <LinesInput value={value || []} onChange={onChange} placeholder={field.placeholder} />;
    case 'paragraphs': return <LinesInput value={value || []} onChange={onChange} multiline addLabel="Ajouter un paragraphe" />;
    case 'image': return <ImageInput value={value || ''} onChange={onChange} accept="image" />;
    case 'file': return <ImageInput value={value || ''} onChange={onChange} accept="any" />;
    case 'images': return <ImagesInput value={value || []} onChange={onChange} />;
    case 'rows': return <RowsInput field={field} value={value || []} onChange={onChange} />;
    default:
      return (
        <div className={field.prefix ? 'input-group' : undefined}>
          {field.prefix && <span className="input-group__prefix">{field.prefix}</span>}
          <input id={id} className="input" type={field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'}
            value={value ?? ''} placeholder={field.placeholder} maxLength={field.max}
            onChange={e => onChange(field.lowercase ? e.target.value.toLowerCase() : e.target.value)} />
        </div>
      );
  }
}

/* ── Mots-clés : Entrée ou virgule pour ajouter ── */
function TagsInput({ id, value, onChange, suggestions = [] }) {
  const [draft, setDraft] = useState('');
  const add = text => {
    const parts = text.split(',').map(s => s.trim()).filter(Boolean).filter(t => !value.includes(t));
    if (parts.length) onChange([...value, ...parts]);
    setDraft('');
  };
  const listId = `${id}-list`;
  return (
    <div className="tags">
      {value.map((t, i) => (
        <span key={`${t}-${i}`} className="tag-chip">
          {t}
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Retirer ${t}`}>
            <AIcon name="x" size={12} />
          </button>
        </span>
      ))}
      <input id={id} className="tags__input" value={draft} placeholder={value.length ? '' : 'Tapez puis Entrée…'}
        list={suggestions.length ? listId : undefined}
        onChange={e => setDraft(e.target.value)}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(draft); }
          if (e.key === 'Backspace' && !draft && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => add(draft)} />
      {suggestions.length > 0 && (
        <datalist id={listId}>{suggestions.filter(s => !value.includes(s)).map(s => <option key={s} value={s} />)}</datalist>
      )}
    </div>
  );
}

/* ── Liste de phrases (missions, fonctionnalités…) ── */
function LinesInput({ value, onChange, multiline, addLabel = 'Ajouter une ligne', placeholder }) {
  const set = (i, v) => onChange(value.map((x, j) => (j === i ? v : x)));
  const move = (i, d) => { const n = [...value]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return (
    <div className="lines">
      {value.map((line, i) => (
        <div key={i} className="lines__row">
          <span className="lines__num">{i + 1}</span>
          {multiline
            ? <textarea className="input" rows={4} value={line} onChange={e => set(i, e.target.value)} />
            : <input className="input" value={line} placeholder={placeholder} onChange={e => set(i, e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onChange([...value.slice(0, i + 1), '', ...value.slice(i + 1)]); } }} />}
          <div className="lines__actions">
            <IconButton icon="arrowUp" label="Monter" disabled={i === 0} onClick={() => move(i, -1)} />
            <IconButton icon="arrowDown" label="Descendre" disabled={i === value.length - 1} onClick={() => move(i, 1)} />
            <IconButton icon="trash" label="Supprimer" variant="danger" onClick={() => onChange(value.filter((_, j) => j !== i))} />
          </div>
        </div>
      ))}
      <button type="button" className="add-row" onClick={() => onChange([...value, ''])}>
        <AIcon name="plus" size={15} /> {addLabel}
      </button>
    </div>
  );
}

/* ── Petites lignes structurées (chiffres clés, infos pratiques) ── */
function RowsInput({ field, value, onChange }) {
  const set = (i, key, v) => onChange(value.map((row, j) => (j === i ? { ...row, [key]: v } : row)));
  return (
    <div className="rows">
      {value.map((row, i) => (
        <div key={i} className="rows__row">
          {field.columns.map(col => (
            <input key={col.key} className="input" placeholder={col.label} value={row[col.key] ?? ''}
              style={{ flex: col.flex || 1 }} aria-label={col.label}
              onChange={e => set(i, col.key, e.target.value)} />
          ))}
          <IconButton icon="trash" label="Supprimer" variant="danger" onClick={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      <button type="button" className="add-row" onClick={() => onChange([...value, Object.fromEntries(field.columns.map(c => [c.key, '']))])}>
        <AIcon name="plus" size={15} /> {field.addLabel || 'Ajouter'}
      </button>
    </div>
  );
}

/* ── Image / fichier : médiathèque ou lien ── */
function ImageInput({ value, onChange, accept }) {
  const [picking, setPicking] = useState(false);
  const isPdf = /\.pdf$/i.test(value);
  return (
    <div className="media-input">
      <button type="button" className="media-input__preview" onClick={() => setPicking(true)}>
        {value && !isPdf ? <img src={value} alt="" /> : <AIcon name={isPdf ? 'file' : 'image'} size={26} />}
      </button>
      <div className="media-input__side">
        <input className="input" value={value} placeholder="https://… ou choisissez dans la médiathèque" onChange={e => onChange(e.target.value)} />
        <div className="media-input__actions">
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setPicking(true)}>
            <AIcon name="image" size={15} /><span>Médiathèque</span>
          </button>
          {value && <a className="link" href={value} target="_blank" rel="noreferrer">Ouvrir</a>}
          {value && <button type="button" className="link link--danger" onClick={() => onChange('')}>Retirer</button>}
        </div>
      </div>
      {picking && <MediaPicker accept={accept} onClose={() => setPicking(false)} onPick={m => { onChange(m.url); setPicking(false); }} />}
    </div>
  );
}

function ImagesInput({ value, onChange }) {
  const [picking, setPicking] = useState(false);
  const move = (i, d) => { const n = [...value]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return (
    <div className="gallery-input">
      {value.map((src, i) => (
        <figure key={`${src}-${i}`} className="gallery-input__item">
          <img src={src} alt="" />
          <figcaption>
            <IconButton icon="arrowLeft" label="Avancer" disabled={i === 0} onClick={() => move(i, -1)} />
            <IconButton icon="trash" label="Retirer" onClick={() => onChange(value.filter((_, j) => j !== i))} />
          </figcaption>
        </figure>
      ))}
      <button type="button" className="gallery-input__add" onClick={() => setPicking(true)}>
        <AIcon name="plus" size={20} /><span>Ajouter</span>
      </button>
      {picking && (
        <MediaPicker accept="image" multiple onClose={() => setPicking(false)}
          onPick={items => { onChange([...value, ...[].concat(items).map(m => m.url)]); setPicking(false); }} />
      )}
    </div>
  );
}
