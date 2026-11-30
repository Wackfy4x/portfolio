/**
 * Configuration des écrans de l'admin : listes, formulaires et réglages.
 * Les champs `key` suivent la forme JSON renvoyée par l'API (« links.demo »).
 */

const allTags = ctx => [...new Set([
  ...(ctx?.skills || []).map(s => s.name),
  ...(ctx?.projects || []).flatMap(p => p.tags || []),
])].sort((a, b) => a.localeCompare(b, 'fr'));

export const COLLECTIONS = {
  experiences: {
    path: 'experiences', api: 'experiences', label: 'Expériences', singular: 'expérience', icon: 'briefcase',
    description: 'Votre parcours professionnel et la fiche de chaque entreprise.',
    publicUrl: e => `/experiences/${e.slug}`,
    title: e => e.title || 'Nouvelle expérience', subtitle: e => [e.company, e.period].filter(Boolean).join(' · '),
    thumb: e => e.companyInfo?.logo, badges: e => [e.current && ['En cours', 'accent'], e.type && [e.type, 'neutral']],
    search: e => `${e.title} ${e.company} ${(e.tags || []).join(' ')}`,
    empty: { title: '', company: '', slug: '', period: '', type: '', location: '', current: false, phases: [], description: '', missions: [], achievements: [], tags: [], companyInfo: {}, published: true },
    sections: [
      { title: 'Le poste', fields: [
        { key: 'title', label: 'Intitulé du poste', type: 'text', required: true, width: 'full' },
        { key: 'company', label: 'Entreprise', type: 'text', required: true, width: 'half' },
        { key: 'type', label: 'Type de contrat', type: 'text', width: 'half', placeholder: 'Stage, CDI, Alternance…' },
        { key: 'period', label: 'Période', type: 'text', width: 'half', placeholder: 'Janvier 2026 – Présent' },
        { key: 'location', label: 'Lieu', type: 'text', width: 'half' },
        { key: 'current', label: 'Poste actuel', type: 'bool', hint: 'Met la carte en avant avec le badge « En cours ».' },
        { key: 'phases', label: 'Étapes', type: 'tags', hint: 'Ex. : Stage puis Contrat de professionnalisation.' },
        { key: 'description', label: 'Description', type: 'textarea', rows: 4 },
      ] },
      { title: 'Missions et réalisations', fields: [
        { key: 'missions', label: 'Missions', type: 'lines', placeholder: 'Une mission par ligne' },
        { key: 'achievements', label: 'Réalisations / résultats', type: 'lines' },
        { key: 'tags', label: 'Technologies', type: 'tags', suggestions: allTags },
      ] },
      { title: "L'entreprise", description: 'Affiché sur la page de cette expérience.', fields: [
        { key: 'companyInfo.logo', label: 'Logo', type: 'image' },
        { key: 'companyInfo.sector', label: "Secteur d'activité", type: 'text', width: 'half' },
        { key: 'companyInfo.size', label: 'Taille', type: 'text', width: 'half', placeholder: '50 à 200 salariés' },
        { key: 'companyInfo.location', label: 'Siège', type: 'text', width: 'half' },
        { key: 'companyInfo.founded', label: 'Année de création', type: 'text', width: 'half' },
        { key: 'companyInfo.website', label: 'Site web', type: 'url', width: 'half', placeholder: 'https://' },
        { key: 'companyInfo.linkedin', label: 'Page LinkedIn', type: 'url', width: 'half', placeholder: 'https://' },
        { key: 'companyInfo.description', label: "Présentation de l'entreprise", type: 'textarea', rows: 5, hint: 'Séparez les paragraphes par une ligne vide.' },
      ] },
    ],
    side: [
      { key: 'slug', label: 'Adresse de la page', type: 'text', prefix: '/experiences/', lowercase: true, hint: 'Laissez vide pour la créer automatiquement.' },
    ],
  },

  projects: {
    path: 'projets', api: 'projects', label: 'Projets', singular: 'projet', icon: 'rocket',
    description: 'Chaque projet a sa propre page détaillée sur le site.',
    publicUrl: p => `/projets/${p.slug}`,
    title: p => p.title || 'Nouveau projet', subtitle: p => (p.tags || []).slice(0, 4).join(' · '),
    thumb: p => p.image || p.images?.[0], badges: p => [p.featured && ['À la une', 'accent']],
    search: p => `${p.title} ${(p.tags || []).join(' ')} ${p.context || ''}`,
    empty: { title: '', slug: '', subtitle: '', description: '', details: '', emoji: '', image: '', images: [], tags: [], links: { demo: '', github: '' }, featured: false, period: '', status: '', context: '', role: '', team: '', experience: '', features: [], challenges: [], results: [], published: true },
    sections: [
      { title: 'Présentation', fields: [
        { key: 'title', label: 'Titre', type: 'text', required: true },
        { key: 'subtitle', label: 'Accroche', type: 'text', hint: 'Une phrase sous le titre de la page projet.' },
        { key: 'description', label: 'Résumé', type: 'textarea', rows: 3 },
        { key: 'details', label: 'Description détaillée', type: 'textarea', rows: 8, hint: 'Séparez les paragraphes par une ligne vide.' },
        { key: 'tags', label: 'Technologies', type: 'tags', suggestions: allTags },
      ] },
      { title: 'Images', fields: [
        { key: 'image', label: 'Image de couverture', type: 'image', hint: 'Sans image, une couverture est générée automatiquement.' },
        { key: 'images', label: "Captures d'écran", type: 'images' },
      ] },
      { title: 'Contenu de la page', fields: [
        { key: 'features', label: 'Fonctionnalités clés', type: 'lines' },
        { key: 'challenges', label: 'Défis techniques', type: 'lines' },
        { key: 'results', label: 'Résultats', type: 'lines' },
      ] },
      { title: 'Contexte', fields: [
        { key: 'period', label: 'Période', type: 'text', width: 'half' },
        { key: 'status', label: 'Statut', type: 'text', width: 'half', placeholder: 'En production, terminé…' },
        { key: 'context', label: 'Contexte', type: 'text', width: 'half', placeholder: 'Hackathon, école, entreprise…' },
        { key: 'role', label: 'Mon rôle', type: 'text', width: 'half' },
        { key: 'team', label: 'Équipe', type: 'text', width: 'half', placeholder: '4 développeurs' },
        { key: 'experience', label: 'Réalisé chez', type: 'select', width: 'half',
          options: ctx => [{ value: '', label: '— Aucune entreprise —' },
            ...(ctx?.experiences || []).map(e => ({ value: e.slug, label: `${e.company} — ${e.title}` }))] },
      ] },
    ],
    side: [
      { key: 'featured', label: 'À la une', type: 'bool', hint: 'Badge ★ sur la page.' },
      { key: 'slug', label: 'Adresse de la page', type: 'text', prefix: '/projets/', lowercase: true, hint: 'Laissez vide pour la créer automatiquement.' },
      { key: 'links.demo', label: 'Site / démo', type: 'url', placeholder: 'https://' },
      { key: 'links.github', label: 'Dépôt de code', type: 'url', placeholder: 'https://github.com/…' },
    ],
  },

  formations: {
    path: 'formations', api: 'formations', label: 'Formations', singular: 'formation', icon: 'graduation',
    title: f => f.school || 'Nouvelle formation', subtitle: f => [f.degree, f.period].filter(Boolean).join(' · '),
    search: f => `${f.degree} ${f.school}`,
    empty: { degree: '', school: '', period: '', location: '', country: '', description: '', tags: [], published: true },
    sections: [{ title: 'Formation', fields: [
      { key: 'degree', label: 'Diplôme / cycle', type: 'text', required: true },
      { key: 'school', label: 'École', type: 'text', width: 'half' },
      { key: 'period', label: 'Période', type: 'text', width: 'half' },
      { key: 'location', label: 'Ville', type: 'text', width: 'half' },
      { key: 'country', label: 'Pays', type: 'text', width: 'half' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'tags', label: 'Matières / compétences', type: 'tags' },
    ] }],
  },

  certifications: {
    path: 'certifications', api: 'certifications', label: 'Certifications', singular: 'certification', icon: 'award',
    title: c => c.title || 'Nouvelle certification', subtitle: c => [c.issuer, c.date].filter(Boolean).join(' · '),
    emoji: c => c.icon, search: c => `${c.title} ${c.issuer}`,
    empty: { title: '', issuer: '', date: '', icon: '', credentialId: '', link: '', published: true },
    sections: [{ title: 'Certification', fields: [
      { key: 'title', label: 'Intitulé', type: 'text', required: true },
      { key: 'issuer', label: 'Organisme', type: 'text', width: 'half' },
      { key: 'date', label: "Date d'obtention", type: 'text', width: 'half', placeholder: 'Février 2026' },
      { key: 'icon', label: 'Emoji', type: 'text', width: 'half', max: 16 },
      { key: 'credentialId', label: 'Identifiant', type: 'text', width: 'half' },
      { key: 'link', label: 'Lien de vérification', type: 'url', placeholder: 'https://' },
    ] }],
  },

  hackathons: {
    path: 'hackathons', api: 'hackathons', label: 'Hackathons', singular: 'hackathon', icon: 'trophy',
    title: h => h.name || 'Nouveau hackathon', subtitle: h => [h.organizer, h.date].filter(Boolean).join(' · '),
    badges: h => [h.result && [h.result, 'accent']], search: h => `${h.name} ${h.organizer}`,
    empty: { name: '', organizer: '', date: '', result: '', description: '', tags: [], published: true },
    sections: [{ title: 'Hackathon', fields: [
      { key: 'name', label: 'Nom', type: 'text', required: true, width: 'half' },
      { key: 'organizer', label: 'Organisateur', type: 'text', width: 'half' },
      { key: 'date', label: 'Date', type: 'text', width: 'half' },
      { key: 'result', label: 'Résultat', type: 'text', width: 'half', placeholder: 'Lauréat, finaliste…' },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'tags', label: 'Technologies', type: 'tags', suggestions: allTags },
    ] }],
  },

  skills: {
    path: 'competences', api: 'skills', label: 'Compétences', singular: 'compétence', icon: 'wrench', compact: true,
    title: s => s.name || 'Nouvelle compétence', subtitle: s => s.category, emoji: s => s.icon,
    search: s => `${s.name} ${s.category}`, groupBy: s => s.category || 'Sans catégorie',
    empty: { name: '', icon: '', category: '', published: true },
    sections: [{ title: 'Compétence', fields: [
      { key: 'name', label: 'Nom', type: 'text', required: true, width: 'half' },
      { key: 'category', label: 'Catégorie', type: 'select', width: 'half',
        options: ctx => [...new Set(['Backend', 'Frontend', 'DevOps', 'Databases', 'IA & Data', ...(ctx?.skills || []).map(s => s.category).filter(Boolean)])]
          .map(c => ({ value: c, label: c })) },
      { key: 'icon', label: 'Emoji', type: 'text', width: 'half', max: 16 },
    ] }],
  },

  softSkills: {
    path: 'qualites', api: 'soft-skills', label: 'Qualités', singular: 'qualité', icon: 'heart', compact: true,
    title: s => s.label || 'Nouvelle qualité', emoji: s => s.icon, search: s => s.label,
    empty: { label: '', icon: '', published: true },
    sections: [{ title: 'Qualité', fields: [
      { key: 'label', label: 'Qualité', type: 'text', required: true, width: 'half' },
      { key: 'icon', label: 'Emoji', type: 'text', width: 'half', max: 16 },
    ] }],
  },

  languages: {
    path: 'langues', api: 'languages', label: 'Langues', singular: 'langue', icon: 'globe', compact: true,
    title: l => l.name || 'Nouvelle langue', subtitle: l => `${l.level || ''} · ${l.percent ?? 0} %`, search: l => l.name,
    empty: { name: '', level: '', percent: 50, published: true },
    sections: [{ title: 'Langue', fields: [
      { key: 'name', label: 'Langue', type: 'text', required: true, width: 'half' },
      { key: 'level', label: 'Niveau', type: 'text', width: 'half', placeholder: 'Courant, C1…' },
      { key: 'percent', label: 'Maîtrise', type: 'range', min: 0, max: 100 },
    ] }],
  },
};

export const COLLECTION_BY_PATH = Object.fromEntries(Object.entries(COLLECTIONS).map(([key, c]) => [c.path, { key, ...c }]));

/* ── Profil ── */
export const PROFILE_SECTIONS = [
  { title: 'Identité', fields: [
    { key: 'photo', label: 'Photo de profil', type: 'image', hint: "Vide : la photo d'origine est utilisée." },
    { key: 'name', label: 'Nom complet', type: 'text', required: true, hint: "Les deux derniers mots s'affichent en grand dans l'en-tête." },
    { key: 'title', label: 'Titre', type: 'text', placeholder: 'Développeur Fullstack & IA' },
    { key: 'bio', label: 'Bio courte', type: 'textarea', rows: 4 },
  ] },
  { title: 'Coordonnées', fields: [
    { key: 'email', label: 'E-mail', type: 'email', width: 'half' },
    { key: 'phone', label: 'Téléphone', type: 'text', width: 'half' },
    { key: 'location', label: 'Ville', type: 'text', width: 'half' },
    { key: 'mobility', label: 'Mobilité', type: 'text', width: 'half' },
    { key: 'cvLink', label: 'CV (PDF)', type: 'file', hint: 'Choisissez votre CV dans la médiathèque.' },
  ] },
  { title: 'Réseaux', fields: [
    { key: 'social.linkedin', label: 'LinkedIn', type: 'url', width: 'half', placeholder: 'https://linkedin.com/in/…' },
    { key: 'social.github', label: 'GitHub', type: 'url', width: 'half', placeholder: 'https://github.com/…' },
    { key: 'social.gitlab', label: 'GitLab', type: 'url', width: 'half' },
    { key: 'social.twitter', label: 'Twitter / X', type: 'url', width: 'half' },
  ] },
];

/* ── Pages du site (blocs de texte) ── */
export const SETTINGS_PAGES = [
  { key: 'hero', label: 'En-tête', description: "Le haut de la page d'accueil.", fields: [
    { key: 'greeting', label: 'Salutation', type: 'text' },
    { key: 'roles', label: 'Ce que je conçois (texte animé)', type: 'tags', hint: "Les mots qui défilent dans la phrase d'accroche." },
    { key: 'stats', label: 'Chiffres clés', type: 'rows', addLabel: 'Ajouter un chiffre',
      columns: [{ key: 'value', label: 'Valeur (ex. 5+)', flex: 1 }, { key: 'label', label: 'Libellé', flex: 3 }] },
  ] },
  { key: 'about', label: 'À propos', description: 'La section de présentation.', fields: [
    { key: 'paragraphs', label: 'Paragraphes', type: 'paragraphs', hint: 'Le premier paragraphe est mis en avant.' },
    { key: 'details', label: 'Infos pratiques', type: 'rows', addLabel: 'Ajouter une info',
      columns: [{ key: 'label', label: 'Libellé', flex: 1 }, { key: 'value', label: 'Valeur', flex: 2 }] },
  ] },
  { key: 'education', label: 'Formations', description: 'Texte d\'introduction de la section.', fields: [
    { key: 'summary', label: "Phrase d'introduction", type: 'text' },
  ] },
  { key: 'footer', label: 'Pied de page', fields: [
    { key: 'copyright', label: 'Année du copyright', type: 'text', width: 'half' },
    { key: 'builtWith', label: 'Réalisé avec', type: 'text', width: 'half' },
  ] },
];
