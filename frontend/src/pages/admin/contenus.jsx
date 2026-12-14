// Briques communes aux onglets de contenus du site (agenda, actualités, partenaires) :
// chargement d'une liste, formulaire d'édition, envoi d'image compressée, états de publication.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ImagePlus, Trash2, X } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { apiUrl } from '../../lib/api.js';
import { useAdminApi } from './shared.jsx';

// Libellés des contenus (jours, espaces, types, catégories), chargés une fois par session.
let referentielsPromise = null;

export function useReferentiels() {
  const request = useAdminApi();
  const [referentiels, setReferentiels] = useState(null);
  useEffect(() => {
    referentielsPromise ||= request('/admin/contenus/referentiels').catch((err) => {
      referentielsPromise = null;
      throw err;
    });
    let active = true;
    referentielsPromise.then((data) => active && setReferentiels(data)).catch(() => {});
    return () => {
      active = false;
    };
  }, [request]);
  return referentiels;
}

export const options = (dict = {}) => Object.entries(dict).map(([value, optionLabel]) => ({ value, label: optionLabel }));

// Liste d'un type de contenu, modifiable sur place après chaque enregistrement.
export function useContenus(resource) {
  const request = useAdminApi();
  const [state, setState] = useState({ items: [], loading: true, error: '' });

  const load = useCallback(() => {
    request(`/admin/${resource}`)
      .then((data) => setState({ items: data.items, loading: false, error: '' }))
      .catch((err) => setState((current) => ({ ...current, loading: false, error: err.message })));
  }, [request, resource]);
  useEffect(load, [load]);

  const setItems = useCallback((fn) => setState((current) => ({ ...current, items: fn(current.items) })), []);
  const upsert = useCallback(
    (item) => setItems((items) => (items.some((row) => row.id === item.id) ? items.map((row) => (row.id === item.id ? item : row)) : [...items, item])),
    [setItems]
  );
  const removeItem = useCallback((id) => setItems((items) => items.filter((row) => row.id !== id)), [setItems]);
  return { ...state, setItems, upsert, removeItem, reload: load };
}

// État d'édition : `null` (fermé), ou les valeurs du formulaire (avec `id` pour une modification).
export function useEditor(toForm) {
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const panelRef = useRef(null);

  const open = (item) => {
    setForm(toForm(item));
    setErrors({});
    setMessage('');
    requestAnimationFrame(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const close = () => setForm(null);
  const set = (name) => (value) => setForm((current) => ({ ...current, [name]: value }));

  // `save(form)` renvoie l'élément enregistré ; les erreurs de champ s'affichent sous chaque champ.
  const submit = (save, onSaved) => async (event) => {
    event.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage('');
    try {
      const item = await save(form);
      onSaved(item);
      setForm(null);
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
      // Amène au premier champ à corriger (ou au message d'erreur s'il ne concerne aucun champ)
      requestAnimationFrame(() => {
        const panel = panelRef.current;
        const field = panel?.querySelector('.has-error input, .has-error textarea, .has-error select');
        if (field) field.focus();
        else panel?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } finally {
      setSaving(false);
    }
  };

  return { form, errors, message, saving, panelRef, open, close, set, submit };
}

/* --- Formulaire ------------------------------------------------------------------------------------ */

export function EditorPanel({ editor, title, onSubmit, children }) {
  const hasFieldErrors = Object.keys(editor.errors).length > 0;
  return (
    <form ref={editor.panelRef} className="admin-panel contenu-editor" onSubmit={onSubmit} noValidate>
      <div className="contenu-editor__head">
        <h2 className="admin-panel__title">{title}</h2>
        <button type="button" className="admin-icon-button" onClick={editor.close} aria-label="Fermer sans enregistrer">
          <X aria-hidden="true" />
        </button>
      </div>
      {editor.message && (
        <p className="field__error" role="alert">
          {hasFieldErrors ? 'Certains champs sont à corriger.' : editor.message}
        </p>
      )}
      {children}
      <div className="contenu-editor__actions">
        <Button type="submit" icon={Check} disabled={editor.saving}>
          {editor.saving ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
        <Button variant="ghost" icon={false} onClick={editor.close}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

export function Field({ label: fieldLabel, error, hint, optional = false, wide = false, children }) {
  return (
    <label className={['field', error && 'has-error', wide && 'span-2'].filter(Boolean).join(' ')}>
      <span className="field__label">
        {fieldLabel} {optional && <span className="optional">(facultatif)</span>}
      </span>
      {children}
      {hint && !error && <span className="field__hint">{hint}</span>}
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

export function TextInput({ value, onChange, ...rest }) {
  return <input className="input" type="text" value={value ?? ''} onChange={(event) => onChange(event.target.value)} {...rest} />;
}

export function TextArea({ value, onChange, ...rest }) {
  return <textarea className="input" value={value ?? ''} onChange={(event) => onChange(event.target.value)} {...rest} />;
}

export function Select({ value, onChange, items, empty }) {
  return (
    <select className="input" value={value ?? ''} onChange={(event) => onChange(event.target.value)}>
      {empty !== undefined && <option value="">{empty}</option>}
      {items.map((item) => (
        <option key={item.value} value={item.value}>
          {item.label}
        </option>
      ))}
    </select>
  );
}

// Choix unique en pastilles (statut, catégorie…)
export function ChoiceChips({ value, onChange, items, name, ariaLabel }) {
  return (
    <div className="chips" role="radiogroup" aria-label={ariaLabel}>
      {items.map((item) => (
        <label key={item.value} className="chip">
          <input type="radio" name={name} checked={value === item.value} onChange={() => onChange(item.value)} />
          <span className="chip__tick" aria-hidden="true">
            <Check />
          </span>
          {item.label}
        </label>
      ))}
    </div>
  );
}

// Case « afficher sur le site »
export function PublishCheck({ value, onChange, children }) {
  return (
    <label className="chip contenu-publish">
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      <span className="chip__tick" aria-hidden="true">
        <Check />
      </span>
      {children}
    </label>
  );
}

/* --- Images ---------------------------------------------------------------------------------------- */

// Réduit l'image dans le navigateur (côté le plus long ≤ maxSide) et la convertit en WebP :
// l'équipe peut envoyer une photo d'appareil sans alourdir le site.
async function compress(file, maxSide) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  const toBlob = (type, quality) => new Promise((resolve) => canvas.toBlob(resolve, type, quality));
  let blob = await toBlob('image/webp', 0.84);
  // Navigateur sans encodeur WebP : PNG pour garder la transparence d'un logo, sinon JPEG.
  if (!blob || blob.type !== 'image/webp') blob = file.type === 'image/png' ? await toBlob('image/png') : await toBlob('image/jpeg', 0.86);
  return { blob, width, height };
}

// Envoie une image (réduite et convertie) et renvoie son adresse (/api/medias/12).
export async function uploadImage(file, maxSide = 1600) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(`« ${file.name} » n’est pas une image JPEG, PNG ou WebP.`);
  const { blob, width, height } = await compress(file, maxSide);
  const response = await fetch(apiUrl('/admin/medias'), {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': blob.type,
      'X-Largeur': String(width),
      'X-Hauteur': String(height),
      'X-Nom-Fichier': encodeURIComponent(file.name.slice(0, 180)),
    },
    body: blob,
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.url) {
    const error = new Error(data?.message || 'L’image n’a pas pu être envoyée. Réessayez.');
    error.status = response.status;
    throw error;
  }
  return data.url;
}

export function ImageField({ value, onChange, label: fieldLabel, hint, error, maxSide = 1600, logo = false }) {
  const navigate = useNavigate();
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const upload = async (file) => {
    if (!file) return;
    setUploadError('');
    setBusy(true);
    try {
      onChange(await uploadImage(file, maxSide));
    } catch (err) {
      if (err.status === 401) navigate('/admin/login', { replace: true });
      setUploadError(err.message || 'L’image n’a pas pu être lue.');
    } finally {
      setBusy(false);
    }
  };

  const shownError = uploadError || error;
  return (
    <div className={`field image-field ${shownError ? 'has-error' : ''}`}>
      <span className="field__label">{fieldLabel}</span>
      <div className={`image-field__box ${logo ? 'image-field__box--logo' : ''}`}>
        {value ? <img src={value} alt="" /> : <span className="image-field__empty">Aucune image</span>}
      </div>
      <div className="image-field__actions">
        <label htmlFor={inputId} className={`btn btn--ghost btn--sm ${busy ? 'is-disabled' : ''}`}>
          <span className="btn__label">
            <span className="btn__text">{busy ? 'Envoi…' : value ? 'Remplacer' : 'Choisir une image'}</span>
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
          disabled={busy}
          onChange={(event) => {
            upload(event.target.files[0]);
            event.target.value = '';
          }}
        />
        {value && (
          <button type="button" className="admin-icon-button" onClick={() => onChange('')} aria-label="Retirer l’image">
            <Trash2 aria-hidden="true" />
          </button>
        )}
      </div>
      {hint && !shownError && <span className="field__hint">{hint}</span>}
      {shownError && <span className="field__error">{shownError}</span>}
    </div>
  );
}

/* --- États ----------------------------------------------------------------------------------------- */

export function Etat({ tone, children }) {
  return <span className={`status status--${tone}`}>{children}</span>;
}

// Champs d'un contenu renvoyés à l'API (sans id ni dates techniques), pour un enregistrement rapide.
export const pick = (item, fields) => Object.fromEntries(fields.map((field) => [field, item[field] ?? null]));
