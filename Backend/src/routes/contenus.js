// Contenus du site gérés depuis le back-office : agenda, actualités, partenaires et images.
// `publicRouter` (monté sur /api) sert ce qui est publié ; `adminRouter` (monté sur /api/admin, après
// requireAdmin) permet de tout modifier, onglet par onglet.
const express = require('express');
const pool = require('../db');
const { requireOnglet } = require('../middleware');
const { UNIQUE_VIOLATION } = require('../utils');
const {
  JOURS,
  ESPACES,
  TYPES_ACTIVITE,
  STATUTS_ACTIVITE,
  CATEGORIES_ACTUALITE,
  CATEGORIES_PARTENAIRE,
} = require('../constants');
const { validate, agendaSchema, actualiteSchema, partenaireSchema, ordreSchema } = require('../validators');
const videos = require('../videos');

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const invalid = (res, errors) => res.status(400).json({ message: errors._ || 'Certains champs sont à corriger.', errors });
const notFound = (res, message = 'Élément introuvable.') => res.status(404).json({ message });

// Les visiteurs voient une modification au plus une minute après son enregistrement.
const publicCache = (res) => res.setHeader('Cache-Control', 'public, max-age=60');

// --- Images ----------------------------------------------------------------------------------------------
const MEDIA_URL = /^\/api\/medias\/(\d+)$/;
const MEDIA_MAX = 4 * 1024 * 1024;

// Type réel du fichier, lu dans ses premiers octets (le type annoncé par le navigateur ne suffit pas).
function imageType(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// Une image envoyée est utilisée si une actualité (image principale ou galerie) ou un partenaire y renvoie.
const MEDIA_USED = (url) => `(
  EXISTS (SELECT 1 FROM actualites WHERE image = ${url})
  OR EXISTS (SELECT 1 FROM actualites, jsonb_array_elements(medias) AS element WHERE element->>'url' = ${url})
  OR EXISTS (SELECT 1 FROM partenaires WHERE logo = ${url})
)`;

// Supprime les images envoyées qui ne sont plus utilisées par aucun contenu.
async function purgeMedias(urls) {
  for (const url of new Set(urls)) {
    const match = MEDIA_URL.exec(url || '');
    if (!match) continue;
    await pool.query(`DELETE FROM medias WHERE id = $1 AND NOT ${MEDIA_USED('$2')}`, [Number(match[1]), url]);
  }
}
const purgeMedia = (url) => purgeMedias([url]);

// Images envoyées mais jamais rattachées (formulaire abandonné) : supprimées au bout d'un jour.
async function purgeOrphanMedias() {
  const { rowCount } = await pool.query(
    `DELETE FROM medias m WHERE m.created_at < now() - interval '1 day' AND NOT ${MEDIA_USED("'/api/medias/' || m.id")}`
  );
  if (rowCount) console.info(`[medias] ${rowCount} image(s) inutilisée(s) supprimée(s).`);
}

// Tous les fichiers envoyés d'une actualité : image principale, photos et vidéos MP4 de la galerie
const imagesOf = (actualite) => [
  actualite.image,
  ...(actualite.medias || []).filter((item) => item.type === 'image' || item.type === 'fichier').map((item) => item.url),
];

// Supprime les images et vidéos retirées, si plus rien n'y renvoie
async function purgeFichiers(urls) {
  await purgeMedias(urls);
  await videos.purgeVideos(urls);
}

// --- Actualités : adresse lisible tirée du titre -----------------------------------------------------------
const slugify = (text) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'œ]/g, (char) => (char === 'œ' ? 'oe' : '-'))
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/, '') || 'actualite';

// Premier slug libre : « titre », sinon « titre-2 », « titre-3 »…
async function freeSlug(base, exceptId = 0) {
  const { rows } = await pool.query(`SELECT slug FROM actualites WHERE (slug = $1 OR slug LIKE $1 || '-%') AND id <> $2`, [base, exceptId]);
  const taken = new Set(rows.map((row) => row.slug));
  if (!taken.has(base)) return base;
  let index = 2;
  while (taken.has(`${base}-${index}`)) index += 1;
  return `${base}-${index}`;
}

/* ===================================================================================================== */
/* Site public                                                                                           */
/* ===================================================================================================== */
const publicRouter = express.Router();

publicRouter.get('/medias/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res, 'Image introuvable.');
  const { rows } = await pool.query('SELECT type, donnees FROM medias WHERE id = $1', [id]);
  if (!rows[0]) return notFound(res, 'Image introuvable.');
  // Une image envoyée ne change jamais : une nouvelle image reçoit un nouvel identifiant.
  res.setHeader('Content-Type', rows[0].type);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rows[0].donnees);
});

// Vidéos MP4 de la galerie (seuls les noms de fichiers générés à l'envoi sont servis)
publicRouter.use('/videos', (req, res, next) =>
  /^\/[0-9a-f-]{36}\.mp4$/.test(req.path) ? videos.serve(req, res, next) : notFound(res, 'Vidéo introuvable.')
);

const AGENDA_PUBLIC = `id, titre, to_char(jour, 'YYYY-MM-DD') AS jour, to_char(heure_debut, 'HH24:MI') AS heure_debut,
  to_char(heure_fin, 'HH24:MI') AS heure_fin, espace, type, lieu, intervenants, description, statut`;

publicRouter.get('/agenda', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${AGENDA_PUBLIC} FROM agenda WHERE publie ORDER BY jour, heure_debut NULLS LAST, titre`
  );
  publicCache(res);
  res.json({ items: rows });
});

const ACTUALITE_RESUME = 'slug, titre, categorie, chapo, image, image_alt, publie_le';
// Nombre de photos et vidéos de la galerie, pour l'indiquer sur la liste
const ACTUALITE_LISTE = `${ACTUALITE_RESUME}, jsonb_array_length(medias) AS nb_medias`;

publicRouter.get('/actualites', async (req, res) => {
  const limite = Math.min(Math.max(Number.parseInt(req.query.limite, 10) || 60, 1), 60);
  const { rows } = await pool.query(
    `SELECT ${ACTUALITE_LISTE} FROM actualites WHERE publie AND publie_le <= now() ORDER BY publie_le DESC, id DESC LIMIT $1`,
    [limite]
  );
  publicCache(res);
  res.json({ items: rows });
});

publicRouter.get('/actualites/:slug', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${ACTUALITE_RESUME}, contenu, medias, updated_at FROM actualites WHERE slug = $1 AND publie AND publie_le <= now()`,
    [String(req.params.slug).slice(0, 120)]
  );
  if (!rows[0]) return notFound(res, 'Cette actualité n’existe pas ou n’est plus en ligne.');
  publicCache(res);
  res.json({ item: rows[0] });
});

publicRouter.get('/partenaires', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, nom, categorie, logo, lien FROM partenaires WHERE publie ORDER BY ordre, nom`
  );
  publicCache(res);
  res.json({ items: rows });
});

/* ===================================================================================================== */
/* Back-office                                                                                           */
/* ===================================================================================================== */
const adminRouter = express.Router();

adminRouter.get('/contenus/referentiels', (req, res) => {
  res.json({ JOURS, ESPACES, TYPES_ACTIVITE, STATUTS_ACTIVITE, CATEGORIES_ACTUALITE, CATEGORIES_PARTENAIRE });
});

// Envoi d'une image (corps brut). Ouvert aux comptes qui gèrent au moins un type de contenu.
const canEditContent = (req, res, next) =>
  ['agenda', 'actualites', 'partenaires'].some((onglet) => req.admin.onglets.includes(onglet))
    ? next()
    : res.status(403).json({ message: 'Vous n’avez pas accès à cette rubrique.' });

adminRouter.post(
  '/medias',
  canEditContent,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: MEDIA_MAX }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ message: 'Choisissez une image JPEG, PNG ou WebP.' });
    }
    const type = imageType(req.body);
    if (!type) return res.status(400).json({ message: 'Ce fichier n’est pas une image JPEG, PNG ou WebP.' });
    const dimension = (name) => {
      const value = Number.parseInt(req.get(name), 10);
      return Number.isInteger(value) && value > 0 && value < 20000 ? value : null;
    };
    let nom = null;
    try {
      nom = decodeURIComponent(String(req.get('X-Nom-Fichier') || '')).slice(0, 200) || null;
    } catch {
      nom = null;
    }
    const { rows } = await pool.query(
      `INSERT INTO medias (type, donnees, taille, largeur, hauteur, nom) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [type, req.body, req.body.length, dimension('X-Largeur'), dimension('X-Hauteur'), nom]
    );
    res.status(201).json({ url: `/api/medias/${rows[0].id}` });
  }
);

// Envoi d'une vidéo MP4 (corps brut, écrit en flux sur le disque)
adminRouter.post('/videos', requireOnglet('actualites'), videos.upload);

// --- Agenda ----------------------------------------------------------------------------------------------
const agenda = express.Router();
agenda.use(requireOnglet('agenda'));

const AGENDA_ADMIN = `${AGENDA_PUBLIC}, publie, created_at, updated_at`;

agenda.get('/', async (req, res) => {
  const { rows } = await pool.query(`SELECT ${AGENDA_ADMIN} FROM agenda ORDER BY jour, heure_debut NULLS LAST, titre`);
  res.json({ items: rows });
});

const agendaValues = (data) => [
  data.titre,
  data.jour,
  data.heure_debut,
  data.heure_fin,
  data.espace,
  data.type,
  data.lieu,
  data.intervenants,
  data.description,
  data.statut,
  data.publie,
];

agenda.post('/', async (req, res) => {
  const { data, errors } = validate(agendaSchema, req.body);
  if (errors) return invalid(res, errors);
  const { rows } = await pool.query(
    `INSERT INTO agenda (titre, jour, heure_debut, heure_fin, espace, type, lieu, intervenants, description, statut, publie)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING ${AGENDA_ADMIN}`,
    agendaValues(data)
  );
  res.status(201).json({ item: rows[0] });
});

agenda.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { data, errors } = validate(agendaSchema, req.body);
  if (errors) return invalid(res, errors);
  const { rows } = await pool.query(
    `UPDATE agenda SET titre = $2, jour = $3, heure_debut = $4, heure_fin = $5, espace = $6, type = $7, lieu = $8,
            intervenants = $9, description = $10, statut = $11, publie = $12, updated_at = now()
      WHERE id = $1 RETURNING ${AGENDA_ADMIN}`,
    [id, ...agendaValues(data)]
  );
  if (!rows[0]) return notFound(res, 'Activité introuvable.');
  res.json({ item: rows[0] });
});

agenda.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { rowCount } = await pool.query('DELETE FROM agenda WHERE id = $1', [id]);
  if (!rowCount) return notFound(res, 'Activité introuvable.');
  res.json({ message: 'Activité supprimée.' });
});

// --- Actualités ------------------------------------------------------------------------------------------
const actualites = express.Router();
actualites.use(requireOnglet('actualites'));

actualites.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM actualites ORDER BY publie_le DESC, id DESC');
  res.json({ items: rows });
});

async function saveActualite(req, res, id) {
  const { data, errors } = validate(actualiteSchema, req.body);
  if (errors) return invalid(res, errors);

  let previous = null;
  if (id) {
    const { rows } = await pool.query('SELECT image, medias FROM actualites WHERE id = $1', [id]);
    if (!rows[0]) return notFound(res, 'Actualité introuvable.');
    previous = rows[0];
  }

  const slug = await freeSlug(data.slug || slugify(data.titre), id || 0);
  const values = [
    data.titre,
    slug,
    data.categorie,
    data.chapo,
    data.contenu,
    data.image,
    data.image ? data.image_alt : null,
    data.publie,
    data.publie_le,
    JSON.stringify(data.medias),
  ];
  try {
    const { rows } = id
      ? await pool.query(
          `UPDATE actualites SET titre = $2, slug = $3, categorie = $4, chapo = $5, contenu = $6, image = $7, image_alt = $8,
                  publie = $9, publie_le = COALESCE($10, publie_le), medias = $11::jsonb, updated_at = now()
            WHERE id = $1 RETURNING *`,
          [id, ...values]
        )
      : await pool.query(
          `INSERT INTO actualites (titre, slug, categorie, chapo, contenu, image, image_alt, publie, publie_le, medias)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, now()), $10::jsonb) RETURNING *`,
          values
        );
    // Images retirées de l'actualité (principale ou galerie) : supprimées si plus rien n'y renvoie
    if (previous) await purgeFichiers(imagesOf(previous).filter((url) => !imagesOf(data).includes(url)));
    res.status(id ? 200 : 201).json({ item: rows[0] });
  } catch (err) {
    if (err.code === UNIQUE_VIOLATION) return invalid(res, { slug: 'Cette adresse est déjà utilisée par une autre actualité.' });
    throw err;
  }
}

actualites.post('/', (req, res) => saveActualite(req, res, null));

actualites.put('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  return saveActualite(req, res, id);
});

actualites.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { rows } = await pool.query('DELETE FROM actualites WHERE id = $1 RETURNING image, medias', [id]);
  if (!rows[0]) return notFound(res, 'Actualité introuvable.');
  await purgeFichiers(imagesOf(rows[0]));
  res.json({ message: 'Actualité supprimée.' });
});

// --- Partenaires -----------------------------------------------------------------------------------------
const partenaires = express.Router();
partenaires.use(requireOnglet('partenaires'));

partenaires.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM partenaires ORDER BY ordre, nom');
  res.json({ items: rows });
});

partenaires.post('/', async (req, res) => {
  const { data, errors } = validate(partenaireSchema, req.body);
  if (errors) return invalid(res, errors);
  // Un nouveau partenaire se place à la fin de sa catégorie.
  const { rows } = await pool.query(
    `INSERT INTO partenaires (nom, categorie, logo, lien, publie, ordre)
     VALUES ($1, $2, $3, $4, $5, (SELECT COALESCE(max(ordre), 0) + 1 FROM partenaires)) RETURNING *`,
    [data.nom, data.categorie, data.logo, data.lien, data.publie]
  );
  res.status(201).json({ item: rows[0] });
});

// Nouvel ordre d'affichage : la liste des identifiants, du premier au dernier.
partenaires.put('/ordre', async (req, res) => {
  const { data, errors } = validate(ordreSchema, req.body);
  if (errors) return invalid(res, errors);
  await pool.query(
    `UPDATE partenaires p SET ordre = o.position FROM unnest($1::int[]) WITH ORDINALITY AS o(id, position) WHERE p.id = o.id`,
    [data.ids]
  );
  res.json({ message: 'Ordre enregistré.' });
});

partenaires.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { data, errors } = validate(partenaireSchema, req.body);
  if (errors) return invalid(res, errors);
  const { rows: before } = await pool.query('SELECT logo FROM partenaires WHERE id = $1', [id]);
  if (!before[0]) return notFound(res, 'Partenaire introuvable.');
  const { rows } = await pool.query(
    `UPDATE partenaires SET nom = $2, categorie = $3, logo = $4, lien = $5, publie = $6, updated_at = now()
      WHERE id = $1 RETURNING *`,
    [id, data.nom, data.categorie, data.logo, data.lien, data.publie]
  );
  if (before[0].logo !== data.logo) await purgeMedia(before[0].logo);
  res.json({ item: rows[0] });
});

partenaires.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return notFound(res);
  const { rows } = await pool.query('DELETE FROM partenaires WHERE id = $1 RETURNING logo', [id]);
  if (!rows[0]) return notFound(res, 'Partenaire introuvable.');
  await purgeMedia(rows[0].logo);
  res.json({ message: 'Partenaire supprimé.' });
});

adminRouter.use('/agenda', agenda);
adminRouter.use('/actualites', actualites);
adminRouter.use('/partenaires', partenaires);

module.exports = { publicRouter, adminRouter, purgeOrphanMedias };
