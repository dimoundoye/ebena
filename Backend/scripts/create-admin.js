// Crée ou met à jour un compte du back-office (et remplace son mot de passe).
// Usage : npm run create-admin -- admin@exemple.com "MotDePasseSolide" "Prénom Nom" [--principal]
// --principal : en fait l'administrateur principal (secours si le principal a perdu son accès) ;
// l'ancien principal redevient collaborateur avec accès à tous les onglets.
const bcrypt = require('bcryptjs');
const pool = require('../src/db');
const { migrate } = require('../src/migrate');
const { ONGLETS } = require('../src/constants');

async function main() {
  const args = process.argv.slice(2);
  const principal = args.includes('--principal');
  const [email, password, nom = 'Administrateur'] = args.filter((arg) => arg !== '--principal');
  if (!email || !password) {
    console.error('Usage : npm run create-admin -- <email> <mot-de-passe> ["Prénom Nom"] [--principal]');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Le mot de passe doit contenir au moins 10 caractères.');
    process.exit(1);
  }

  await migrate();
  const address = email.trim().toLowerCase();
  const hash = await bcrypt.hash(password, 12);
  // Un nouveau compte créé ainsi voit tous les onglets ; le mot de passe change, donc les sessions ouvertes se ferment.
  await pool.query(
    `INSERT INTO admins (email, password_hash, nom, onglets) VALUES ($1, $2, $3, $4)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, nom = EXCLUDED.nom,
       invitation_hash = NULL, invitation_expires_at = NULL, session_version = admins.session_version + 1`,
    [address, hash, nom, Object.keys(ONGLETS)]
  );
  if (principal) {
    await pool.query(`UPDATE admins SET role = 'collaborateur', onglets = $1 WHERE role = 'principal' AND email <> $2`, [Object.keys(ONGLETS), address]);
    await pool.query(`UPDATE admins SET role = 'principal' WHERE email = $1`, [address]);
  }
  console.log(`Compte ${principal ? 'administrateur principal' : 'admin'} prêt : ${address}`);
}

main()
  .catch((err) => {
    console.error('Erreur :', err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
