import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useContent, projectSlug, experienceSlug, asList, asParagraphs } from '../content/ContentContext.jsx';
import { Icon } from '../components/ui/Icons.jsx';
import { TagList } from '../components/ui/index.jsx';
import Gallery from './Gallery.jsx';
import NotFound from './NotFound.jsx';
import './detail.css';

const isGitlab = url => url && url.includes('gitlab.com');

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

export default function ProjectPage() {
  const { slug } = useParams();
  const { projects, experiences = [], profile } = useContent();
  const index = projects.findIndex(p => projectSlug(p) === slug);
  const project = projects[index];

  useEffect(() => {
    if (project) document.title = `${project.title} — ${profile.name}`;
    return () => { document.title = `${profile.name} — ${profile.title}`; };
  }, [project, profile]);

  if (!project) return <NotFound title="Projet introuvable" text="Ce projet n'existe pas ou a été retiré du portfolio." />;

  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];
  const repoUrl = project.links?.github || '';
  const body = asParagraphs(project.details);
  const company = experiences.find(e => experienceSlug(e) === project.experience);

  const facts = [
    { label: 'Période',  value: project.period },
    { label: 'Contexte', value: project.context },
    { label: 'Mon rôle', value: project.role },
    { label: 'Équipe',   value: project.team },
    { label: 'Statut',   value: project.status },
  ].filter(f => f.value);

  return (
    <main className="detail">
      <div className="container">
        <Link to={{ pathname: '/', hash: '#projects' }} className="detail__back">
          <Icon name="chevronLeft" size={16} /> Tous les projets
        </Link>

        <header className="detail__head">
          <p className="detail__eyebrow">
            Projet {String(index + 1).padStart(2, '0')}
            {project.featured && <span className="detail__badge"><Icon name="star" size={12} /> À la une</span>}
          </p>
          <h1 className="detail__title">{project.title}</h1>
          {project.subtitle && <p className="detail__lead">{project.subtitle}</p>}
        </header>

        <Gallery project={project} index={index} />

        <div className="detail__grid">
          <article className="detail__main">
            <div className="detail__block">
              <h2 className="detail__h2">Présentation</h2>
              <p className="detail__text">{project.description}</p>
              {body.map((p, i) => <p key={i} className="detail__text">{p}</p>)}
            </div>
            <ListBlock title="Fonctionnalités clés" items={project.features} />
            <ListBlock title="Défis techniques" items={project.challenges} icon="zap" />
            <ListBlock title="Résultats" items={project.results} icon="trophy" />
          </article>

          <aside className="detail__aside">
            {facts.length > 0 && (
              <dl className="detail__facts">
                {facts.map(f => (
                  <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>
                ))}
              </dl>
            )}

            {company && (
              <div className="detail__card">
                <p className="detail__card-label">Réalisé chez</p>
                <Link to={`/experiences/${experienceSlug(company)}`} className="detail__card-link">
                  {company.company} <Icon name="arrowUpRight" size={16} />
                </Link>
              </div>
            )}

            <div className="detail__card">
              <p className="detail__card-label">Technologies</p>
              <TagList tags={project.tags} />
            </div>

            {(project.links?.demo || repoUrl) && (
              <div className="detail__links">
                {project.links?.demo && (
                  <a href={project.links.demo} className="btn btn-primary" target="_blank" rel="noopener noreferrer">
                    <Icon name="externalLink" size={15} /> Voir le site
                  </a>
                )}
                {repoUrl && (
                  <a href={repoUrl} className="btn btn-outline" target="_blank" rel="noopener noreferrer">
                    <Icon name={isGitlab(repoUrl) ? 'gitlab' : 'github'} size={15} />
                    {isGitlab(repoUrl) ? 'Code sur GitLab' : 'Code sur GitHub'}
                  </a>
                )}
              </div>
            )}
          </aside>
        </div>

        {projects.length > 1 && (
          <nav className="detail__pager" aria-label="Autres projets">
            <Link to={`/projets/${projectSlug(prev)}`} className="detail__pager-link">
              <span><Icon name="chevronLeft" size={14} /> Précédent</span>
              <strong>{prev.title}</strong>
            </Link>
            <Link to={`/projets/${projectSlug(next)}`} className="detail__pager-link detail__pager-link--next">
              <span>Suivant <Icon name="chevronRight" size={14} /></span>
              <strong>{next.title}</strong>
            </Link>
          </nav>
        )}
      </div>
    </main>
  );
}
