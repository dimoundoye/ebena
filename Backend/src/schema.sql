-- Schéma de la base ÉBËNA (idempotent : exécuté à chaque démarrage de l'API)

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(254) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  nom           VARCHAR(120),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  last_login_at TIMESTAMPTZ
);

-- Demandes de réservation de stand (packs exposants)
CREATE TABLE IF NOT EXISTS reservations (
  id               SERIAL PRIMARY KEY,
  reference        VARCHAR(20)  NOT NULL UNIQUE,
  pack             VARCHAR(20)  NOT NULL CHECK (pack IN ('silver', 'gold', 'platinum')),
  entreprise       VARCHAR(200) NOT NULL,
  secteur          VARCHAR(120),
  pavillon         VARCHAR(60),
  pays             VARCHAR(120),
  ville            VARCHAR(120),
  contact_nom      VARCHAR(160) NOT NULL,
  contact_fonction VARCHAR(120),
  email            VARCHAR(254) NOT NULL,
  telephone        VARCHAR(40)  NOT NULL,
  site_web         VARCHAR(300),
  message          TEXT,
  statut           VARCHAR(20)  NOT NULL DEFAULT 'nouveau'
                   CHECK (statut IN ('nouveau', 'en_cours', 'confirme', 'annule')),
  note_interne     TEXT,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reservations_created_at_idx ON reservations (created_at DESC);

-- Pré-inscriptions des visiteurs
CREATE TABLE IF NOT EXISTS inscriptions (
  id         SERIAL PRIMARY KEY,
  reference  VARCHAR(20)  NOT NULL UNIQUE,
  prenom     VARCHAR(100) NOT NULL,
  nom        VARCHAR(100) NOT NULL,
  email      VARCHAR(254) NOT NULL UNIQUE,
  telephone  VARCHAR(40),
  ville      VARCHAR(120),
  profil     VARCHAR(30)  NOT NULL,
  jours      TEXT[]       NOT NULL,
  interets   TEXT[]       NOT NULL DEFAULT '{}',
  newsletter BOOLEAN      NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS inscriptions_created_at_idx ON inscriptions (created_at DESC);

-- Messages du formulaire de contact
CREATE TABLE IF NOT EXISTS messages (
  id         SERIAL PRIMARY KEY,
  nom        VARCHAR(160) NOT NULL,
  email      VARCHAR(254) NOT NULL,
  telephone  VARCHAR(40),
  sujet      VARCHAR(40)  NOT NULL,
  message    TEXT         NOT NULL,
  lu         BOOLEAN      NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_created_at_idx ON messages (created_at DESC);

-- Abonnés à la newsletter
CREATE TABLE IF NOT EXISTS newsletter (
  id         SERIAL PRIMARY KEY,
  email      VARCHAR(254) NOT NULL UNIQUE,
  source     VARCHAR(40)  NOT NULL DEFAULT 'site',
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- --- Comptes du back-office ------------------------------------------------------------------------
-- Un seul administrateur principal ; il invite des collaborateurs par e-mail et choisit les onglets
-- qu'ils voient. Un compte invité n'a pas de mot de passe tant qu'il n'a pas accepté l'invitation.
ALTER TABLE admins ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE admins ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'collaborateur'
  CHECK (role IN ('principal', 'collaborateur'));
ALTER TABLE admins ADD COLUMN IF NOT EXISTS onglets TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE admins ADD COLUMN IF NOT EXISTS invitation_hash TEXT;
ALTER TABLE admins ADD COLUMN IF NOT EXISTS invitation_expires_at TIMESTAMPTZ;
ALTER TABLE admins ADD COLUMN IF NOT EXISTS invited_by INT REFERENCES admins (id) ON DELETE SET NULL;
-- Incrémenté à chaque changement de mot de passe : les sessions ouvertes avant deviennent invalides.
ALTER TABLE admins ADD COLUMN IF NOT EXISTS session_version INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS admins_un_seul_principal ON admins (role) WHERE role = 'principal';
CREATE UNIQUE INDEX IF NOT EXISTS admins_invitation_hash_idx ON admins (invitation_hash) WHERE invitation_hash IS NOT NULL;

-- --- Demandes (formulaire de contact) : suivi comme les demandes de stand -----------------------------
ALTER TABLE messages ADD COLUMN IF NOT EXISTS statut VARCHAR(20) NOT NULL DEFAULT 'nouveau'
  CHECK (statut IN ('nouveau', 'en_cours', 'traite'));
ALTER TABLE messages ADD COLUMN IF NOT EXISTS note_interne TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- Ancien indicateur « lu » : un message lu devient « en cours », puis la colonne disparaît.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'messages' AND column_name = 'lu') THEN
    UPDATE messages SET statut = 'en_cours' WHERE lu AND statut = 'nouveau';
    ALTER TABLE messages DROP COLUMN lu;
  END IF;
END $$;

-- --- Newsletter : preuve du consentement et lien de désinscription personnel --------------------------
ALTER TABLE newsletter ADD COLUMN IF NOT EXISTS consentement_texte TEXT;
ALTER TABLE newsletter ADD COLUMN IF NOT EXISTS desinscription_token TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
CREATE UNIQUE INDEX IF NOT EXISTS newsletter_desinscription_token_idx ON newsletter (desinscription_token);

-- --- Journal des demandes d'exercice de droits (accès, suppression) et des purges ---------------------
-- Ne garde pas l'adresse en clair : seulement une version masquée, pour la traçabilité.
CREATE TABLE IF NOT EXISTS journal_donnees (
  id          SERIAL PRIMARY KEY,
  action      VARCHAR(30)  NOT NULL,
  cible       VARCHAR(254) NOT NULL,
  detail      TEXT,
  admin_email VARCHAR(254),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS journal_donnees_created_at_idx ON journal_donnees (created_at DESC);

-- --- Contenus gérés depuis le back-office ------------------------------------------------------------
-- Images envoyées depuis le back-office (déjà redimensionnées et converties en WebP par le navigateur).
-- Gardées en base : rien à monter ni à sauvegarder en plus de PostgreSQL.
CREATE TABLE IF NOT EXISTS medias (
  id         SERIAL PRIMARY KEY,
  type       VARCHAR(40)  NOT NULL,
  donnees    BYTEA        NOT NULL,
  taille     INT          NOT NULL,
  largeur    INT,
  hauteur    INT,
  nom        VARCHAR(200),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Agenda : activités du salon, publiées au fil des confirmations
CREATE TABLE IF NOT EXISTS agenda (
  id           SERIAL PRIMARY KEY,
  titre        VARCHAR(200) NOT NULL,
  jour         DATE         NOT NULL,
  heure_debut  TIME,
  heure_fin    TIME,
  espace       VARCHAR(30),
  type         VARCHAR(30)  NOT NULL DEFAULT 'autre',
  lieu         VARCHAR(160),
  intervenants VARCHAR(400),
  description  TEXT,
  statut       VARCHAR(20)  NOT NULL DEFAULT 'provisoire' CHECK (statut IN ('provisoire', 'confirme')),
  publie       BOOLEAN      NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agenda_jour_idx ON agenda (jour, heure_debut);

-- Actualités : visibles sur le site une fois publiées et leur date de publication atteinte
CREATE TABLE IF NOT EXISTS actualites (
  id         SERIAL PRIMARY KEY,
  slug       VARCHAR(120) NOT NULL UNIQUE,
  titre      VARCHAR(200) NOT NULL,
  categorie  VARCHAR(30)  NOT NULL DEFAULT 'annonce',
  chapo      VARCHAR(400),
  contenu    TEXT         NOT NULL DEFAULT '',
  image      VARCHAR(300),
  image_alt  VARCHAR(300),
  publie     BOOLEAN      NOT NULL DEFAULT false,
  publie_le  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS actualites_publie_le_idx ON actualites (publie_le DESC);

-- Partenaires : seuls les partenaires confirmés (publiés) apparaissent sur le site
CREATE TABLE IF NOT EXISTS partenaires (
  id         SERIAL PRIMARY KEY,
  nom        VARCHAR(200) NOT NULL,
  categorie  VARCHAR(30)  NOT NULL,
  logo       VARCHAR(300),
  lien       VARCHAR(300),
  ordre      INT          NOT NULL DEFAULT 0,
  publie     BOOLEAN      NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Contenus de départ déjà insérés (une seule fois : s'ils sont supprimés ensuite, ils ne reviennent pas)
CREATE TABLE IF NOT EXISTS amorcages (
  nom     VARCHAR(60) PRIMARY KEY,
  fait_le TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- La rubrique « Organisations associées » a été retirée du site (2026-12-14)
DELETE FROM partenaires WHERE categorie = 'associees';

-- Galerie d'une actualité : photos envoyées ({ type: 'image', url, alt }) et vidéos YouTube / Vimeo
-- ({ type: 'video', fournisseur, id, url, titre }), dans l'ordre d'affichage.
ALTER TABLE actualites ADD COLUMN IF NOT EXISTS medias JSONB NOT NULL DEFAULT '[]'::jsonb;

-- Vidéos MP4 envoyées depuis le back-office : le fichier est dans le dossier des envois (UPLOADS_DIR/videos),
-- la table sert à le retrouver et à le supprimer quand plus aucune actualité ne l'utilise.
CREATE TABLE IF NOT EXISTS videos (
  id         SERIAL PRIMARY KEY,
  fichier    VARCHAR(80)  NOT NULL UNIQUE,
  taille     BIGINT       NOT NULL,
  nom        VARCHAR(200),
  created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Agenda : type d'activité saisi librement (suggestions dans le back-office), date libre.
ALTER TABLE agenda ALTER COLUMN type TYPE VARCHAR(80);
