import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useContent, projectSlug, experienceSlug, asList, asParagraphs } from '../content/ContentContext.jsx';
import { Icon } from '../components/ui/Icons.jsx';
import { TagList } from '../components/ui/index.jsx';
import NotFound from './NotFound.jsx';
import CompanyLogo from '../components/ui/CompanyLogo.jsx';
import './detail.css';

function ListBlock({ title, items, icon = 'checkCircle' }) {
  const list = asList(items);
  if (!list.length) return null;
  return (
    <div className="detail__block">
      <h2 className="detail__h2">{title}</h2>
      <ul className="detail__list">
        {list.map((item, i) => (
          <li key={i}><Icon name={icon} size={18} /> <span>{item}</span></li>
        ))}
      </ul>
    </div>
  );
}

export default function ExperiencePage() {
  const { slug } = useParams();
  const { experiences, projects, profile } = useContent();
  const exp = experiences.find(e => experienceSlug(e) === slug);

  useEffect(() => {
    if (exp) document.title = `${exp.company} — ${profile.name}`;
    return () => { document.title = `${profile.name} — ${profile.title}`; };
  }, [exp, profile]);

  if (!exp) return <NotFound title="Expérience introuvable" text="Cette expérience n'existe pas ou a été retirée du portfolio." />;

  const info = exp.companyInfo || {};
  const related = projects.filter(p => p.experience === slug);
  const about = asParagraphs(info.description);

  const facts = [
    { label: 'Secteur',      value: info.sector },
    { label: 'Taille',       value: info.size },
    { label: 'Siège',        value: info.location || exp.location },
    { label: 'Fondée en',    value: info.founded },
  ].filter(f => f.value);

  return (
    <main className="detail">
      <div className="container">
        <Link to={{ pathname: '/', hash: '#experience' }} className="detail__back">
          <Icon name="chevronLeft" size={16} /> Tout le parcours
        </Link>

        <header className="detail__head detail__head--company">
          <CompanyLogo exp={exp} size={88} />
          <div>
            <p className="detail__eyebrow">
              {exp.type}
              {exp.current && <span className="detail__badge">En cours</span>}
            </p>
            <h1 className="detail__title">{exp.title}</h1>
            <p className="detail__company">{exp.company}</p>
            <p className="detail__meta">
              <span><Icon name="calendar" size={14} /> {exp.period}</span>
              {exp.location && <span><Icon name="mapPin" size={14} /> {exp.location}</span>}
            </p>
          </div>
        </header>

        <div className="detail__grid">
          <article className="detail__main">
            <div className="detail__block">
              <h2 className="detail__h2">Le poste</h2>
              <p className="detail__text">{exp.description}</p>
            </div>
            <ListBlock title="Missions" items={exp.missions} icon="briefcase" />
            <ListBlock title="Réalisations" items={exp.achievements} icon="trophy" />

            {related.length > 0 && (
              <div className="detail__block">
                <h2 className="detail__h2">Projets réalisés</h2>
                <ul className="detail__projects">
                  {related.map(p => (
                    <li key={p.id}>
                      <Link to={`/projets/${projectSlug(p)}`} className="detail__project">
                        <span>
                          <strong>{p.title}</strong>
                          <small>{p.tags.slice(0, 3).join(' · ')}</small>
                        </span>
                        <Icon name="arrowUpRight" size={20} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>

          <aside className="detail__aside">
            <div className="detail__card detail__card--company">
              <p className="detail__card-label">L'entreprise</p>
              <h2 className="detail__card-title">{exp.company}</h2>
              {about.map((p, i) => <p key={i} className="detail__card-text">{p}</p>)}
              {facts.length > 0 && (
                <dl className="detail__facts detail__facts--compact">
                  {facts.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
                </dl>
              )}
              {(info.website || info.linkedin) && (
                <div className="detail__links">
                  {info.website && (
                    <a href={info.website} className="btn btn-outline" target="_blank" rel="noopener noreferrer">
                      <Icon name="globe" size={15} /> Site web
                    </a>
                  )}
                  {info.linkedin && (
                    <a href={info.linkedin} className="btn btn-outline" target="_blank" rel="noopener noreferrer">
                      <Icon name="linkedin" size={15} /> LinkedIn
                    </a>
                  )}
                </div>
              )}
            </div>

            {exp.tags?.length > 0 && (
              <div className="detail__card">
                <p className="detail__card-label">Technologies</p>
                <TagList tags={exp.tags} />
              </div>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
