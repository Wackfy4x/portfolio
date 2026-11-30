/**
 * Description des formulaires de l'admin. Chaque section édite une partie de
 * portfolio.json ; ajouter un champ ici suffit pour qu'il soit modifiable.
 *
 * Types : text, textarea, url, email, number, bool, image, file, images,
 *         tags (liste de mots), lines (une entrée par ligne), paragraphs,
 *         select, group (sous-objet), list (liste d'objets).
 */
import { experienceSlug } from '../content/ContentContext.jsx';

const projectFields = [
  { key: 'title', label: 'Titre', type: 'text', required: true },
  { key: 'slug', label: 'Adresse de la page', type: 'text', prefix: '/projets/', hint: 'Laissé vide, il est créé à partir du titre.' },
  { key: 'subtitle', label: 'Accroche', type: 'text', hint: 'Une phrase sous le titre de la page projet.' },
  { key: 'description', label: 'Résumé', type: 'textarea', hint: 'Affiché en tête de la page projet.' },
  { key: 'details', label: 'Description détaillée', type: 'textarea', rows: 8, hint: 'Séparez les paragraphes par une ligne vide.' },
  { key: 'image', label: 'Image de couverture', type: 'image' },
  { key: 'images', label: 'Captures d\'écran', type: 'images' },
  { key: 'tags', label: 'Technologies', type: 'tags' },
  { key: 'period', label: 'Période', type: 'text', half: true },
  { key: 'status', label: 'Statut', type: 'text', half: true, placeholder: 'En production, terminé…' },
  { key: 'context', label: 'Contexte', type: 'text', half: true, placeholder: 'Hackathon, école, entreprise…' },
  { key: 'role', label: 'Mon rôle', type: 'text', half: true },
  { key: 'team', label: 'Équipe', type: 'text', half: true, placeholder: '4 développeurs' },
  {
    key: 'experience', label: 'Réalisé chez', type: 'select', half: true,
    options: content => [{ value: '', label: '— Aucune entreprise —' },
      ...content.experiences.map(e => ({ value: experienceSlug(e), label: `${e.company} — ${e.title}` }))],
  },
  { key: 'features', label: 'Fonctionnalités clés', type: 'lines' },
  { key: 'challenges', label: 'Défis techniques', type: 'lines' },
  { key: 'results', label: 'Résultats', type: 'lines' },
  { key: 'links', type: 'group', fields: [
    { key: 'demo', label: 'Lien de démo / site', type: 'url', half: true },
    { key: 'github', label: 'Dépôt de code', type: 'url', half: true },
  ] },
  { key: 'featured', label: 'Mettre à la une', type: 'bool' },
];

const experienceFields = [
  { key: 'title', label: 'Poste', type: 'text', required: true },
  { key: 'company', label: 'Entreprise', type: 'text', required: true, half: true },
  { key: 'slug', label: 'Adresse de la page', type: 'text', prefix: '/experiences/', half: true, hint: 'Laissé vide, elle est créée à partir de l\'entreprise.' },
  { key: 'type', label: 'Type de contrat', type: 'text', half: true, placeholder: 'Stage, CDI, Alternance…' },
  { key: 'period', label: 'Période', type: 'text', half: true },
  { key: 'location', label: 'Lieu', type: 'text', half: true },
  { key: 'current', label: 'Poste actuel', type: 'bool', half: true },
  { key: 'phases', label: 'Étapes (ex. Stage → CDI)', type: 'tags' },
  { key: 'description', label: 'Description du poste', type: 'textarea' },
  { key: 'missions', label: 'Missions', type: 'lines' },
  { key: 'achievements', label: 'Réalisations / résultats', type: 'lines' },
  { key: 'tags', label: 'Technologies', type: 'tags' },
  { key: 'companyInfo', type: 'group', title: 'L\'entreprise', fields: [
    { key: 'logo', label: 'Logo', type: 'image' },
    { key: 'sector', label: 'Secteur d\'activité', type: 'text', half: true },
    { key: 'size', label: 'Taille', type: 'text', half: true, placeholder: '50 à 200 salariés' },
    { key: 'location', label: 'Siège', type: 'text', half: true },
    { key: 'founded', label: 'Année de création', type: 'text', half: true },
    { key: 'website', label: 'Site web', type: 'url', half: true },
    { key: 'linkedin', label: 'Page LinkedIn', type: 'url', half: true },
    { key: 'description', label: 'Présentation de l\'entreprise', type: 'textarea', rows: 5 },
  ] },
];

export const SECTIONS = [
  {
    id: 'profile', label: 'Profil & photo', icon: '👤',
    fields: [
      { path: 'profile.photo', label: 'Photo de profil', type: 'image', hint: 'Vide : la photo d\'origine est utilisée.' },
      { path: 'profile.name', label: 'Nom complet', type: 'text', required: true, hint: 'Les deux derniers mots s\'affichent en grand dans l\'en-tête.' },
      { path: 'profile.title', label: 'Titre', type: 'text' },
      { path: 'profile.bio', label: 'Bio courte', type: 'textarea' },
      { path: 'profile.email', label: 'E-mail', type: 'email', half: true },
      { path: 'profile.phone', label: 'Téléphone', type: 'text', half: true },
      { path: 'profile.location', label: 'Ville', type: 'text', half: true },
      { path: 'profile.mobility', label: 'Mobilité', type: 'text', half: true },
      { path: 'profile.cvLink', label: 'CV (PDF ou lien)', type: 'file' },
      { path: 'profile.social.github', label: 'GitHub', type: 'url', half: true },
      { path: 'profile.social.gitlab', label: 'GitLab', type: 'url', half: true },
      { path: 'profile.social.linkedin', label: 'LinkedIn', type: 'url', half: true },
      { path: 'profile.social.twitter', label: 'Twitter / X', type: 'url', half: true },
    ],
  },
  {
    id: 'job', label: 'Recherche d\'emploi', icon: '🎯',
    fields: [
      { path: 'profile.available', label: 'Je suis en recherche', type: 'bool', hint: 'Affiche le badge « Ouvert aux opportunités » en haut du site.' },
      { path: 'profile.seekingRole', label: 'Poste / contrat recherché', type: 'text', placeholder: 'Alternance Data Engineer — septembre 2026' },
      { path: 'profile.statusLabel', label: 'Texte du badge (optionnel)', type: 'text', placeholder: 'Ouvert aux opportunités', hint: 'Vide : « Ouvert aux opportunités » ou « En poste » selon la case ci-dessus.' },
      { path: 'contact.availability', label: 'Message de disponibilité (section Contact)', type: 'textarea', rows: 3 },
      { path: 'contact.responseTime', label: 'Délai de réponse', type: 'text' },
    ],
  },
  {
    id: 'hero', label: 'En-tête', icon: '✨',
    fields: [
      { path: 'hero.greeting', label: 'Salutation', type: 'text' },
      { path: 'hero.roles', label: 'Ce que je conçois (texte animé)', type: 'tags' },
      { path: 'hero.stats', label: 'Chiffres clés', type: 'list', itemTitle: s => `${s.value} ${s.label}`,
        fields: [
          { key: 'value', label: 'Valeur', type: 'text', half: true, placeholder: '5+' },
          { key: 'label', label: 'Libellé', type: 'text', half: true },
        ] },
    ],
  },
  {
    id: 'about', label: 'À propos', icon: '📝',
    fields: [
      { path: 'about.paragraphs', label: 'Paragraphes', type: 'paragraphs', hint: 'Le premier paragraphe est mis en avant.' },
      { path: 'about.details', label: 'Infos pratiques', type: 'list', itemTitle: d => `${d.label} : ${d.value}`,
        fields: [
          { key: 'label', label: 'Libellé', type: 'text', half: true },
          { key: 'value', label: 'Valeur', type: 'text', half: true },
        ] },
    ],
  },
  {
    id: 'experiences', label: 'Expériences', icon: '💼',
    fields: [
      { path: 'experiences', type: 'list', addLabel: 'Ajouter une expérience', itemTitle: e => `${e.company || 'Nouvelle entreprise'} — ${e.title || ''}`, fields: experienceFields,
        newItem: () => ({ title: '', company: '', slug: '', period: '', type: '', location: '', current: false, phases: [], description: '', missions: [], achievements: [], tags: [], companyInfo: {} }) },
    ],
  },
  {
    id: 'projects', label: 'Projets', icon: '🚀',
    fields: [
      { path: 'projects', type: 'list', addLabel: 'Ajouter un projet', itemTitle: p => p.title || 'Nouveau projet', fields: projectFields,
        newItem: () => ({ title: '', slug: '', subtitle: '', description: '', details: '', emoji: '', image: '', images: [], tags: [], links: { demo: '', github: '' }, featured: false, features: [], challenges: [], results: [] }) },
    ],
  },
  {
    id: 'formations', label: 'Formations', icon: '🎓',
    fields: [
      { path: 'education.summary', label: 'Phrase d\'introduction', type: 'text' },
      { path: 'formations', type: 'list', addLabel: 'Ajouter une formation', itemTitle: f => `${f.school} — ${f.degree}`,
        fields: [
          { key: 'degree', label: 'Diplôme', type: 'text', required: true },
          { key: 'school', label: 'École', type: 'text', half: true },
          { key: 'period', label: 'Période', type: 'text', half: true },
          { key: 'location', label: 'Ville', type: 'text', half: true },
          { key: 'country', label: 'Pays', type: 'text', half: true },
          { key: 'description', label: 'Description', type: 'textarea' },
          { key: 'tags', label: 'Matières / compétences', type: 'tags' },
        ] },
    ],
  },
  {
    id: 'certifications', label: 'Certifications', icon: '🏅',
    fields: [
      { path: 'certifications', type: 'list', addLabel: 'Ajouter une certification', itemTitle: c => `${c.title} — ${c.issuer}`,
        fields: [
          { key: 'title', label: 'Intitulé', type: 'text', required: true },
          { key: 'issuer', label: 'Organisme', type: 'text', half: true },
          { key: 'date', label: 'Date', type: 'text', half: true },
          { key: 'icon', label: 'Emoji', type: 'text', half: true },
          { key: 'credentialId', label: 'Identifiant', type: 'text', half: true },
          { key: 'link', label: 'Lien de vérification', type: 'url' },
        ] },
    ],
  },
  {
    id: 'hackathons', label: 'Hackathons', icon: '🏆',
    fields: [
      { path: 'hackathons', type: 'list', addLabel: 'Ajouter un hackathon', itemTitle: h => h.name,
        fields: [
          { key: 'name', label: 'Nom', type: 'text', required: true, half: true },
          { key: 'organizer', label: 'Organisateur', type: 'text', half: true },
          { key: 'date', label: 'Date', type: 'text', half: true },
          { key: 'result', label: 'Résultat', type: 'text', half: true },
          { key: 'description', label: 'Description', type: 'textarea' },
          { key: 'tags', label: 'Technologies', type: 'tags' },
        ] },
    ],
  },
  {
    id: 'skills', label: 'Compétences', icon: '🛠️',
    fields: [
      { path: 'skills', type: 'list', compact: true, addLabel: 'Ajouter une compétence', itemTitle: s => `${s.name} · ${s.category}`,
        fields: [
          { key: 'name', label: 'Nom', type: 'text', required: true, half: true },
          { key: 'category', label: 'Catégorie', type: 'text', half: true, placeholder: 'Backend, Frontend, DevOps…' },
          { key: 'icon', label: 'Emoji', type: 'text', half: true },
        ] },
    ],
  },
  {
    id: 'soft', label: 'Qualités & langues', icon: '🌍',
    fields: [
      { path: 'softSkills', label: 'Qualités', type: 'list', itemTitle: s => `${s.icon || ''} ${s.label}`,
        fields: [
          { key: 'label', label: 'Qualité', type: 'text', half: true },
          { key: 'icon', label: 'Emoji', type: 'text', half: true },
        ] },
      { path: 'languages', label: 'Langues', type: 'list', itemTitle: l => `${l.name} — ${l.level}`,
        fields: [
          { key: 'name', label: 'Langue', type: 'text', half: true },
          { key: 'level', label: 'Niveau', type: 'text', half: true },
          { key: 'percent', label: 'Maîtrise (%)', type: 'number', half: true, min: 0, max: 100 },
        ] },
    ],
  },
  {
    id: 'footer', label: 'Pied de page', icon: '⚙️',
    fields: [
      { path: 'footer.copyright', label: 'Année du copyright', type: 'text', half: true },
      { path: 'footer.builtWith', label: 'Réalisé avec', type: 'text', half: true },
    ],
  },
];
