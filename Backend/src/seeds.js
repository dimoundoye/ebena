// Partenaires présents sur le site avant le back-office : insérés une seule fois dans la table
// `partenaires` (voir migrate.js). Ensuite, seule la base fait foi.
const logo = (slug) => `/images/partenaires/${slug}.webp`;

const PARTENAIRES_DEPART = [
  { categorie: 'institutions', nom: 'Nantes Métropole', logo: logo('nantes-metropole') },
  { categorie: 'institutions', nom: 'Ville de Nantes', logo: logo('ville-de-nantes') },
  { categorie: 'institutions', nom: 'Ministère du Tourisme, de la Culture et des Arts — République du Bénin', logo: logo('ministere-benin') },
  { categorie: 'institutions', nom: 'Ministère de la Culture, de l’Artisanat et du Tourisme (MCAT)', logo: logo('mcat-guinee') },
  { categorie: 'institutions', nom: 'Ministère de la Culture, du Tourisme et de l’Artisanat (MCTA)', logo: logo('mcta-guinee') },
  { categorie: 'partenaires', nom: 'Bénin Influence', logo: logo('benin-influence') },
  { categorie: 'partenaires', nom: 'La Coque Nomade Fraternité', logo: logo('la-coque-nomade') },
  { categorie: 'partenaires', nom: 'Urbain Moodmag', logo: logo('urbain-moodmag') },
  { categorie: 'partenaires', nom: 'La Maison de l’Afrique à Nantes', logo: logo('maison-de-l-afrique') },
  { categorie: 'partenaires', nom: 'Festival des 3 Continents', logo: logo('festival-3-continents') },
  { categorie: 'partenaires', nom: 'Programme Simandou 2040', logo: logo('simandou-2040') },
];

module.exports = { PARTENAIRES_DEPART };
