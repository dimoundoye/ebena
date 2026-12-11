const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const pool = require('./db');
const config = require('./config');
const { ONGLETS } = require('./constants');

async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(schema);
  await seedAdmin();
  await ensurePrincipal();
}

// Crée le premier compte admin à partir de ADMIN_EMAIL / ADMIN_PASSWORD si aucun n'existe encore.
async function seedAdmin() {
  const { email, password } = config.seedAdmin;
  if (!email || !password) return;

  const { rows } = await pool.query('SELECT count(*)::int AS total FROM admins');
  if (rows[0].total > 0) return;

  const hash = await bcrypt.hash(password, 12);
  await pool.query(`INSERT INTO admins (email, password_hash, nom, role) VALUES ($1, $2, $3, 'principal')`, [
    email.trim().toLowerCase(),
    hash,
    'Administrateur',
  ]);
  console.info(`[db] Compte admin initial créé pour ${email}.`);
}

// Il faut toujours un administrateur principal. Lors du passage aux comptes avec onglets, le compte
// ADMIN_EMAIL (à défaut, le plus ancien) le devient ; les autres comptes existants gardent l'accès à tout.
async function ensurePrincipal() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`SELECT 1 FROM admins WHERE role = 'principal' FOR UPDATE`);
    if (rows.length) return await client.query('ROLLBACK');

    const email = (config.seedAdmin.email || '').trim().toLowerCase();
    const { rows: promoted } = await client.query(
      `UPDATE admins SET role = 'principal'
        WHERE id = (SELECT id FROM admins WHERE password_hash IS NOT NULL ORDER BY (email = $1) DESC, id LIMIT 1)
        RETURNING email`,
      [email]
    );
    if (!promoted.length) return await client.query('ROLLBACK');

    await client.query(`UPDATE admins SET onglets = $1 WHERE role = 'collaborateur'`, [Object.keys(ONGLETS)]);
    await client.query('COMMIT');
    console.info(`[db] ${promoted[0].email} est l’administrateur principal du back-office.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { migrate };
