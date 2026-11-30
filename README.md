# Portfolio — React + Vite

Portfolio personnel développé avec React 18 et Vite, avec une page dédiée par projet et par expérience, et un **espace d'administration privé (`/admin`)** pour modifier tout le contenu du site sans toucher au code.

---

## 🚀 Démarrage rapide

```bash
# Installer les dépendances
npm install

# Lancer le serveur de développement
npm run dev

# Build de production
npm run build

# Prévisualiser le build
npm run preview
```

---

## 📂 Architecture du projet

```
portfolio/
├── index.html                    # Point d'entrée HTML
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx                  # Point d'entrée React
    ├── App.jsx                   # Composant racine — assemble les sections
    │
    ├── data/
    │   └── portfolio.json        # ✅ SOURCE UNIQUE — toutes vos données ici
    │
    ├── styles/
    │   └── globals.css           # Variables CSS, reset, utilitaires globaux
    │
    └── components/
        ├── layout/
        │   ├── Navbar.jsx        # Navigation fixe avec scroll actif
        │   └── Footer.jsx        # Pied de page
        │
        ├── ui/
        │   └── index.jsx         # Composants réutilisables:
        │                         #   SectionDivider, SectionHeader,
        │                         #   Avatar, Tag, TagList, SocialLinks
        │
        └── sections/
            ├── Hero.jsx          # Section héro (nom, titre, stats)
            ├── About.jsx         # À propos, photo, infos personnelles
            ├── Skills.jsx        # Compétences avec filtre par catégorie
            ├── Projects.jsx      # Projets avec toggle "voir plus"
            ├── Timeline.jsx      # Expérience + Formation (timeline partagée)
            ├── Certifications.jsx# Certifications professionnelles
            └── Contact.jsx       # Formulaire de contact + infos
```

---

## 🔐 Espace admin (`/admin`)

L'admin permet de modifier **tout** le contenu : photo, profil, statut de recherche d'emploi et poste recherché, expériences (avec fiche entreprise : logo, secteur, taille, site, présentation, missions, réalisations), projets (page détaillée, captures, fonctionnalités, défis, résultats), formations, certifications, hackathons, compétences, langues…

### Comment ça marche

```
Navigateur ──► nginx (conteneur « portfolio »)
                 ├── /            site React (statique)
                 ├── /api/*       ──► conteneur « api » (Node, sans dépendance)
                 └── /uploads/*   ──► conteneur « api »
                                        └── volume Docker « portfolio-data »
                                              content.json, backups/, uploads/
```

- Le site charge son contenu depuis `/api/content`. Si l'API ne répond pas, il affiche la copie embarquée (`src/data/portfolio.json`).
- Au **premier** démarrage, l'API copie `src/data/portfolio.json` dans le volume. Ensuite, **c'est l'admin qui fait foi** : modifier le JSON du dépôt n'a plus d'effet sur le site en production.
- Chaque enregistrement garde l'ancienne version dans `backups/` (30 dernières). Un bouton de l'admin télécharge aussi une sauvegarde JSON.
- Un seul compte : mot de passe stocké sous forme d'empreinte scrypt, session de 8 h dans un cookie `HttpOnly` + `SameSite=Strict`, 8 essais max par quart d'heure et par IP.

### Mise en place sur le VPS (une seule fois)

```bash
# 1. Générer l'empreinte du mot de passe et le secret de session
npm run hash-password

# 2. Copier les deux lignes affichées dans le fichier lu par docker compose
sudo -u jenkins nano /var/lib/jenkins/portfolio/admin.env
#   ADMIN_PASSWORD_HASH=scrypt:...
#   SESSION_SECRET=...
sudo chmod 600 /var/lib/jenkins/portfolio/admin.env
```

Jenkins refuse de déployer tant que ce fichier n'existe pas. Il ne le lit ni ne l'écrase jamais.

> ⚠️ Servez le site en **HTTPS** (Caddy, Traefik, Certbot…) avant d'utiliser l'admin : sinon le mot de passe circule en clair. Le cookie passe automatiquement en `Secure` quand le proxy transmet `X-Forwarded-Proto: https`.

### En local

```bash
ADMIN_PASSWORD=dev npm run dev:api   # API sur :3001 (données dans server/data/)
npm run dev                          # site sur :5173, /api est relayé vers :3001
# puis http://localhost:5173/admin
```

---

## ✏️ Personnaliser votre portfolio

**En production, utilisez `/admin`.** Le fichier `src/data/portfolio.json` sert de contenu initial et de secours.

### Profil & coordonnées
```json
"profile": {
  "name": "Votre Nom",
  "title": "Votre poste",
  "bio": "Votre bio courte...",
  "email": "vous@exemple.fr",
  "phone": "+33 6 ...",
  "location": "Ville, Pays",
  "available": true,
  "avatar": "https://URL-de-votre-photo.jpg",
  "photo": "https://URL-de-votre-grande-photo.jpg",
  "cvLink": "https://lien-vers-votre-cv.pdf",
  "social": {
    "github":   "https://github.com/vous",
    "linkedin": "https://linkedin.com/in/vous",
    "twitter":  "https://twitter.com/vous"
  }
}
```
> Laissez `avatar` ou `photo` vides (`""`) pour afficher les initiales / l'emoji par défaut.

### Stats héro
```json
"hero": {
  "greeting": "Hey, je suis",
  "stats": [
    { "id": 1, "value": "12+", "label": "Projets réalisés" }
  ]
}
```

### Compétences
Chaque compétence a une `category` qui alimente le filtre automatiquement.
```json
{ "id": 1, "name": "React", "icon": "⚛️", "level": 92, "category": "Frontend" }
```

### Projets
Mettez `"featured": true` pour afficher le badge ★ sur la carte.
Les `links.demo` ou `links.github` vides (`""`) cachent automatiquement le bouton.

### Expériences & Formations
Même structure — `title`/`degree`, `company`/`school`, `period`, `description`, `tags`.

### Certifications
Laissez `"link": ""` pour masquer le lien "Voir le certificat".

---

## 🎨 Personnaliser le design

Les tokens de design sont dans `src/styles/globals.css` :

```css
:root {
  --accent:     #00e5c3;
  --bg-base:    #0a0e14;   /* Fond principal */
  --font-display: 'Syne', sans-serif;
  /* ... */
}
```

---

## 📦 Déploiement

```bash
npm run build
# → dossier dist/ prêt à déployer sur Vercel, Netlify, GitHub Pages...
```

Sur **Vercel** ou **Netlify** : connectez votre repo GitHub, la commande de build est `npm run build` et le dossier de sortie est `dist`.
