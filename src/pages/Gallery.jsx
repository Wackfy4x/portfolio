import { useState } from 'react';
import { Icon } from '../components/ui/Icons.jsx';
import ProjectCover from '../components/sections/ProjectCover.jsx';

/* Galerie d'images d'un projet — couverture générée s'il n'y a pas d'image */
export default function Gallery({ project, index }) {
  const images = [project.image, ...(project.images || [])].filter(Boolean)
    .filter((src, i, all) => all.indexOf(src) === i);
  const [active, setActive] = useState(0);
  const total = images.length;

  if (!total) {
    return <div className="gallery gallery--cover"><ProjectCover project={project} index={index} size="lg" /></div>;
  }

  return (
    <div className="gallery">
      <div className="gallery__main">
        <img src={images[active]} alt={`${project.title} — capture ${active + 1}`} className="gallery__img" />
        {total > 1 && (
          <>
            <button className="gallery__arrow gallery__arrow--left" aria-label="Image précédente"
              onClick={() => setActive(i => (i - 1 + total) % total)}>
              <Icon name="chevronLeft" size={20} />
            </button>
            <button className="gallery__arrow gallery__arrow--right" aria-label="Image suivante"
              onClick={() => setActive(i => (i + 1) % total)}>
              <Icon name="chevronRight" size={20} />
            </button>
            <div className="gallery__counter">{active + 1} / {total}</div>
          </>
        )}
      </div>
      {total > 1 && (
        <div className="gallery__thumbs">
          {images.map((src, i) => (
            <button key={src} className={`gallery__thumb${i === active ? ' is-active' : ''}`}
              onClick={() => setActive(i)} aria-label={`Afficher la capture ${i + 1}`}>
              <img src={src} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
