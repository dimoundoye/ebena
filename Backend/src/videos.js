// Vidéos MP4 envoyées depuis le back-office (galerie des actualités).
// Le fichier est écrit en flux dans UPLOADS_DIR/videos (jamais gardé en mémoire ni en base) ; la table
// `videos` permet de le supprimer quand plus aucune actualité ne l'utilise.
const crypto = require('crypto');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { Transform } = require('stream');
const { pipeline } = require('stream/promises');
const express = require('express');
const pool = require('./db');
const config = require('./config');

const VIDEO_DIR = path.join(config.uploadsDir, 'videos');
const VIDEO_MAX = config.videoMaxMo * 1024 * 1024;
const VIDEO_URL = /^\/api\/videos\/([0-9a-f-]{36}\.mp4)$/;

const ensureDir = () => fsp.mkdir(VIDEO_DIR, { recursive: true });

// Une vidéo est utilisée tant qu'une actualité la garde dans sa galerie.
const VIDEO_USED = (url) => `EXISTS (SELECT 1 FROM actualites, jsonb_array_elements(medias) AS element WHERE element->>'url' = ${url})`;

async function removeVideo(fichier) {
  await fsp.rm(path.join(VIDEO_DIR, path.basename(fichier)), { force: true });
}

// Supprime les vidéos (fichier et ligne) que plus aucune actualité n'utilise.
async function purgeVideos(urls) {
  for (const url of new Set(urls)) {
    const match = VIDEO_URL.exec(url || '');
    if (!match) continue;
    const { rows } = await pool.query(`DELETE FROM videos WHERE fichier = $1 AND NOT ${VIDEO_USED('$2')} RETURNING fichier`, [match[1], url]);
    if (rows[0]) await removeVideo(rows[0].fichier);
  }
}

// Vidéos envoyées mais jamais rattachées (formulaire abandonné) et envois interrompus : supprimés au démarrage.
async function purgeOrphanVideos() {
  const { rows } = await pool.query(
    `DELETE FROM videos v WHERE v.created_at < now() - interval '1 day' AND NOT ${VIDEO_USED("'/api/videos/' || v.fichier")} RETURNING fichier`
  );
  for (const row of rows) await removeVideo(row.fichier);
  if (rows.length) console.info(`[videos] ${rows.length} vidéo(s) inutilisée(s) supprimée(s).`);
  try {
    const now = Date.now();
    for (const name of await fsp.readdir(VIDEO_DIR)) {
      if (!name.endsWith('.part')) continue;
      const { mtimeMs } = await fsp.stat(path.join(VIDEO_DIR, name));
      if (now - mtimeMs > 60 * 60 * 1000) await fsp.rm(path.join(VIDEO_DIR, name), { force: true });
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
}

const tooBig = () => `La vidéo dépasse ${config.videoMaxMo} Mo. Exportez-la en MP4 1080p ou 720p (environ 10 à 20 Mo par minute), ou publiez-la sur YouTube et collez le lien.`;

// POST /api/admin/videos (corps brut : le fichier MP4)
async function upload(req, res) {
  if (!/^video\/mp4\b/i.test(req.get('content-type') || '')) {
    return res.status(400).json({ message: 'Choisissez une vidéo au format MP4.' });
  }
  if (Number(req.get('content-length')) > VIDEO_MAX) {
    res.set('Connection', 'close');
    return res.status(413).json({ message: tooBig() });
  }

  await ensureDir();
  const fichier = `${crypto.randomUUID()}.mp4`;
  const partial = path.join(VIDEO_DIR, `${fichier}.part`);
  let size = 0;
  let head = Buffer.alloc(0);
  const counter = new Transform({
    transform(chunk, encoding, callback) {
      size += chunk.length;
      if (size > VIDEO_MAX) return callback(Object.assign(new Error('Vidéo trop lourde'), { code: 'TOO_BIG' }));
      if (head.length < 12) head = Buffer.concat([head, chunk.subarray(0, 12 - head.length)]);
      return callback(null, chunk);
    },
  });

  try {
    await pipeline(req, counter, fs.createWriteStream(partial, { flags: 'wx' }));
  } catch (err) {
    await fsp.rm(partial, { force: true });
    if (err.code === 'TOO_BIG') {
      res.set('Connection', 'close');
      return res.status(413).json({ message: tooBig() });
    }
    if (req.aborted || err.code === 'ECONNRESET' || err.code === 'ERR_STREAM_PREMATURE_CLOSE') return undefined; // envoi annulé
    throw err;
  }

  // Un MP4 porte la boîte « ftyp » dans ses premiers octets
  if (size < 12 || head.toString('ascii', 4, 8) !== 'ftyp') {
    await fsp.rm(partial, { force: true });
    return res.status(400).json({ message: 'Ce fichier n’est pas une vidéo MP4.' });
  }

  await fsp.rename(partial, path.join(VIDEO_DIR, fichier));
  let nom = null;
  try {
    nom = decodeURIComponent(String(req.get('X-Nom-Fichier') || '')).slice(0, 200) || null;
  } catch {
    nom = null;
  }
  await pool.query('INSERT INTO videos (fichier, taille, nom) VALUES ($1, $2, $3)', [fichier, size, nom]);
  return res.status(201).json({ url: `/api/videos/${fichier}`, taille: size });
}

// GET /api/videos/<fichier>.mp4 : lecture progressive et avance rapide (requêtes Range) ; un fichier
// envoyé ne change jamais (nouveau nom à chaque envoi), d'où le cache long.
const serve = express.static(VIDEO_DIR, {
  index: false,
  dotfiles: 'ignore',
  immutable: true,
  maxAge: '365d',
  setHeaders: (res) => res.setHeader('Content-Type', 'video/mp4'),
});

module.exports = { upload, serve, purgeVideos, purgeOrphanVideos, VIDEO_MAX };
