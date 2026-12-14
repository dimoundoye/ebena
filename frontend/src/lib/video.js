// Vidéos YouTube / Vimeo : même lecture du lien que le Backend (validators.js, parseVideo).
export function parseVideo(url) {
  let parsed;
  try {
    parsed = new URL(url.trim());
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

export const FOURNISSEURS = { youtube: 'YouTube', vimeo: 'Vimeo' };

// Lecteur intégré sans cookie publicitaire (YouTube nocookie, Vimeo « do not track »), lancé au clic.
export const embedUrl = ({ fournisseur, id }) =>
  fournisseur === 'youtube' ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${id}?autoplay=1&dnt=1`;
