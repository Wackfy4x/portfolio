-- Schéma initial du portfolio

CREATE TABLE admin_users (
  id             SERIAL PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL DEFAULT '',
  password_hash  TEXT NOT NULL,
  token_version  INTEGER NOT NULL DEFAULT 0,
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Une seule ligne : le profil affiché sur le site
CREATE TABLE profile (
  id            INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  name          TEXT NOT NULL,
  title         TEXT NOT NULL DEFAULT '',
  bio           TEXT NOT NULL DEFAULT '',
  email         TEXT NOT NULL DEFAULT '',
  phone         TEXT NOT NULL DEFAULT '',
  location      TEXT NOT NULL DEFAULT '',
  mobility      TEXT NOT NULL DEFAULT '',
  available     BOOLEAN NOT NULL DEFAULT TRUE,
  seeking_role  TEXT NOT NULL DEFAULT '',
  status_label  TEXT NOT NULL DEFAULT '',
  photo         TEXT NOT NULL DEFAULT '',
  cv_link       TEXT NOT NULL DEFAULT '',
  social        JSONB NOT NULL DEFAULT '{}',
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Blocs de texte du site (en-tête, à propos, contact, pied de page…)
CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       JSONB NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE experiences (
  id            SERIAL PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  title         TEXT NOT NULL,
  company       TEXT NOT NULL,
  period        TEXT NOT NULL DEFAULT '',
  type          TEXT NOT NULL DEFAULT '',
  location      TEXT NOT NULL DEFAULT '',
  current       BOOLEAN NOT NULL DEFAULT FALSE,
  phases        JSONB NOT NULL DEFAULT '[]',
  description   TEXT NOT NULL DEFAULT '',
  missions      JSONB NOT NULL DEFAULT '[]',
  achievements  JSONB NOT NULL DEFAULT '[]',
  tags          JSONB NOT NULL DEFAULT '[]',
  company_info  JSONB NOT NULL DEFAULT '{}',
  published     BOOLEAN NOT NULL DEFAULT TRUE,
  position      INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE projects (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL,
  subtitle         TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  details          TEXT NOT NULL DEFAULT '',
  emoji            TEXT NOT NULL DEFAULT '',
  image            TEXT NOT NULL DEFAULT '',
  images           JSONB NOT NULL DEFAULT '[]',
  tags             JSONB NOT NULL DEFAULT '[]',
  links            JSONB NOT NULL DEFAULT '{}',
  featured         BOOLEAN NOT NULL DEFAULT FALSE,
  period           TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT '',
  context          TEXT NOT NULL DEFAULT '',
  role             TEXT NOT NULL DEFAULT '',
  team             TEXT NOT NULL DEFAULT '',
  experience_slug  TEXT NOT NULL DEFAULT '',
  features         JSONB NOT NULL DEFAULT '[]',
  challenges       JSONB NOT NULL DEFAULT '[]',
  results          JSONB NOT NULL DEFAULT '[]',
  published        BOOLEAN NOT NULL DEFAULT TRUE,
  position         INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE formations (
  id           SERIAL PRIMARY KEY,
  degree       TEXT NOT NULL,
  school       TEXT NOT NULL DEFAULT '',
  period       TEXT NOT NULL DEFAULT '',
  location     TEXT NOT NULL DEFAULT '',
  country      TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  tags         JSONB NOT NULL DEFAULT '[]',
  published    BOOLEAN NOT NULL DEFAULT TRUE,
  position     INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE certifications (
  id             SERIAL PRIMARY KEY,
  title          TEXT NOT NULL,
  issuer         TEXT NOT NULL DEFAULT '',
  date_label     TEXT NOT NULL DEFAULT '',
  icon           TEXT NOT NULL DEFAULT '',
  credential_id  TEXT NOT NULL DEFAULT '',
  link           TEXT NOT NULL DEFAULT '',
  published      BOOLEAN NOT NULL DEFAULT TRUE,
  position       INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hackathons (
  id           SERIAL PRIMARY KEY,
  name         TEXT NOT NULL,
  organizer    TEXT NOT NULL DEFAULT '',
  date_label   TEXT NOT NULL DEFAULT '',
  result       TEXT NOT NULL DEFAULT '',
  description  TEXT NOT NULL DEFAULT '',
  tags         JSONB NOT NULL DEFAULT '[]',
  published    BOOLEAN NOT NULL DEFAULT TRUE,
  position     INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE skills (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL DEFAULT '',
  category    TEXT NOT NULL DEFAULT '',
  published   BOOLEAN NOT NULL DEFAULT TRUE,
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE soft_skills (
  id          SERIAL PRIMARY KEY,
  label       TEXT NOT NULL,
  icon        TEXT NOT NULL DEFAULT '',
  published   BOOLEAN NOT NULL DEFAULT TRUE,
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE languages (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  level       TEXT NOT NULL DEFAULT '',
  percent     INTEGER NOT NULL DEFAULT 0 CHECK (percent BETWEEN 0 AND 100),
  published   BOOLEAN NOT NULL DEFAULT TRUE,
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Fichiers envoyés depuis l'admin (le fichier lui-même est sur disque)
CREATE TABLE media (
  id             SERIAL PRIMARY KEY,
  filename       TEXT NOT NULL UNIQUE,
  original_name  TEXT NOT NULL DEFAULT '',
  mime           TEXT NOT NULL,
  size           INTEGER NOT NULL,
  alt            TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Messages reçus via le formulaire de contact
CREATE TABLE messages (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL,
  email       TEXT NOT NULL,
  subject     TEXT NOT NULL DEFAULT '',
  body        TEXT NOT NULL,
  read        BOOLEAN NOT NULL DEFAULT FALSE,
  archived    BOOLEAN NOT NULL DEFAULT FALSE,
  ip          TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX messages_inbox_idx ON messages (archived, created_at DESC);

-- Journal des modifications (tableau de bord)
CREATE TABLE activity_log (
  id          SERIAL PRIMARY KEY,
  action      TEXT NOT NULL,
  entity      TEXT NOT NULL,
  entity_id   INTEGER,
  label       TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX activity_log_recent_idx ON activity_log (created_at DESC);
