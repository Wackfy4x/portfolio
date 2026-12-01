import { createContext, useContext } from 'react';
import fallback from '../data/portfolio.json';
import defaultPhoto from '../assets/profile.png';

/**
 * Le contenu du site vient de l'API (/api/content), modifiable depuis /admin.
 * Si l'API ne répond pas (dev sans serveur, panne), on retombe sur la copie
 * embarquée dans le build : le site reste toujours affichable.
 */
const ContentContext = createContext(fallback);

export const ContentProvider = ContentContext.Provider;
export const useContent = () => useContext(ContentContext);

export async function fetchContent({ timeout = 2500 } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch('/api/content', { signal: ctrl.signal, cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (err) {
    console.info('[portfolio] API indisponible, contenu embarqué utilisé.', err.message);
    return fallback;
  } finally {
    clearTimeout(timer);
  }
}

export const bundledContent = fallback;

/* ── Helpers partagés ─────────────────────────────────────────────────── */

export function slugify(text = '') {
  return String(text)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

/** Slug stable d'un projet / d'une expérience : champ `slug`, sinon dérivé du titre. */
export const projectSlug = p => p.slug || slugify(p.title);
export const experienceSlug = e => e.slug || slugify(`${e.company}-${e.title}`);

/** Photo de profil : celle envoyée depuis l'admin, sinon la photo embarquée. */
export function profilePhoto(profile) {
  const url = profile?.photo;
  return url && /^(\/|https?:)/.test(url) && !url.startsWith('../') ? url : defaultPhoto;
}

/** « Waffeu Mbe Wilfried Conrad » → nom de famille + deux lignes de prénom. */
export function splitName(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return { surname: '', first: words[0] || '', second: '' };
  if (words.length === 2) return { surname: '', first: words[0], second: words[1] };
  return { surname: words.slice(0, -2).join(' '), first: words.at(-2), second: words.at(-1) };
}

/** Accepte une liste ou un texte multi-lignes (un élément par ligne). */
export function asList(value) {
  if (Array.isArray(value)) return value.filter(v => String(v).trim());
  if (typeof value === 'string') return value.split('\n').map(s => s.trim()).filter(Boolean);
  return [];
}

/** Paragraphes séparés par une ligne vide. */
export const asParagraphs = text => String(text || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
