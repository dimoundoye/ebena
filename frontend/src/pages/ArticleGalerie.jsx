// Galerie d'une actualité : photos (agrandies au clic, navigation au clavier) et vidéos YouTube / Vimeo.
// Les vidéos ne chargent rien chez YouTube ou Vimeo avant le clic du visiteur (aucun traceur avant son choix).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, X } from 'lucide-react';
import { embedUrl, FOURNISSEURS } from '../lib/video.js';

// Vidéo MP4 hébergée par le site : lecteur du navigateur, rien n'est téléchargé avant la lecture
// hormis le début du fichier (image et durée).
function Fichier({ item }) {
  return (
    <figure className="galerie-video">
      <div className="galerie-video__frame">
        <video src={`${item.url}#t=0.1`} controls preload="metadata" playsInline aria-label={item.titre || 'Vidéo'}>
          <a href={item.url}>Télécharger la vidéo</a>
        </video>
      </div>
      {item.titre && <figcaption className="galerie-video__caption">{item.titre}</figcaption>}
    </figure>
  );
}

function Video({ item }) {
  const [playing, setPlaying] = useState(false);
  const fournisseur = FOURNISSEURS[item.fournisseur];
  const titre = item.titre || `Vidéo ${fournisseur}`;
  return (
    <figure className="galerie-video">
      <div className="galerie-video__frame">
        {playing ? (
          <iframe
            src={embedUrl(item)}
            title={titre}
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" className="galerie-video__poster" onClick={() => setPlaying(true)}>
            <span className="galerie-video__play" aria-hidden="true">
              <Play />
            </span>
            <span className="galerie-video__label">
              <strong>{titre}</strong>
              <small>Lire la vidéo sur {fournisseur} : la lecture peut déposer des cookies de {fournisseur}.</small>
            </span>
          </button>
        )}
      </div>
    </figure>
  );
}

function Lightbox({ photos, index, onIndex, onClose }) {
  const dialogRef = useRef(null);
  const photo = photos[index];
  const go = useCallback((step) => onIndex((index + step + photos.length) % photos.length), [index, photos.length, onIndex]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    const onKey = (event) => {
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    dialog.addEventListener('keydown', onKey);
    return () => dialog.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <dialog
      ref={dialogRef}
      className="lightbox"
      aria-label="Photo agrandie"
      onClose={onClose}
      onClick={(event) => event.target === event.currentTarget && dialogRef.current.close()}
    >
      <figure className="lightbox__figure">
        <img src={photo.url} alt={photo.alt} />
        <figcaption>
          {photo.alt}
          {photos.length > 1 && (
            <span className="lightbox__count">
              {index + 1} / {photos.length}
            </span>
          )}
        </figcaption>
      </figure>
      <button type="button" className="lightbox__button lightbox__close" onClick={() => dialogRef.current.close()} aria-label="Fermer">
        <X aria-hidden="true" />
      </button>
      {photos.length > 1 && (
        <>
          <button type="button" className="lightbox__button lightbox__prev" onClick={() => go(-1)} aria-label="Photo précédente">
            <ChevronLeft aria-hidden="true" />
          </button>
          <button type="button" className="lightbox__button lightbox__next" onClick={() => go(1)} aria-label="Photo suivante">
            <ChevronRight aria-hidden="true" />
          </button>
        </>
      )}
    </dialog>
  );
}

export default function ArticleGalerie({ medias }) {
  const [open, setOpen] = useState(null);
  const photos = medias.filter((item) => item.type === 'image');
  const videos = medias.filter((item) => item.type === 'video' || item.type === 'fichier');
  if (!medias.length) return null;

  return (
    <section className="article-galerie" aria-label="Photos et vidéos">
      {videos.map((item) => (
        item.type === 'fichier' ? <Fichier key={item.url} item={item} /> : <Video key={`${item.fournisseur}-${item.id}`} item={item} />
      ))}
      {photos.length > 0 && (
        <ul className={`galerie-photos galerie-photos--${Math.min(photos.length, 3)}`}>
          {photos.map((photo, index) => (
            <li key={photo.url}>
              <button type="button" className="galerie-photos__item" onClick={() => setOpen(index)} aria-label={`Agrandir la photo : ${photo.alt}`}>
                <img src={photo.url} alt={photo.alt} loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {open !== null && <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}
