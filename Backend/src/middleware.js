const jwt = require('jsonwebtoken');
const { rateLimit } = require('express-rate-limit');
const config = require('./config');
const pool = require('./db');
const { ONGLETS } = require('./constants');

const ADMIN_COOKIE = 'ebena_admin';

function adminCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.cookieSecure,
    path: '/api',
    maxAge: config.adminSessionHours * 60 * 60 * 1000,
  };
}

const sessionExpired = (res) => {
  const { maxAge, ...clearOptions } = adminCookieOptions();
  res.clearCookie(ADMIN_COOKIE, clearOptions);
  return res.status(401).json({ message: 'Session expirée. Reconnectez-vous.' });
};

// Jeton de session : l'identifiant du compte et la version de session (changée avec le mot de passe).
function signAdminSession(admin) {
  return jwt.sign({ sub: String(admin.id), v: admin.session_version }, config.jwtSecret, {
    expiresIn: `${config.adminSessionHours}h`,
  });
}

// Le compte est relu à chaque requête : un collaborateur retiré, ou dont les onglets changent,
// est pris en compte immédiatement, sans attendre la fin de sa session.
async function requireAdmin(req, res, next) {
  const token = req.cookies?.[ADMIN_COOKIE];
  if (!token) return sessionExpired(res);
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return sessionExpired(res);
  }
  const { rows } = await pool.query(
    `SELECT id, email, nom, role, onglets, session_version FROM admins WHERE id = $1 AND password_hash IS NOT NULL`,
    [Number(payload.sub)]
  );
  const admin = rows[0];
  if (!admin || admin.session_version !== payload.v) return sessionExpired(res);
  admin.onglets = admin.role === 'principal' ? Object.keys(ONGLETS) : admin.onglets.filter((key) => key in ONGLETS);
  req.admin = admin;
  return next();
}

const canSee = (admin, onglet) => admin.onglets.includes(onglet);

// Réserve une route aux comptes qui ont accès à l'onglet.
const requireOnglet = (onglet) => (req, res, next) =>
  canSee(req.admin, onglet) ? next() : res.status(403).json({ message: 'Vous n’avez pas accès à cette rubrique.' });

const requirePrincipal = (req, res, next) =>
  req.admin.role === 'principal' ? next() : res.status(403).json({ message: 'Réservé à l’administrateur principal.' });

const limitMessage = (message) => ({ message });

// Formulaires publics : un compteur par formulaire et par IP, assez large pour un Wi-Fi partagé
// (accueil du salon, bureaux) mais suffisant pour bloquer l'envoi massif.
const formLimiter = () =>
  rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: config.formRateLimit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: limitMessage('Trop de demandes envoyées. Réessayez dans quelques minutes.'),
  });

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: limitMessage('Trop de tentatives de connexion. Réessayez dans 15 minutes.'),
});

// Champ piège invisible pour les humains : s'il est rempli, c'est un robot.
const isBot = (body) => Boolean(body && typeof body.website === 'string' && body.website.trim());

module.exports = {
  ADMIN_COOKIE,
  adminCookieOptions,
  signAdminSession,
  requireAdmin,
  requireOnglet,
  requirePrincipal,
  canSee,
  formLimiter,
  loginLimiter,
  isBot,
};
