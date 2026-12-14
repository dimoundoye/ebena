const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const config = require('../config');
const { PACKS, PAVILLONS, INTERETS, PROFILS, JOURS, SUJETS, STATUTS, STATUTS_DEMANDE, ONGLETS } = require('../constants');
const {
  ADMIN_COOKIE,
  adminCookieOptions,
  signAdminSession,
  requireAdmin,
  requireOnglet,
  requirePrincipal,
  canSee,
  loginLimiter,
} = require('../middleware');
const { sendMail, isMailConfigured } = require('../mailer');
const emails = require('../emails');
const { toCsv, maskEmail } = require('../utils');
const contenus = require('./contenus');
const {
  validate,
  loginSchema,
  reservationUpdateSchema,
  messageUpdateSchema,
  invitationSchema,
  collaborateurUpdateSchema,
  accepterInvitationSchema,
  compteUpdateSchema,
  changerMotDePasseSchema,
  rechercheDonneesSchema,
} = require('../validators');

const router = express.Router();

// Hash factice : la comparaison prend le même temps que l'e-mail existe ou non.
const DUMMY_HASH = bcrypt.hashSync('ebena-dummy-password', 12);

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const openSession = (res, admin) => res.cookie(ADMIN_COOKIE, signAdminSession(admin), adminCookieOptions());

// Ce que le front sait du compte connecté : de quoi afficher les bons onglets.
const publicAdmin = (admin) => ({ email: admin.email, nom: admin.nom, role: admin.role, onglets: admin.onglets });

// --- Authentification -----------------------------------------------------------------------------
router.post('/login', loginLimiter, async (req, res) => {
  const { data, errors } = validate(loginSchema, req.body);
  if (errors) return res.status(400).json({ message: 'Identifiants incorrects.', errors });

  const { rows } = await pool.query(
    'SELECT id, email, nom, password_hash, session_version FROM admins WHERE email = $1 AND password_hash IS NOT NULL',
    [data.email]
  );
  const admin = rows[0];
  const passwordOk = await bcrypt.compare(data.password, admin ? admin.password_hash : DUMMY_HASH);
  if (!admin || !passwordOk) return res.status(401).json({ message: 'Identifiants incorrects.' });

  await pool.query('UPDATE admins SET last_login_at = now() WHERE id = $1', [admin.id]);
  openSession(res, admin);
  res.json({ admin: { email: admin.email, nom: admin.nom } });
});

router.post('/logout', (req, res) => {
  const { maxAge, ...clearOptions } = adminCookieOptions();
  res.clearCookie(ADMIN_COOKIE, clearOptions);
  res.json({ message: 'Déconnecté.' });
});

// --- Invitations (lien reçu par e-mail : pas encore de session) ------------------------------------------
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

async function findInvitation(token) {
  const { rows } = await pool.query(
    `SELECT id, email, nom, password_hash IS NOT NULL AS actif, invitation_expires_at < now() AS expire
       FROM admins WHERE invitation_hash = $1`,
    [hashToken(String(token || ''))]
  );
  return rows[0] || null;
}

const INVITATION_INVALIDE = 'Ce lien n’est pas valable : il a peut-être déjà servi. Demandez une nouvelle invitation à l’administrateur.';
const INVITATION_EXPIREE = 'Ce lien a expiré. Demandez à l’administrateur de vous renvoyer une invitation.';

router.get('/invitation/:jeton', loginLimiter, async (req, res) => {
  const invitation = await findInvitation(req.params.jeton);
  if (!invitation) return res.status(404).json({ message: INVITATION_INVALIDE });
  if (invitation.expire) return res.status(410).json({ message: INVITATION_EXPIREE });
  res.json({ email: invitation.email, nom: invitation.nom, reinitialisation: invitation.actif });
});

router.post('/invitation', loginLimiter, async (req, res) => {
  const { data, errors } = validate(accepterInvitationSchema, req.body);
  if (errors) return res.status(400).json({ message: 'Certains champs sont à corriger.', errors });

  const invitation = await findInvitation(data.jeton);
  if (!invitation) return res.status(404).json({ message: INVITATION_INVALIDE });
  if (invitation.expire) return res.status(410).json({ message: INVITATION_EXPIREE });

  const hash = await bcrypt.hash(data.password, 12);
  const { rows } = await pool.query(
    `UPDATE admins
        SET password_hash = $2, nom = $3, invitation_hash = NULL, invitation_expires_at = NULL,
            session_version = session_version + 1, last_login_at = now()
      WHERE id = $1
      RETURNING id, email, nom, session_version`,
    [invitation.id, hash, data.nom]
  );
  openSession(res, rows[0]);
  res.json({ admin: { email: rows[0].email, nom: rows[0].nom } });
});

router.use(requireAdmin);

// --- Mon compte -----------------------------------------------------------------------------------------
router.get('/me', (req, res) => {
  res.json({ admin: publicAdmin(req.admin) });
});

router.patch('/me', async (req, res) => {
  const { data, errors } = validate(compteUpdateSchema, req.body);
  if (errors) return res.status(400).json({ message: 'Certains champs sont à corriger.', errors });
  await pool.query('UPDATE admins SET nom = $2 WHERE id = $1', [req.admin.id, data.nom]);
  res.json({ admin: publicAdmin({ ...req.admin, nom: data.nom }) });
});

router.post('/me/mot-de-passe', loginLimiter, async (req, res) => {
  const { data, errors } = validate(changerMotDePasseSchema, req.body);
  if (errors) return res.status(400).json({ message: 'Certains champs sont à corriger.', errors });

  const { rows } = await pool.query('SELECT password_hash FROM admins WHERE id = $1', [req.admin.id]);
  if (!(await bcrypt.compare(data.actuel, rows[0].password_hash))) {
    return res.status(400).json({ message: 'Certains champs sont à corriger.', errors: { actuel: 'Mot de passe actuel incorrect.' } });
  }
  // Les autres sessions ouvertes (autre ordinateur, téléphone) sont fermées ; celle-ci est renouvelée.
  const hash = await bcrypt.hash(data.nouveau, 12);
  const { rows: updated } = await pool.query(
    `UPDATE admins SET password_hash = $2, session_version = session_version + 1, invitation_hash = NULL, invitation_expires_at = NULL
      WHERE id = $1 RETURNING id, session_version`,
    [req.admin.id, hash]
  );
  openSession(res, updated[0]);
  res.json({ message: 'Mot de passe modifié.' });
});

// --- Tableau de bord ---------------------------------------------------------------------------------
const TZ = 'Europe/Paris';

router.get('/stats', async (req, res) => {
  const see = (onglet) => canSee(req.admin, onglet);
  const [totals, byPack, byDay, byProfil, recentReservations, recentDemandes, activite] = await Promise.all([
    pool.query(`SELECT
      (SELECT count(*) FROM reservations)::int                          AS reservations,
      (SELECT count(*) FROM reservations WHERE statut = 'nouveau')::int AS reservations_nouvelles,
      (SELECT count(*) FROM inscriptions)::int                          AS inscriptions,
      (SELECT count(*) FROM messages)::int                              AS demandes,
      (SELECT count(*) FROM messages WHERE statut = 'nouveau')::int     AS demandes_nouvelles,
      (SELECT count(*) FROM newsletter)::int                            AS newsletter`),
    pool.query(`SELECT pack, statut, count(*)::int AS total FROM reservations GROUP BY pack, statut`),
    pool.query(`SELECT jour, count(*)::int AS total FROM inscriptions, unnest(jours) AS jour GROUP BY jour ORDER BY jour`),
    pool.query(`SELECT profil, count(*)::int AS total FROM inscriptions GROUP BY profil ORDER BY total DESC`),
    pool.query(`SELECT id, reference, entreprise, pack, statut, created_at FROM reservations ORDER BY created_at DESC LIMIT 5`),
    pool.query(`SELECT id, nom, sujet, statut, created_at FROM messages ORDER BY created_at DESC LIMIT 5`),
    // Formulaires reçus par semaine (lundi), sur les 12 dernières semaines, heure de Paris.
    pool.query(
      `WITH semaines AS (
         SELECT generate_series(date_trunc('week', now() AT TIME ZONE $1) - interval '11 weeks',
                                date_trunc('week', now() AT TIME ZONE $1), interval '1 week') AS debut
       ),
       recus AS (
         SELECT 'reservations' AS type, created_at FROM reservations
         UNION ALL SELECT 'inscriptions', created_at FROM inscriptions
         UNION ALL SELECT 'demandes', created_at FROM messages
         UNION ALL SELECT 'newsletter', created_at FROM newsletter
       )
       SELECT to_char(s.debut, 'YYYY-MM-DD') AS semaine, r.type, count(r.type)::int AS total
         FROM semaines s
         LEFT JOIN recus r ON date_trunc('week', r.created_at AT TIME ZONE $1) = s.debut
        GROUP BY s.debut, r.type
        ORDER BY s.debut`,
      [TZ]
    ),
  ]);

  const packs = Object.fromEntries(Object.keys(PACKS).map((pack) => [pack, { total: 0, confirmes: 0 }]));
  let montantConfirme = 0;
  let montantDemande = 0;
  for (const row of byPack.rows) {
    packs[row.pack].total += row.total;
    if (row.statut === 'confirme') {
      packs[row.pack].confirmes += row.total;
      montantConfirme += row.total * PACKS[row.pack].prix;
    }
    if (row.statut !== 'annule') montantDemande += row.total * PACKS[row.pack].prix;
  }

  const types = ['reservations', 'inscriptions', 'demandes', 'newsletter'].filter(see);
  const semaines = new Map();
  for (const row of activite.rows) {
    if (!semaines.has(row.semaine)) semaines.set(row.semaine, Object.fromEntries(types.map((type) => [type, 0])));
    if (row.type && types.includes(row.type)) semaines.get(row.semaine)[row.type] = row.total;
  }

  // Chaque bloc n'est envoyé qu'aux comptes qui ont accès à l'onglet correspondant.
  const t = totals.rows[0];
  res.json({
    totals: {
      ...(see('reservations') && { reservations: t.reservations, reservations_nouvelles: t.reservations_nouvelles }),
      ...(see('inscriptions') && { inscriptions: t.inscriptions }),
      ...(see('demandes') && { demandes: t.demandes, demandes_nouvelles: t.demandes_nouvelles }),
      ...(see('newsletter') && { newsletter: t.newsletter }),
    },
    ...(see('reservations') && {
      packs,
      montantStands: { confirme: montantConfirme, demande: montantDemande },
      recentReservations: recentReservations.rows,
    }),
    ...(see('inscriptions') && {
      inscriptionsParJour: Object.keys(JOURS).map((jour) => ({ jour, total: byDay.rows.find((row) => row.jour === jour)?.total || 0 })),
      inscriptionsParProfil: byProfil.rows,
    }),
    ...(see('demandes') && { recentDemandes: recentDemandes.rows }),
    activite: [...semaines].map(([semaine, counts]) => ({ semaine, ...counts })),
  });
});

// Référentiels pour les libellés du back-office.
router.get('/referentiels', (req, res) => {
  res.json({ PACKS, PAVILLONS, INTERETS, PROFILS, JOURS, SUJETS, STATUTS, STATUTS_DEMANDE, ONGLETS });
});

// --- Listes filtrables -----------------------------------------------------------------------------------
const RESOURCES = {
  reservations: {
    table: 'reservations',
    onglet: 'reservations',
    search: ['reference', 'entreprise', 'contact_nom', 'email', 'secteur', 'pays', 'ville'],
    filters: { statut: Object.keys(STATUTS), pack: Object.keys(PACKS) },
  },
  inscriptions: {
    table: 'inscriptions',
    onglet: 'inscriptions',
    search: ['reference', 'prenom', 'nom', 'email', 'ville'],
    filters: { profil: Object.keys(PROFILS) },
    arrayFilters: { jour: { column: 'jours', values: Object.keys(JOURS) } },
  },
  messages: {
    table: 'messages',
    onglet: 'demandes',
    search: ['nom', 'email', 'message', 'note_interne'],
    filters: { sujet: Object.keys(SUJETS), statut: Object.keys(STATUTS_DEMANDE) },
  },
  newsletter: {
    table: 'newsletter',
    onglet: 'newsletter',
    search: ['email'],
    filters: { source: null },
  },
};

// Construit une clause WHERE paramétrée à partir de la query string (valeurs filtrées par liste blanche).
function buildWhere(resource, query) {
  const clauses = [];
  const params = [];
  const q = typeof query.q === 'string' ? query.q.trim() : '';
  if (q) {
    params.push(`%${q}%`);
    clauses.push(`(${resource.search.map((column) => `${column} ILIKE $${params.length}`).join(' OR ')})`);
  }
  for (const [name, allowed] of Object.entries(resource.filters || {})) {
    const value = query[name];
    if (typeof value !== 'string' || !value) continue;
    if (allowed && !allowed.includes(value)) continue;
    params.push(value);
    clauses.push(`${name} = $${params.length}`);
  }
  for (const [name, { column, values }] of Object.entries(resource.arrayFilters || {})) {
    const value = query[name];
    if (typeof value !== 'string' || !values.includes(value)) continue;
    params.push(value);
    clauses.push(`$${params.length} = ANY(${column})`);
  }
  return { where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '', params };
}

for (const [name, resource] of Object.entries(RESOURCES)) {
  router.get(`/${name}`, requireOnglet(resource.onglet), async (req, res) => {
    const { where, params } = buildWhere(resource, req.query);
    const { rows } = await pool.query(`SELECT * FROM ${resource.table} ${where} ORDER BY created_at DESC LIMIT 2000`, params);
    // Le jeton de désinscription reste côté serveur : il ne sert qu'au lien personnel de l'abonné.
    res.json({ items: name === 'newsletter' ? rows.map(({ desinscription_token, ...row }) => row) : rows });
  });

  router.delete(`/${name}/:id`, requireOnglet(resource.onglet), async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
    const { rowCount } = await pool.query(`DELETE FROM ${resource.table} WHERE id = $1`, [id]);
    if (!rowCount) return res.status(404).json({ message: 'Élément introuvable.' });
    res.json({ message: 'Élément supprimé.' });
  });
}

router.patch('/reservations/:id', requireOnglet('reservations'), async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
  const { data, errors } = validate(reservationUpdateSchema, req.body);
  if (errors) return res.status(400).json({ message: errors._ || 'Modification invalide.', errors });

  const { rows } = await pool.query(
    `UPDATE reservations
        SET statut = COALESCE($2, statut),
            note_interne = CASE WHEN $3::boolean THEN $4 ELSE note_interne END,
            updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [id, data.statut ?? null, data.note_interne !== undefined, data.note_interne ?? null]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Réservation introuvable.' });
  res.json({ item: rows[0] });
});

router.patch('/messages/:id', requireOnglet('demandes'), async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
  const { data, errors } = validate(messageUpdateSchema, req.body);
  if (errors) return res.status(400).json({ message: errors._ || 'Modification invalide.', errors });

  const { rows } = await pool.query(
    `UPDATE messages
        SET statut = COALESCE($2, statut),
            note_interne = CASE WHEN $3::boolean THEN $4 ELSE note_interne END,
            updated_at = now()
      WHERE id = $1
      RETURNING *`,
    [id, data.statut ?? null, data.note_interne !== undefined, data.note_interne ?? null]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Demande introuvable.' });
  res.json({ item: rows[0] });
});

// --- Exports CSV ------------------------------------------------------------------------------------------
const date = (value) => (value ? new Date(value).toLocaleString('fr-FR', { timeZone: TZ }) : '');
const labels = (dict) => (keys) => (keys || []).map((key) => dict[key] || key);

const EXPORTS = {
  reservations: [
    { label: 'Référence', value: (r) => r.reference },
    { label: 'Date', value: (r) => date(r.created_at) },
    { label: 'Statut', value: (r) => STATUTS[r.statut] },
    { label: 'Pack', value: (r) => PACKS[r.pack]?.label },
    { label: 'Tarif HT (€)', value: (r) => PACKS[r.pack]?.prix },
    { label: 'Entreprise', value: (r) => r.entreprise },
    { label: 'Secteur', value: (r) => r.secteur },
    { label: 'Pavillon souhaité', value: (r) => PAVILLONS[r.pavillon] },
    { label: 'Pays', value: (r) => r.pays },
    { label: 'Ville', value: (r) => r.ville },
    { label: 'Contact', value: (r) => r.contact_nom },
    { label: 'Fonction', value: (r) => r.contact_fonction },
    { label: 'E-mail', value: (r) => r.email },
    { label: 'Téléphone', value: (r) => r.telephone },
    { label: 'Site web', value: (r) => r.site_web },
    { label: 'Message', value: (r) => r.message },
    { label: 'Note interne', value: (r) => r.note_interne },
  ],
  inscriptions: [
    { label: 'Référence', value: (r) => r.reference },
    { label: 'Date', value: (r) => date(r.created_at) },
    { label: 'Prénom', value: (r) => r.prenom },
    { label: 'Nom', value: (r) => r.nom },
    { label: 'E-mail', value: (r) => r.email },
    { label: 'Téléphone', value: (r) => r.telephone },
    { label: 'Ville', value: (r) => r.ville },
    { label: 'Profil', value: (r) => PROFILS[r.profil] },
    { label: 'Jours', value: (r) => labels(JOURS)(r.jours) },
    { label: 'Centres d’intérêt', value: (r) => labels(INTERETS)(r.interets) },
    { label: 'Newsletter', value: (r) => (r.newsletter ? 'Oui' : 'Non') },
  ],
  messages: [
    { label: 'Date', value: (r) => date(r.created_at) },
    { label: 'Type de demande', value: (r) => SUJETS[r.sujet] },
    { label: 'Statut', value: (r) => STATUTS_DEMANDE[r.statut] },
    { label: 'Nom', value: (r) => r.nom },
    { label: 'E-mail', value: (r) => r.email },
    { label: 'Téléphone', value: (r) => r.telephone },
    { label: 'Message', value: (r) => r.message },
    { label: 'Note interne', value: (r) => r.note_interne },
  ],
  // Le lien de désinscription sert à l'outil d'envoi de la newsletter (un lien personnel par abonné).
  newsletter: [
    { label: 'E-mail', value: (r) => r.email },
    { label: 'Source', value: (r) => (r.source === 'inscription' ? 'Inscription visiteur' : 'Site') },
    { label: 'Date du consentement', value: (r) => date(r.created_at) },
    { label: 'Texte accepté', value: (r) => r.consentement_texte },
    { label: 'Lien de désinscription', value: (r) => emails.desinscriptionLink(r.desinscription_token) },
  ],
};

router.get('/export/:resource', async (req, res) => {
  const columns = EXPORTS[req.params.resource];
  const resource = RESOURCES[req.params.resource];
  if (!columns || !resource) return res.status(404).json({ message: 'Export inconnu.' });
  if (!canSee(req.admin, resource.onglet)) return res.status(403).json({ message: 'Vous n’avez pas accès à cette rubrique.' });
  const { where, params } = buildWhere(resource, req.query);
  const { rows } = await pool.query(`SELECT * FROM ${resource.table} ${where} ORDER BY created_at DESC`, params);
  const today = new Date().toISOString().slice(0, 10);
  const filename = req.params.resource === 'messages' ? 'demandes' : req.params.resource;
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ebena-${filename}-${today}.csv"`);
  res.send(toCsv(columns, rows));
});

// --- Équipe : l'administrateur principal invite des collaborateurs et choisit leurs onglets -----------------
const equipe = express.Router();
equipe.use(requirePrincipal);

const EQUIPE_COLUMNS = `id, email, nom, role, onglets, created_at, last_login_at, invitation_expires_at,
  CASE WHEN password_hash IS NOT NULL THEN 'actif'
       WHEN invitation_expires_at < now() THEN 'expire'
       ELSE 'invite' END AS statut`;

// Crée un lien (invitation ou nouveau mot de passe), l'envoie par e-mail et le renvoie si l'e-mail ne peut pas partir.
async function sendInvitation(admin, inviteur, reinitialisation) {
  const token = crypto.randomBytes(32).toString('base64url');
  const { rows } = await pool.query(
    `UPDATE admins SET invitation_hash = $2, invitation_expires_at = now() + make_interval(days => $3)
      WHERE id = $1 RETURNING invitation_expires_at`,
    [admin.id, hashToken(token), config.invitationJours]
  );
  const lien = `${config.siteUrl}/admin/invitation?jeton=${encodeURIComponent(token)}`;
  const mail = emails.invitation({
    nom: admin.nom,
    inviteur: inviteur.nom || inviteur.email,
    lien,
    onglets: admin.onglets.map((key) => ONGLETS[key]).filter(Boolean),
    expiresAt: rows[0].invitation_expires_at,
    reinitialisation,
  });
  const result = await sendMail({ to: admin.email, replyTo: inviteur.email, ...mail });
  return isMailConfigured() && result.sent ? { envoye: true } : { envoye: false, lien };
}

async function loadMember(id) {
  const { rows } = await pool.query(`SELECT ${EQUIPE_COLUMNS} FROM admins WHERE id = $1`, [id]);
  return rows[0] || null;
}

equipe.get('/', async (req, res) => {
  const { rows } = await pool.query(`SELECT ${EQUIPE_COLUMNS} FROM admins ORDER BY role = 'principal' DESC, created_at`);
  res.json({ items: rows, onglets: ONGLETS, mailConfigure: isMailConfigured() });
});

equipe.post('/', async (req, res) => {
  const { data, errors } = validate(invitationSchema, req.body);
  if (errors) return res.status(400).json({ message: 'Certains champs sont à corriger.', errors });

  // Compte actif tout de suite avec le mot de passe choisi par l'administrateur, qui le transmet lui-même
  // (jamais envoyé par e-mail). Le collaborateur peut le changer dans « Mon mot de passe ».
  const hash = await bcrypt.hash(data.password, 12);
  const { rows } = await pool.query(
    `INSERT INTO admins (email, nom, role, onglets, invited_by, password_hash) VALUES ($1, $2, 'collaborateur', $3, $4, $5)
     ON CONFLICT (email) DO NOTHING RETURNING id`,
    [data.email, data.nom, data.onglets, req.admin.id, hash]
  );
  if (!rows[0]) {
    return res.status(409).json({ message: 'Cette adresse a déjà un compte.', errors: { email: 'Cette adresse a déjà un compte.' } });
  }
  res.status(201).json({ item: await loadMember(rows[0].id), cree: true });
});

equipe.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
  const { data, errors } = validate(collaborateurUpdateSchema, req.body);
  if (errors) return res.status(400).json({ message: errors._ || 'Modification invalide.', errors });
  // Le schéma transforme un nom absent en null : on ne touche au nom que s'il est envoyé.
  const changeNom = Object.hasOwn(req.body, 'nom');

  const { rowCount } = await pool.query(
    `UPDATE admins SET nom = CASE WHEN $2::boolean THEN $3 ELSE nom END, onglets = COALESCE($4, onglets)
      WHERE id = $1 AND role = 'collaborateur'`,
    [id, changeNom, data.nom ?? null, data.onglets ?? null]
  );
  if (!rowCount) return res.status(404).json({ message: 'Collaborateur introuvable.' });
  res.json({ item: await loadMember(id) });
});

// Renvoie l'invitation (compte en attente) ou un lien pour choisir un nouveau mot de passe (compte actif).
equipe.post('/:id/lien', async (req, res) => {
  const id = parseId(req.params.id);
  const { rows } = await pool.query(
    `SELECT id, email, nom, onglets, password_hash IS NOT NULL AS actif FROM admins WHERE id = $1 AND role = 'collaborateur'`,
    [id]
  );
  if (!rows[0]) return res.status(404).json({ message: 'Collaborateur introuvable.' });
  const envoi = await sendInvitation(rows[0], req.admin, rows[0].actif);
  res.json({ item: await loadMember(id), ...envoi });
});

equipe.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ message: 'Identifiant invalide.' });
  const { rowCount } = await pool.query(`DELETE FROM admins WHERE id = $1 AND role = 'collaborateur'`, [id]);
  if (!rowCount) return res.status(404).json({ message: 'Collaborateur introuvable.' });
  res.json({ message: 'Accès retiré.' });
});

router.use('/equipe', equipe);

// --- Données personnelles : droits des personnes et durée de conservation ------------------------------------
const donnees = express.Router();
donnees.use(requireOnglet('donnees'));

const PERSONAL_TABLES = [
  { key: 'reservations', table: 'reservations', label: 'Demandes de stand' },
  { key: 'inscriptions', table: 'inscriptions', label: 'Inscriptions visiteurs' },
  { key: 'demandes', table: 'messages', label: 'Demandes (contact)' },
  { key: 'newsletter', table: 'newsletter', label: 'Newsletter' },
];
// La newsletter est gardée jusqu'à la désinscription : elle n'entre pas dans la purge.
const RETENTION_TABLES = PERSONAL_TABLES.filter((item) => item.key !== 'newsletter');

const journal = (req, action, cible, detail) =>
  pool.query('INSERT INTO journal_donnees (action, cible, detail, admin_email) VALUES ($1, $2, $3, $4)', [
    action,
    cible,
    detail,
    req.admin.email,
  ]);

async function findPerson(address) {
  const results = await Promise.all(
    PERSONAL_TABLES.map(({ table }) => pool.query(`SELECT * FROM ${table} WHERE lower(email) = $1 ORDER BY created_at`, [address]))
  );
  return Object.fromEntries(
    PERSONAL_TABLES.map(({ key }, index) => [key, results[index].rows.map(({ desinscription_token, ...row }) => row)])
  );
}

const readEmail = (req, res) => {
  // L'adresse arrive dans le corps de la requête, jamais dans l'URL (qui finit dans les journaux du serveur).
  const { data, errors } = validate(rechercheDonneesSchema, { email: req.body?.email });
  if (errors) {
    res.status(400).json({ message: errors.email, errors });
    return null;
  }
  return data.email;
};

donnees.post('/recherche', async (req, res) => {
  const address = readEmail(req, res);
  if (!address) return;
  res.json({ email: address, resultats: await findPerson(address) });
});

// Droit d'accès : toutes les données de la personne, dans un fichier à lui transmettre.
donnees.post('/export', async (req, res) => {
  const address = readEmail(req, res);
  if (!address) return;
  const resultats = await findPerson(address);
  const total = Object.values(resultats).reduce((sum, rows) => sum + rows.length, 0);
  await journal(req, 'acces', maskEmail(address), `${total} élément(s) exporté(s)`);
  const payload = {
    responsable: 'Association Art à Conter — ÉBËNA 2027',
    date: new Date().toISOString(),
    personne: address,
    donnees: Object.fromEntries(PERSONAL_TABLES.map(({ key, label }) => [label, resultats[key]])),
  };
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="ebena-donnees-${new Date().toISOString().slice(0, 10)}.json"`);
  res.send(JSON.stringify(payload, null, 2));
});

// Droit à l'effacement : tout ce qui concerne l'adresse, dans toutes les tables, en une fois.
donnees.post('/suppression', async (req, res) => {
  const address = readEmail(req, res);
  if (!address) return;
  const client = await pool.connect();
  const counts = {};
  try {
    await client.query('BEGIN');
    for (const { key, table } of PERSONAL_TABLES) {
      const { rowCount } = await client.query(`DELETE FROM ${table} WHERE lower(email) = $1`, [address]);
      counts[key] = rowCount;
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  const detail = PERSONAL_TABLES.filter(({ key }) => counts[key])
    .map(({ key, label }) => `${label} : ${counts[key]}`)
    .join(', ');
  await journal(req, 'suppression', maskEmail(address), detail || 'Aucune donnée trouvée');
  res.json({ supprimes: counts });
});

const retentionWhere = `created_at < now() - make_interval(months => $1)`;

donnees.get('/conservation', async (req, res) => {
  const results = await Promise.all(
    RETENTION_TABLES.map(({ table }) =>
      pool.query(`SELECT count(*)::int AS total, min(created_at) AS plus_ancien FROM ${table} WHERE ${retentionWhere}`, [
        config.conservationMois,
      ])
    )
  );
  res.json({
    mois: config.conservationMois,
    tables: RETENTION_TABLES.map(({ key, label }, index) => ({ key, label, aPurger: results[index].rows[0].total })),
  });
});

donnees.post('/purge', async (req, res) => {
  const counts = {};
  for (const { key, table } of RETENTION_TABLES) {
    const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE ${retentionWhere}`, [config.conservationMois]);
    counts[key] = rowCount;
  }
  const detail = RETENTION_TABLES.map(({ key, label }) => `${label} : ${counts[key]}`).join(', ');
  await journal(req, 'purge', `Plus de ${config.conservationMois} mois`, detail);
  res.json({ supprimes: counts });
});

donnees.get('/journal', async (req, res) => {
  const { rows } = await pool.query('SELECT id, action, cible, detail, admin_email, created_at FROM journal_donnees ORDER BY created_at DESC LIMIT 100');
  res.json({ items: rows });
});

router.use('/donnees', donnees);

// Agenda, actualités, partenaires et images du site
router.use(contenus.adminRouter);

module.exports = router;
