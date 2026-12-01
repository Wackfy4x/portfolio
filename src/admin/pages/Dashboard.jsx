import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { AIcon } from '../icons.jsx';
import { COLLECTIONS } from '../schema.js';
import { Badge, Card, EmptyState, PageHeader, Skeleton, Switch, useApi, useToast, timeAgo, formatBytes } from '../ui.jsx';

const ACTIONS = { create: 'Ajout', update: 'Modification', delete: 'Suppression', reorder: 'Réorganisation', import: 'Import' };
const ENTITY_LABELS = {
  ...Object.fromEntries(Object.entries(COLLECTIONS).map(([k, c]) => [k, c.label])),
  profile: 'Profil', settings: 'Pages du site', media: 'Médiathèque', content: 'Contenu',
};

function greeting() {
  const h = new Date().getHours();
  return h < 5 || h >= 18 ? 'Bonsoir' : 'Bonjour';
}

export default function Dashboard({ user }) {
  const { data, loading, setData } = useApi('/api/admin/dashboard');
  const toast = useToast();

  const toggleAvailable = async value => {
    const profile = { ...data.profile, available: value };
    setData(d => ({ ...d, profile }));
    try {
      const { avatar, ...body } = profile;
      await api.put('/api/admin/profile', body);
      toast(value ? 'Statut : en recherche' : 'Statut : en poste');
    } catch (err) {
      toast(err.message, 'error');
      setData(d => ({ ...d, profile: { ...profile, available: !value } }));
    }
  };

  if (loading && !data) return <><PageHeader title="Tableau de bord" /><Skeleton rows={8} /></>;
  if (!data) return null;

  const firstName = (user?.name && user.name !== 'Administrateur' ? user.name : data.profile?.name || '').split(' ').slice(-2, -1)[0] || '';
  const stats = [
    { key: 'projects', to: '/admin/projets' },
    { key: 'experiences', to: '/admin/experiences' },
    { key: 'certifications', to: '/admin/certifications' },
    { key: 'skills', path: 'skills', to: '/admin/competences' },
  ];

  return (
    <>
      <PageHeader title={`${greeting()}${firstName ? ` ${firstName}` : ''} 👋`} subtitle="Voici l'état de votre portfolio."
        actions={<a className="abtn abtn--ghost" href="/" target="_blank" rel="noreferrer"><AIcon name="external" size={16} /><span>Voir le site</span></a>} />

      <div className="dash-grid">
        <Card className="status-card" title="Recherche d'emploi" actions={<Link className="link" to="/admin/recherche">Modifier</Link>}>
          <Switch checked={data.profile?.available} onChange={toggleAvailable}
            label={data.profile?.available ? 'En recherche active' : 'Pas en recherche'}
            description={data.profile?.available ? 'Le badge « Ouvert aux opportunités » est affiché.' : 'Le site indique « En poste ».'} />
          {data.profile?.seekingRole && (
            <p className="status-card__role"><AIcon name="target" size={15} /> {data.profile.seekingRole}</p>
          )}
        </Card>

        <Card className="messages-card" title="Messages" actions={<Link className="link" to="/admin/messages">Tout voir</Link>}>
          <p className="big-number">{data.messages.unread}<span> non lu{data.messages.unread > 1 ? 's' : ''}</span></p>
          {data.recentMessages.length === 0 ? <p className="muted">Aucun message pour l'instant.</p> : (
            <ul className="mini-list">
              {data.recentMessages.slice(0, 3).map(m => (
                <li key={m.id}>
                  <Link to={`/admin/messages?id=${m.id}`}>
                    {!m.read && <span className="dot" />}
                    <strong>{m.name}</strong>
                    <span>{m.subject || 'Sans objet'}</span>
                    <time>{timeAgo(m.created_at)}</time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="stat-grid">
        {stats.map(s => {
          const c = data.counts[s.path || s.key];
          const conf = COLLECTIONS[s.key];
          return (
            <Link key={s.key} to={s.to} className="stat">
              <span className="stat__icon"><AIcon name={conf.icon} size={20} /></span>
              <span className="stat__value">{c.total}</span>
              <span className="stat__label">{conf.label}</span>
              {c.drafts > 0 && <Badge tone="warning">{c.drafts} brouillon{c.drafts > 1 ? 's' : ''}</Badge>}
            </Link>
          );
        })}
        <Link to="/admin/medias" className="stat">
          <span className="stat__icon"><AIcon name="image" size={20} /></span>
          <span className="stat__value">{data.media.total}</span>
          <span className="stat__label">Fichiers · {formatBytes(data.media.bytes)}</span>
        </Link>
      </div>

      <div className="dash-grid">
        <Card title="Raccourcis">
          <div className="shortcuts">
            <Link to="/admin/projets/nouveau"><AIcon name="rocket" /> Ajouter un projet</Link>
            <Link to="/admin/experiences/nouveau"><AIcon name="briefcase" /> Ajouter une expérience</Link>
            <Link to="/admin/certifications/nouveau"><AIcon name="award" /> Ajouter une certification</Link>
            <Link to="/admin/profil"><AIcon name="user" /> Changer ma photo</Link>
          </div>
        </Card>

        <Card title="Activité récente">
          {data.activity.length === 0 ? (
            <EmptyState icon="activity" title="Rien pour l'instant" text="Vos modifications apparaîtront ici." />
          ) : (
            <ol className="timeline-list">
              {data.activity.map(a => (
                <li key={a.id}>
                  <span className={`timeline-list__dot timeline-list__dot--${a.action}`} />
                  <div>
                    <p><strong>{ACTIONS[a.action] || a.action}</strong> · {ENTITY_LABELS[a.entity] || a.entity}</p>
                    <p className="muted">{a.label}</p>
                  </div>
                  <time>{timeAgo(a.created_at)}</time>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </>
  );
}
