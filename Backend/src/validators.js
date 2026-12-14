const { z } = require('zod');
const {
  PACKS,
  PAVILLONS,
  INTERETS,
  PROFILS,
  JOURS,
  SUJETS,
  STATUTS,
  STATUTS_DEMANDE,
  ONGLETS,
  ESPACES,
  STATUTS_ACTIVITE,
  CATEGORIES_ACTUALITE,
  CATEGORIES_PARTENAIRE,
} = require('./constants');

const keys = (obj) => Object.keys(obj);

const required = (label, max = 160) =>
  z
    .string({ error: `${label} est obligatoire.` })
    .trim()
    .min(1, `${label} est obligatoire.`)
    .max(max, `${max} caractères maximum.`);

const optional = (max = 160) =>
  z
    .string({ error: 'Valeur invalide.' })
    .trim()
    .max(max, `${max} caractères maximum.`)
    .optional()
    .nullable()
    .transform((value) => value || null);

const email = z
  .string({ error: 'L’adresse e-mail est obligatoire.' })
  .trim()
  .toLowerCase()
  .min(1, 'L’adresse e-mail est obligatoire.')
  .max(254, 'Adresse e-mail trop longue.')
  .pipe(z.email({ error: 'Adresse e-mail invalide.' }));

const PHONE = /^\+?[\d\s().-]{6,40}$/;

const phoneRequired = z
  .string({ error: 'Le téléphone est obligatoire.' })
  .trim()
  .min(1, 'Le téléphone est obligatoire.')
  .regex(PHONE, 'Numéro de téléphone invalide.');

const phoneOptional = z
  .string({ error: 'Numéro de téléphone invalide.' })
  .trim()
  .optional()
  .nullable()
  .refine((value) => !value || PHONE.test(value), 'Numéro de téléphone invalide.')
  .transform((value) => value || null);

const consent = z.literal(true, { error: 'Vous devez accepter l’utilisation de vos données pour continuer.' });

const reservationSchema = z.object({
  pack: z.enum(keys(PACKS), { error: 'Choisissez un pack.' }),
  entreprise: required('Le nom de l’entreprise', 200),
  secteur: optional(120),
  pavillon: z
    .enum(keys(PAVILLONS), { error: 'Pavillon inconnu.' })
    .optional()
    .nullable()
    .transform((value) => value || 'indecis'),
  pays: optional(120),
  ville: optional(120),
  contact_nom: required('Le nom du contact', 160),
  contact_fonction: optional(120),
  email,
  telephone: phoneRequired,
  site_web: optional(300),
  message: optional(3000),
  consentement: consent,
});

const inscriptionSchema = z.object({
  prenom: required('Le prénom', 100),
  nom: required('Le nom', 100),
  email,
  telephone: phoneOptional,
  ville: optional(120),
  profil: z.enum(keys(PROFILS), { error: 'Choisissez votre profil.' }),
  jours: z
    .array(z.enum(keys(JOURS)), { error: 'Sélectionnez au moins un jour.' })
    .min(1, 'Sélectionnez au moins un jour.')
    .transform((jours) => [...new Set(jours)].sort()),
  interets: z
    .array(z.enum(keys(INTERETS)), { error: 'Centres d’intérêt invalides.' })
    .optional()
    .default([])
    .transform((items) => [...new Set(items)]),
  newsletter: z.boolean({ error: 'Valeur invalide.' }).optional().default(false),
  consentement: consent,
});

const contactSchema = z.object({
  nom: required('Le nom', 160),
  email,
  telephone: phoneOptional,
  sujet: z.enum(keys(SUJETS), { error: 'Choisissez un sujet.' }),
  message: required('Le message', 5000).refine((value) => value.length >= 10, 'Votre message est un peu court (10 caractères minimum).'),
  consentement: consent,
});

const newsletterSchema = z.object({
  email,
  source: z.string().trim().max(40).optional().default('site'),
});

const loginSchema = z.object({
  email,
  password: z.string({ error: 'Le mot de passe est obligatoire.' }).min(1, 'Le mot de passe est obligatoire.').max(200),
});

const reservationUpdateSchema = z
  .object({
    statut: z.enum(keys(STATUTS), { error: 'Statut inconnu.' }).optional(),
    note_interne: z.string().trim().max(3000).optional().nullable(),
  })
  .refine((value) => value.statut !== undefined || value.note_interne !== undefined, 'Aucune modification fournie.');

const messageUpdateSchema = z
  .object({
    statut: z.enum(keys(STATUTS_DEMANDE), { error: 'Statut inconnu.' }).optional(),
    note_interne: z.string().trim().max(3000).optional().nullable(),
  })
  .refine((value) => value.statut !== undefined || value.note_interne !== undefined, 'Aucune modification fournie.');

const desinscriptionSchema = z.object({
  jeton: z.string({ error: 'Lien invalide.' }).trim().min(16, 'Lien invalide.').max(200, 'Lien invalide.'),
});

// --- Comptes du back-office ---
const motDePasse = z
  .string({ error: 'Le mot de passe est obligatoire.' })
  .min(10, 'Le mot de passe doit contenir au moins 10 caractères.')
  .max(200, '200 caractères maximum.');

const onglets = z
  .array(z.enum(keys(ONGLETS)), { error: 'Rubriques invalides.' })
  .transform((items) => [...new Set(items)]);

// Nouveau collaborateur : l'administrateur choisit son mot de passe (le collaborateur peut le changer ensuite).
const invitationSchema = z.object({
  email,
  nom: optional(120),
  onglets,
  password: motDePasse,
});

const collaborateurUpdateSchema = z
  .object({ nom: optional(120), onglets: onglets.optional() })
  .refine((value) => value.nom !== null || value.onglets !== undefined, 'Aucune modification fournie.');

const accepterInvitationSchema = z.object({
  jeton: z.string({ error: 'Lien invalide.' }).trim().min(16, 'Lien invalide.').max(200, 'Lien invalide.'),
  nom: required('Votre nom', 120),
  password: motDePasse,
});

const compteUpdateSchema = z.object({ nom: required('Votre nom', 120) });

const changerMotDePasseSchema = z.object({
  actuel: z.string({ error: 'Le mot de passe actuel est obligatoire.' }).min(1, 'Le mot de passe actuel est obligatoire.').max(200),
  nouveau: motDePasse,
});

const rechercheDonneesSchema = z.object({ email });

// --- Contenus du site (agenda, actualités, partenaires) ---
const HEURE = /^([01]\d|2[0-3]):[0-5]\d$/;
const heure = z
  .string({ error: 'Heure invalide.' })
  .trim()
  .optional()
  .nullable()
  .refine((value) => !value || HEURE.test(value), 'Heure invalide (format 14:30).')
  .transform((value) => value || null);

// Image du site (/images/…) ou envoyée depuis le back-office (/api/medias/12) : jamais d'adresse externe.
const IMAGE = /^\/(images\/[\w-]+(\/[\w-]+)*\.(webp|jpe?g|png|svg)|api\/medias\/\d+)$/;
const image = optional(300).refine((value) => !value || IMAGE.test(value), 'Image invalide.');

const lien = optional(300).refine((value) => !value || /^https?:\/\/[^\s<>"]+$/i.test(value), 'Adresse web invalide (elle doit commencer par https://).');

const agendaSchema = z
  .object({
    titre: required('Le titre', 200),
    // N'importe quelle date (avant, pendant ou après le salon)
    jour: z
      .string({ error: 'Choisissez une date.' })
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choisissez une date.')
      .refine((value) => {
        const date = new Date(`${value}T00:00:00Z`);
        return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) && value >= '2020-01-01' && value <= '2100-12-31';
      }, 'Date invalide.'),
    heure_debut: heure,
    heure_fin: heure,
    espace: z
      .enum(keys(ESPACES), { error: 'Espace inconnu.' })
      .optional()
      .nullable()
      .transform((value) => value || null),
    // Saisi librement (des suggestions sont proposées dans le back-office)
    type: required('Le type d’activité', 80),
    lieu: optional(160),
    intervenants: optional(400),
    description: optional(3000),
    statut: z.enum(keys(STATUTS_ACTIVITE), { error: 'Statut inconnu.' }),
    publie: z.boolean({ error: 'Valeur invalide.' }),
  })
  .refine((value) => !value.heure_fin || (value.heure_debut && value.heure_fin > value.heure_debut), {
    path: ['heure_fin'],
    message: 'L’heure de fin doit suivre l’heure de début.',
  });

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// Lien YouTube ou Vimeo → fournisseur et identifiant de la vidéo (lue ensuite sans cookie publicitaire).
function parseVideo(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^(www\.|m\.)/, '');
  const youtube = /^[\w-]{11}$/;
  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1, 12);
    return youtube.test(id) ? { fournisseur: 'youtube', id } : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = parsed.searchParams.get('v') || parsed.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1];
    return id && youtube.test(id) ? { fournisseur: 'youtube', id } : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parsed.pathname.match(/(?:^|\/)(\d{6,12})(?:\/|$)/)?.[1];
    return id ? { fournisseur: 'vimeo', id } : null;
  }
  return null;
}

const galerieItem = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('image'),
    url: z.string().regex(/^\/api\/medias\/\d+$/, 'Image invalide.'),
    alt: z
      .string({ error: 'Décrivez chaque photo en quelques mots.' })
      .trim()
      .min(1, 'Décrivez chaque photo en quelques mots (lu par les lecteurs d’écran).')
      .max(300, '300 caractères maximum.'),
  }),
  // Vidéo MP4 envoyée depuis le back-office (nom de fichier généré à l'envoi)
  z.object({
    type: z.literal('fichier'),
    url: z.string().regex(/^\/api\/videos\/[0-9a-f-]{36}\.mp4$/, 'Vidéo invalide.'),
    titre: optional(200),
  }),
  z
    .object({
      type: z.literal('video'),
      url: z.string().trim().max(300),
      titre: optional(200),
    })
    .transform((value, ctx) => {
      const video = parseVideo(value.url);
      if (!video) {
        ctx.addIssue({ code: 'custom', message: 'Lien vidéo non reconnu : collez l’adresse d’une vidéo YouTube ou Vimeo.' });
        return z.NEVER;
      }
      return { type: 'video', url: value.url, titre: value.titre, ...video };
    }),
]);

const actualiteSchema = z
  .object({
    titre: required('Le titre', 200),
    slug: optional(120).refine((value) => !value || SLUG.test(value), 'Lettres minuscules, chiffres et tirets uniquement.'),
    categorie: z.enum(keys(CATEGORIES_ACTUALITE), { error: 'Choisissez une catégorie.' }),
    chapo: optional(400),
    contenu: z.string({ error: 'Texte invalide.' }).trim().max(60000, '60 000 caractères maximum.').default(''),
    image,
    image_alt: optional(300),
    medias: z.array(galerieItem, { error: 'Galerie invalide.' }).max(40, '40 photos ou vidéos maximum.').default([]),
    publie: z.boolean({ error: 'Valeur invalide.' }),
    publie_le: z
      .string({ error: 'Date invalide.' })
      .optional()
      .nullable()
      .refine((value) => !value || !Number.isNaN(Date.parse(value)), 'Date invalide.')
      .transform((value) => (value ? new Date(value) : null)),
  })
  .refine((value) => !value.image || value.image_alt, {
    path: ['image_alt'],
    message: 'Décrivez l’image en quelques mots (lu par les lecteurs d’écran).',
  });

const partenaireSchema = z.object({
  nom: required('Le nom', 200),
  categorie: z.enum(keys(CATEGORIES_PARTENAIRE), { error: 'Choisissez une catégorie.' }),
  logo: image,
  lien,
  publie: z.boolean({ error: 'Valeur invalide.' }),
});

const ordreSchema = z.object({
  ids: z.array(z.number().int().positive(), { error: 'Ordre invalide.' }).min(1).max(500),
});

// Retourne { data } si valide, sinon { errors: { champ: message } } (premier message par champ).
function validate(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (result.success) return { data: result.data };
  const errors = {};
  for (const issue of result.error.issues) {
    const field = issue.path.length ? String(issue.path[0]) : '_';
    if (!errors[field]) errors[field] = issue.message;
  }
  return { errors };
}

module.exports = {
  validate,
  reservationSchema,
  inscriptionSchema,
  contactSchema,
  newsletterSchema,
  loginSchema,
  reservationUpdateSchema,
  messageUpdateSchema,
  desinscriptionSchema,
  invitationSchema,
  collaborateurUpdateSchema,
  accepterInvitationSchema,
  compteUpdateSchema,
  changerMotDePasseSchema,
  rechercheDonneesSchema,
  agendaSchema,
  actualiteSchema,
  partenaireSchema,
  ordreSchema,
};
