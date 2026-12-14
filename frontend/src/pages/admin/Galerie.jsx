// Galerie d'une actualité : plusieurs photos (envoyées, compressées), vidéos MP4 (envoyées dans le dossier
// du serveur) et vidéos YouTube / Vimeo (liens), dans l'ordre choisi. Chaque photo demande une courte description (lecteurs d'écran).
import { useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Film, ImagePlus, PlayCircle, Plus, Trash2, X } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { FOURNISSEURS, parseVideo } from '../../lib/video.js';
import { apiUrl } from '../../lib/api.js';
import { uploadImage } from './contenus.jsx';

const MAX = 40;
// Taille maximale d'une vidéo MP4 (VIDEO_MAX_MO du Backend, qui fait foi)
const VIDEO_MAX_MO = 200;

// Envoi d'une vidéo MP4 avec suivi de la progression (fetch ne la donne pas).
function uploadVideo(file, onProgress, xhrRef) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;
    xhr.open('POST', apiUrl('/admin/videos'));
    xhr.withCredentials = true;
    xhr.setRequestHeader('Content-Type', 'video/mp4');
    xhr.setRequestHeader('X-Nom-Fichier', encodeURIComponent(file.name.slice(0, 180)));
    xhr.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.round((event.loaded / event.total) * 100));
    const fail = (message, status) => reject(Object.assign(new Error(message), { status }));
    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }
      if (xhr.status === 201 && data?.url) resolve(data.url);
      else if (xhr.status === 413) fail(data?.message || `La vidéo dépasse ${VIDEO_MAX_MO} Mo.`, 413);
      else fail(data?.message || 'La vidéo n’a pas pu être envoyée. Réessayez.', xhr.status);
    };
    xhr.onerror = () => fail('Connexion interrompue pendant l’envoi de la vidéo. Réessayez.');
    xhr.onabort = () => fail('', 'abort');
    xhr.send(file);
  });
}

function Apercu({ item }) {
  if (item.type === 'image') return <img src={item.url} alt="" loading="lazy" />;
  if (item.type === 'fichier')
    return (
      <>
        <video src={`${item.url}#t=0.5`} preload="metadata" muted playsInline aria-hidden="true" />
        <Film aria-hidden="true" className="galerie-item__play" />
      </>
    );
  const video = item.fournisseur ? item : parseVideo(item.url);
  return video?.fournisseur === 'youtube' ? (
    <>
      <img src={`https://i.ytimg.com/vi/${video.id}/mqdefault.jpg`} alt="" loading="lazy" />
      <PlayCircle aria-hidden="true" className="galerie-item__play" />
    </>
  ) : (
    <span className="galerie-item__video">
      <PlayCircle aria-hidden="true" /> Vimeo
    </span>
  );
}

export default function GalerieField({ value, onChange, error }) {
  const navigate = useNavigate();
  const inputId = useId();
  const [progress, setProgress] = useState(null);
  const [problem, setProblem] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const mp4Id = useId();
  const xhrRef = useRef(null);
  const [videoProgress, setVideoProgress] = useState(null);

  const update = (index, patch) => onChange(value.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  const remove = (index) => onChange(value.filter((_, position) => position !== index));
  const move = (index, direction) => {
    const next = [...value];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    onChange(next);
  };

  // Les photos partent une par une ; celles déjà envoyées restent même si une autre échoue.
  const addPhotos = async (files) => {
    setProblem('');
    const list = [...files].slice(0, MAX - value.length);
    if (files.length > list.length) setProblem(`${MAX} photos ou vidéos maximum par actualité.`);
    let current = value;
    for (const [index, file] of list.entries()) {
      setProgress(`Envoi ${index + 1} / ${list.length}…`);
      try {
        const url = await uploadImage(file);
        current = [...current, { type: 'image', url, alt: '' }];
        onChange(current);
      } catch (err) {
        if (err.status === 401) return navigate('/admin/login', { replace: true });
        setProblem(err.message);
      }
    }
    setProgress(null);
    return undefined;
  };

  const addMp4 = async (file) => {
    setProblem('');
    if (!file) return undefined;
    if (value.length >= MAX) return setProblem(`${MAX} photos ou vidéos maximum par actualité.`);
    if (file.type && file.type !== 'video/mp4') return setProblem(`« ${file.name} » n’est pas une vidéo MP4. Exportez-la en MP4 (H.264) avant de l’envoyer.`);
    if (file.size > VIDEO_MAX_MO * 1024 * 1024) {
      return setProblem(`« ${file.name} » pèse ${Math.round(file.size / 1048576)} Mo : ${VIDEO_MAX_MO} Mo maximum. Exportez-la en 1080p ou 720p, ou publiez-la sur YouTube et collez le lien.`);
    }
    setVideoProgress(0);
    try {
      const url = await uploadVideo(file, setVideoProgress, xhrRef);
      onChange([...value, { type: 'fichier', url, titre: '' }]);
    } catch (err) {
      if (err.status === 401) return navigate('/admin/login', { replace: true });
      if (err.status !== 'abort') setProblem(err.message);
    } finally {
      xhrRef.current = null;
      setVideoProgress(null);
    }
    return undefined;
  };

  const addVideo = () => {
    setProblem('');
    if (!parseVideo(videoUrl)) {
      setProblem('Lien non reconnu : collez l’adresse d’une vidéo YouTube ou Vimeo (bouton « Partager » de la vidéo).');
      return;
    }
    if (value.length >= MAX) {
      setProblem(`${MAX} photos ou vidéos maximum par actualité.`);
      return;
    }
    onChange([...value, { type: 'video', url: videoUrl.trim(), titre: '' }]);
    setVideoUrl('');
  };

  const shownError = problem || error;
  return (
    <fieldset className={`field galerie ${shownError ? 'has-error' : ''}`}>
      <legend className="field__label">
        Galerie <span className="optional">(facultatif)</span>
      </legend>
      <p className="field__hint">{`Affichées sous le texte : d’abord les vidéos, puis les photos, chacune dans l’ordre de cette liste. Vidéo : un fichier MP4 de ${VIDEO_MAX_MO} Mo maximum (idéal pour moins de 3 minutes), ou un lien YouTube / Vimeo pour les vidéos longues.`}</p>

      {value.length > 0 && (
        <ol className="galerie__list">
          {value.map((item, index) => (
            <li key={`${item.url}-${index}`} className="galerie-item">
              <div className="galerie-item__thumb">
                <Apercu item={item} />
              </div>
              <label className="galerie-item__field">
                <span className="sr-only">{item.type === 'image' ? `Description de la photo ${index + 1}` : `Titre de la vidéo ${index + 1}`}</span>
                <input
                  className="input"
                  type="text"
                  value={(item.type === 'image' ? item.alt : item.titre) || ''}
                  onChange={(event) => update(index, item.type === 'image' ? { alt: event.target.value } : { titre: event.target.value })}
                  placeholder={
                    item.type === 'image'
                      ? 'Ce que montre la photo (obligatoire)'
                      : `Titre de la vidéo ${item.type === 'fichier' ? 'MP4' : FOURNISSEURS[item.fournisseur || parseVideo(item.url)?.fournisseur] || ''} (facultatif)`
                  }
                  maxLength={item.type === 'image' ? 300 : 200}
                />
              </label>
              <div className="galerie-item__actions">
                <button type="button" className="admin-icon-button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Avancer l’élément ${index + 1}`}>
                  <ArrowUp aria-hidden="true" />
                </button>
                <button type="button" className="admin-icon-button" onClick={() => move(index, 1)} disabled={index === value.length - 1} aria-label={`Reculer l’élément ${index + 1}`}>
                  <ArrowDown aria-hidden="true" />
                </button>
                <button type="button" className="admin-icon-button" onClick={() => remove(index)} aria-label={`Retirer l’élément ${index + 1} de la galerie`}>
                  <Trash2 aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="galerie__add">
        <label htmlFor={inputId} className={`btn btn--ghost btn--sm ${progress ? 'is-disabled' : ''}`}>
          <span className="btn__label">
            <span className="btn__text">{progress || 'Ajouter des photos'}</span>
          </span>
          <span className="btn__icon" aria-hidden="true">
            <ImagePlus />
          </span>
        </label>
        <input
          id={inputId}
          className="sr-only"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={Boolean(progress)}
          onChange={(event) => {
            addPhotos(event.target.files);
            event.target.value = '';
          }}
        />
        {videoProgress === null ? (
          <>
            <label htmlFor={mp4Id} className="btn btn--ghost btn--sm">
              <span className="btn__label">
                <span className="btn__text">Envoyer une vidéo MP4</span>
              </span>
              <span className="btn__icon" aria-hidden="true">
                <Film />
              </span>
            </label>
            <input
              id={mp4Id}
              className="sr-only"
              type="file"
              accept="video/mp4"
              onChange={(event) => {
                addMp4(event.target.files[0]);
                event.target.value = '';
              }}
            />
          </>
        ) : (
          <div className="galerie__progress" role="status">
            <progress max="100" value={videoProgress} aria-label="Envoi de la vidéo" />
            <span>{videoProgress < 100 ? `Envoi de la vidéo… ${videoProgress} %` : 'Enregistrement…'}</span>
            <button type="button" className="admin-icon-button" onClick={() => xhrRef.current?.abort()} aria-label="Annuler l’envoi de la vidéo">
              <X aria-hidden="true" />
            </button>
          </div>
        )}
        <div className="galerie__video">
          <input
            className="input"
            type="url"
            inputMode="url"
            value={videoUrl}
            onChange={(event) => setVideoUrl(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addVideo();
              }
            }}
            placeholder="Lien YouTube ou Vimeo"
            aria-label="Lien d’une vidéo YouTube ou Vimeo"
          />
          <Button variant="ghost" size="sm" icon={Plus} onClick={addVideo} disabled={!videoUrl.trim()}>
            Ajouter la vidéo
          </Button>
        </div>
      </div>
      {shownError && <span className="field__error">{shownError}</span>}
    </fieldset>
  );
}
