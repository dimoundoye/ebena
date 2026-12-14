import { useEffect, useState } from 'react';
import { api } from './api.js';
import { PARTENAIRES } from '../data/site.js';

// Contenu publié depuis le back-office (agenda, actualités, partenaires). Les réponses sont gardées
// le temps de la visite : revenir sur une page ne relance pas la requête.
const cache = new Map();

export function useContenu(path) {
  const [state, setState] = useState(() => (cache.has(path) ? { data: cache.get(path), loading: false, error: null } : { data: null, loading: true, error: null }));

  useEffect(() => {
    if (cache.has(path)) {
      setState({ data: cache.get(path), loading: false, error: null });
      return undefined;
    }
    const controller = new AbortController();
    setState({ data: null, loading: true, error: null });
    api(path, { signal: controller.signal })
      .then((data) => {
        cache.set(path, data);
        setState({ data, loading: false, error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ data: null, loading: false, error });
      });
    return () => controller.abort();
  }, [path]);

  return state;
}

// Liste de départ, au format de l'API, affichée si l'API ne répond pas (site hébergé sans API).
const logo = (slug) => `/images/partenaires/${slug}.webp`;
const FALLBACK = [
  ...PARTENAIRES.institutions.map((item) => ({ id: item.slug, nom: item.name, categorie: 'institutions', logo: logo(item.slug), lien: null })),
  ...PARTENAIRES.partenaires.map((item) => ({ id: item.slug, nom: item.name, categorie: 'partenaires', logo: logo(item.slug), lien: null })),
];

// Partenaires affichés : ceux du back-office, sinon la liste de départ. Tant que la réponse n'est pas
// arrivée, rien n'est affiché (pas de logos qui changent sous les yeux).
export function usePartenaires() {
  const { data, loading, error } = useContenu('/partenaires');
  if (loading) return { items: [], loading: true };
  return { items: error ? FALLBACK : data.items, loading: false };
}
