// Référentiels partagés par la validation, les e-mails et les exports.
// Garder les clés synchronisées avec frontend/src/data/site.js.

const PACKS = {
  silver: { label: 'Pack Silver', prix: 600, surface: '9 m²' },
  gold: { label: 'Pack Gold', prix: 1000, surface: '12 m²' },
  platinum: { label: 'Pack Platinum', prix: 1500, surface: '18 m²' },
};

const PAVILLONS = {
  memoire: 'Mémoires et histoires africaines',
  artisanat: 'Artisanat, design et mode',
  numerique: 'Innovation numérique',
  musique: 'Marché de la musique',
  agroalimentaire: 'Agroalimentaire',
  business: 'Africa Business Meeting',
  indecis: 'À définir avec l’équipe',
};

const INTERETS = {
  ...Object.fromEntries(Object.entries(PAVILLONS).filter(([key]) => key !== 'indecis')),
  scene: 'La Scène ÉBËNA (défilés, talks, showcases)',
};

const PROFILS = {
  visiteur: 'Grand public',
  professionnel: 'Professionnel / entreprise',
  entrepreneur: 'Entrepreneur / porteur de projet',
  investisseur: 'Investisseur',
  artiste: 'Artiste / créateur',
  etudiant: 'Étudiant / chercheur',
  presse: 'Presse / média',
  institution: 'Institution / collectivité',
};

const JOURS = {
  '2027-06-04': 'Vendredi 4 juin 2027',
  '2027-06-05': 'Samedi 5 juin 2027',
  '2027-06-06': 'Dimanche 6 juin 2027',
};

const SUJETS = {
  information: 'Information générale',
  exposer: 'Exposer au salon',
  professionnel: 'Espace professionnel / Africa Business Meeting',
  partenariat: 'Partenariat / sponsoring',
  presse: 'Presse / médias',
  benevolat: 'Bénévolat',
  autre: 'Autre',
};

const STATUTS = {
  nouveau: 'Nouveau',
  en_cours: 'En cours',
  confirme: 'Confirmé',
  annule: 'Annulé',
};

// Suivi des demandes du formulaire de contact
const STATUTS_DEMANDE = {
  nouveau: 'Nouveau',
  en_cours: 'En cours',
  traite: 'Traité',
};

// Onglets du back-office que l'administrateur principal peut ouvrir à un collaborateur.
// La vue d'ensemble est visible de tous (limitée aux onglets ouverts) ; l'onglet Équipe est réservé au principal.
const ONGLETS = {
  reservations: 'Demandes de stand',
  inscriptions: 'Inscriptions visiteurs',
  demandes: 'Demandes (contact)',
  newsletter: 'Newsletter',
  donnees: 'Données personnelles',
  agenda: 'Agenda',
  actualites: 'Actualités',
  partenaires: 'Partenaires',
};

// --- Contenus gérés depuis le back-office (agenda, actualités, partenaires) ---
// Garder synchronisé avec frontend/src/data/site.js.

// Espace où se tient une activité de l'agenda : un pavillon, la scène, ou tout le salon.
const ESPACES = { ...INTERETS, scene: 'La Scène ÉBËNA', salon: 'Tout le salon' };

const TYPES_ACTIVITE = {
  conference: 'Conférence / talk',
  table_ronde: 'Table ronde',
  showcase: 'Concert / showcase',
  defile: 'Défilé',
  atelier: 'Atelier',
  projection: 'Projection',
  rencontre: 'Rencontre professionnelle',
  exposition: 'Exposition',
  autre: 'Autre',
};

// Une activité provisoire est affichée avec la mention « à confirmer ».
const STATUTS_ACTIVITE = {
  provisoire: 'Provisoire',
  confirme: 'Confirmé',
};

const CATEGORIES_ACTUALITE = {
  annonce: 'Annonce',
  programmation: 'Programmation',
  portrait: 'Portrait',
  coulisses: 'Coulisses',
  pratique: 'Infos pratiques',
  presse: 'Presse',
};

const CATEGORIES_PARTENAIRE = {
  institutions: 'Institutions',
  partenaires: 'Partenaires et médias',
};

// Texte auquel l'abonné a consenti, gardé avec chaque inscription à la newsletter (preuve du consentement).
// Garder synchronisé avec les libellés des cases à cocher du site.
const CONSENTEMENTS_NEWSLETTER = {
  inscription: 'Je souhaite recevoir la newsletter d’ÉBËNA (programme, invités, informations pratiques).',
  site: 'Inscription volontaire à la newsletter d’ÉBËNA depuis le site.',
};

module.exports = {
  PACKS,
  PAVILLONS,
  INTERETS,
  PROFILS,
  JOURS,
  SUJETS,
  STATUTS,
  STATUTS_DEMANDE,
  ONGLETS,
  CONSENTEMENTS_NEWSLETTER,
  ESPACES,
  TYPES_ACTIVITE,
  STATUTS_ACTIVITE,
  CATEGORIES_ACTUALITE,
  CATEGORIES_PARTENAIRE,
};
