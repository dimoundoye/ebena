// Briques communes aux pages du back-office : requêtes, listes filtrables, en-têtes, statuts.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleCheck, CircleDot, CircleX, Clock3, Download, Search } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { api, apiUrl } from '../../lib/api.js';

// Statuts d'une demande de stand
export const STATUTS = [
  { value: 'nouveau', label: 'Nouveau', icon: CircleDot },
  { value: 'en_cours', label: 'En cours', icon: Clock3 },
  { value: 'confirme', label: 'Confirmé', icon: CircleCheck },
  { value: 'annule', label: 'Annulé', icon: CircleX },
];

// Statuts d'une demande reçue par le formulaire de contact
export const STATUTS_DEMANDE = [
  { value: 'nouveau', label: 'Nouveau', icon: CircleDot },
  { value: 'en_cours', label: 'En cours', icon: Clock3 },
  { value: 'traite', label: 'Traité', icon: CircleCheck },
];

export const label = (list, value, key = 'value') => list.find((item) => item[key] === value)?.label || value;

export const formatDate = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Paris' }) : '');
export const formatDay = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { dateStyle: 'long', timeZone: 'Europe/Paris' }) : '');
export const formatNumber = (value) => Number(value || 0).toLocaleString('fr-FR');

// Compte connecté (e-mail, nom, rôle, onglets ouverts), partagé par toutes les pages.
export const AdminContext = createContext({ admin: null, setAdmin: () => {} });
export const useAdmin = () => useContext(AdminContext);

export function useDebounced(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

// Requête authentifiée : renvoie vers la connexion si la session a expiré.
export function useAdminApi() {
  const navigate = useNavigate();
  return useCallback(
    async (path, options) => {
      try {
        return await api(path, options);
      } catch (err) {
        if (err.status === 401) navigate('/admin/login', { replace: true });
        throw err;
      }
    },
    [navigate]
  );
}

export function useAdminList(resource, query) {
  const request = useAdminApi();
  const [state, setState] = useState({ items: [], loading: true, error: '' });
  const [version, setVersion] = useState(0);
  const qs = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== '' && value !== undefined)).toString();

  useEffect(() => {
    const controller = new AbortController();
    setState((current) => ({ ...current, loading: true }));
    request(`/admin/${resource}${qs ? `?${qs}` : ''}`, { signal: controller.signal })
      .then((data) => setState({ items: data.items, loading: false, error: '' }))
      .catch((err) => {
        if (err.name !== 'AbortError') setState({ items: [], loading: false, error: err.message });
      });
    return () => controller.abort();
  }, [request, resource, qs, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const update = useCallback((fn) => setState((current) => ({ ...current, items: fn(current.items) })), []);
  return { ...state, qs, reload, update };
}

/* --- Éléments d'interface ------------------------------------------------------------------ */

// En-tête de page : panneau sable, libellé en capitales, titre dont un mot passe en or (<em>).
export function PageHead({ eyebrow = 'Back-office', title, subtitle, children }) {
  return (
    <header className="admin-head">
      <div className="admin-head__text">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="admin-head__title">{title}</h1>
        {subtitle && <p className="admin-head__subtitle">{subtitle}</p>}
      </div>
      {children && <div className="admin-head__actions">{children}</div>}
    </header>
  );
}

export function SearchInput({ value, onChange, placeholder, type = 'search' }) {
  return (
    <label className="admin-search">
      <Search aria-hidden="true" />
      <span className="sr-only">Rechercher</span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
    </label>
  );
}

export function FilterSelect({ value, onChange, options, allLabel, ariaLabel }) {
  return (
    <select className="admin-select" value={value} onChange={(event) => onChange(event.target.value)} aria-label={ariaLabel}>
      <option value="">{allLabel}</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function ExportLink({ resource, qs }) {
  return (
    <Button href={apiUrl(`/admin/export/${resource}${qs ? `?${qs}` : ''}`)} variant="ghost" size="sm" icon={Download}>
      Exporter (CSV)
    </Button>
  );
}

export function StatusBadge({ value, list = STATUTS }) {
  const statut = list.find((item) => item.value === value) || list[0];
  const IconComponent = statut.icon;
  return (
    <span className={`status status--${statut.value}`}>
      <IconComponent aria-hidden="true" /> {statut.label}
    </span>
  );
}

export function ListState({ loading, error, empty, count }) {
  if (error) return <p className="admin-empty admin-empty--error">{error}</p>;
  if (loading && !count) return <p className="admin-empty">Chargement…</p>;
  if (!count) return <p className="admin-empty">{empty}</p>;
  return null;
}

// Note interne d'une demande, enregistrée à la demande (visible uniquement par l'équipe).
export function NoteInterne({ value, onSave, placeholder }) {
  const [note, setNote] = useState(value || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await onSave(note);
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="details__note">
      <label className="details__note-field">
        <span>Note interne (visible uniquement par l’équipe)</span>
        <textarea
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setSaved(false);
          }}
          rows={3}
          placeholder={placeholder}
        />
      </label>
      <div className="details__note-actions">
        <Button size="sm" icon={false} onClick={save} disabled={saving || note === (value || '')}>
          {saving ? 'Enregistrement…' : 'Enregistrer la note'}
        </Button>
        {saved && (
          <span className="muted" role="status">
            Note enregistrée.
          </span>
        )}
      </div>
    </div>
  );
}

// Barres horizontales d'une seule série : valeur au bout de la barre, libellés en couleur de texte.
export function BarList({ items }) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <ul className="bars">
      {items.map((item) => (
        <li key={item.label} className="bars__row">
          <span className="bars__label">{item.label}</span>
          <span className="bars__track">
            <span
              className="bars__fill"
              style={{ width: `${(item.value / max) * 100}%` }}
              data-tip={`${item.label} : ${formatNumber(item.value)}${item.detail ? ` (${item.detail})` : ''}`}
            />
          </span>
          <span className="bars__value">
            {formatNumber(item.value)}
            {item.detail && <small> · {item.detail}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
