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

## 🔐 Espace admin (`/admin`) et API

L'admin est une petite application web : tableau de bord, boîte de réception des messages du formulaire de contact, médiathèque (glisser-déposer), éditeur de chaque élément avec brouillon/publication, réordonnancement, duplication, Ctrl+S, export/import JSON. Il permet de modifier **tout** le contenu : photo, profil, statut de recherche d'emploi et poste recherché, expériences (fiche entreprise, missions, réalisations), projets, formations, certifications, hackathons, compétences, qualités, langues et textes des pages.

### Architecture

```
Navigateur ──► nginx (conteneur « portfolio »)
                 ├── /            site React (statique)
                 ├── /api/*       ──► conteneur « api » (Express 4, Node 20)
                 └── /uploads/*   ──► conteneur « api » ── volume « portfolio-uploads »
                                          │
                                          ▼
                                   conteneur « db » (PostgreSQL 16)
                                   volume « portfolio-pgdata »
```

- Code serveur dans `server/src/` : `routes/public.js` (contenu, contact), `routes/auth.js` (connexion, compte), `routes/admin.js` (CRUD générique, médias, messages, export/import), migrations SQL dans `db/migrations/`.
- Au démarrage, l'API applique les migrations, puis remplit la base depuis `src/data/portfolio.json` **si elle est vide**, et crée le compte admin à partir de `ADMIN_EMAIL` / `ADMIN_PASSWORD` s'il n'existe aucun compte. Ensuite **c'est la base qui fait foi**.
- Le site charge son contenu depuis `/api/content` (seuls les éléments publiés). Si l'API ne répond pas, il affiche la copie embarquée.
- Sécurité : mot de passe bcrypt, session JWT de 8 h dans un cookie `HttpOnly` + `SameSite=Strict`, en-tête anti-CSRF sur les modifications, 8 essais de connexion max par quart d'heure, formulaire de contact limité à 5 envois par heure (+ champ piège anti-spam), validation zod de toutes les entrées, vérification du vrai type des fichiers envoyés.

### Mise en place sur le VPS (une seule fois)

```bash
sudo -u jenkins nano /var/lib/jenkins/portfolio/admin.env
#   POSTGRES_PASSWORD=<mot de passe long et aléatoire>
#   JWT_SECRET=<au moins 32 caractères aléatoires, ex. : openssl rand -hex 32>
#   ADMIN_EMAIL=vous@exemple.fr
#   ADMIN_PASSWORD=<mot de passe initial, 10 caractères minimum>
sudo chmod 600 /var/lib/jenkins/portfolio/admin.env
```

Jenkins refuse de déployer si une de ces clés manque. `ADMIN_PASSWORD` ne sert qu'à la création du compte : changez-le ensuite depuis « Mon compte ». En cas d'oubli : `docker compose exec api npm run admin:password -- vous@exemple.fr`. En local, `npm --prefix server run admin:password` applique directement `ADMIN_EMAIL` / `ADMIN_PASSWORD` de `server/.env`.

> ⚠️ Servez le site en **HTTPS** (Caddy, Traefik, Certbot…) avant d'utiliser l'admin. Le cookie passe automatiquement en `Secure` quand le proxy transmet `X-Forwarded-Proto: https`.

### En local (Windows, macOS ou Linux)

Prérequis : Node 20+ et Docker Desktop.

```bash
npm install                          # installe aussi les dépendances de server/
npm run dev:db                       # PostgreSQL dans Docker sur :5433
cp server/.env.example server/.env   # (Windows : copy server\.env.example server\.env)
npm run dev:api                      # API sur :3001
npm run dev                          # site sur :5173, /api est relayé vers :3001
# puis http://localhost:5173/admin avec ADMIN_EMAIL / ADMIN_PASSWORD de server/.env
```

Tests de l'API (base jetable dont le nom contient « test », à créer une fois avec `docker exec portfolio-db-dev createdb -U portfolio portfolio_test`) : `TEST_DATABASE_URL=postgres://portfolio:portfolio@localhost:5433/portfolio_test npm run test:api`.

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
