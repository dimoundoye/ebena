import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Send, Trash2, UserPlus } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { formatDate, formatDay, PageHead, useAdminApi } from './shared.jsx';

const STATUT_COMPTE = {
  actif: { label: 'Actif', className: 'status--confirme' },
  invite: { label: 'Invitation envoyée', className: 'status--en_cours' },
  expire: { label: 'Invitation expirée', className: 'status--annule' },
};

// Cases à cocher des onglets, en pastilles comme les formulaires du site.
function OngletsChips({ onglets, value, onChange, name }) {
  const toggle = (key) => onChange(value.includes(key) ? value.filter((item) => item !== key) : [...value, key]);
  return (
    <div className="chips" role="group" aria-label="Onglets visibles">
      {Object.entries(onglets).map(([key, ongletLabel]) => (
        <label key={key} className="chip">
          <input type="checkbox" name={name} checked={value.includes(key)} onChange={() => toggle(key)} />
          <span className="chip__tick" aria-hidden="true">
            <Check />
          </span>
          {ongletLabel}
        </label>
      ))}
    </div>
  );
}

// Lien affiché quand l'e-mail n'a pas pu partir (SMTP non configuré, en local) : à transmettre à la main.
function LienManuel({ lien }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(lien);
    setCopied(true);
  };
  return (
    <div className="alert alert--info" role="status">
      <div className="lien-manuel">
        <p>
          <strong>L’e-mail n’a pas été envoyé</strong> (envoi d’e-mails non configuré sur ce serveur). Transmettez ce lien personnel à la personne :
        </p>
        <code className="lien-manuel__url">{lien}</code>
        <Button variant="ghost" size="sm" icon={copied ? Check : Copy} onClick={copy}>
          {copied ? 'Lien copié' : 'Copier le lien'}
        </Button>
      </div>
    </div>
  );
}

function InviteForm({ onglets, onInvited }) {
  const request = useAdminApi();
  const [email, setEmail] = useState('');
  const [nom, setNom] = useState('');
  const [choix, setChoix] = useState([]);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    setMessage('');
    try {
      const result = await request('/admin/equipe', { method: 'POST', body: { email, nom, onglets: choix } });
      onInvited(result);
      setEmail('');
      setNom('');
      setChoix([]);
    } catch (err) {
      setErrors(err.errors || {});
      setMessage(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="admin-panel invite-form" onSubmit={submit} noValidate>
      <div>
        <h2 className="admin-panel__title">Inviter un collaborateur</h2>
        <p className="admin-panel__intro">
          La personne reçoit un e-mail avec un lien personnel pour choisir son mot de passe. Elle ne verra que les onglets cochés, en plus de la vue d’ensemble.
        </p>
      </div>
      {message && !Object.keys(errors).length && <p className="field__error">{message}</p>}
      <div className="form-grid">
        <label className={`field ${errors.email ? 'has-error' : ''}`}>
          <span className="field__label">E-mail</span>
          <input className="input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="off" required />
          {errors.email && <span className="field__error">{errors.email}</span>}
        </label>
        <label className={`field ${errors.nom ? 'has-error' : ''}`}>
          <span className="field__label">
            Nom <span className="optional">(facultatif)</span>
          </span>
          <input className="input" type="text" value={nom} onChange={(event) => setNom(event.target.value)} autoComplete="off" />
          {errors.nom && <span className="field__error">{errors.nom}</span>}
        </label>
      </div>
      <fieldset className="field invite-form__onglets">
        <legend className="field__label">Onglets visibles</legend>
        <OngletsChips onglets={onglets} value={choix} onChange={setChoix} name="onglets" />
        {errors.onglets && <span className="field__error">{errors.onglets}</span>}
      </fieldset>
      <div>
        <Button type="submit" icon={Send} disabled={submitting || !email}>
          {submitting ? 'Envoi…' : 'Envoyer l’invitation'}
        </Button>
      </div>
    </form>
  );
}

function Membre({ item, onglets, onChange, onRemove, onLien }) {
  const request = useAdminApi();
  const [saving, setSaving] = useState(false);
  const statut = STATUT_COMPTE[item.statut];
  const principal = item.role === 'principal';

  const setOnglets = async (value) => {
    onChange({ ...item, onglets: value });
    setSaving(true);
    try {
      const { item: updated } = await request(`/admin/equipe/${item.id}`, { method: 'PATCH', body: { onglets: value } });
      onChange(updated);
    } finally {
      setSaving(false);
    }
  };

  return (
    <li className="membre">
      <div className="membre__head">
        <span className="admin-user__avatar" aria-hidden="true">
          {(item.nom || item.email).slice(0, 1).toUpperCase()}
        </span>
        <div className="membre__id">
          <strong>{item.nom || item.email}</strong>
          <span className="muted">{item.nom ? item.email : ''}</span>
        </div>
        {principal ? <span className="status status--nouveau">Administrateur principal</span> : <span className={`status ${statut.className}`}>{statut.label}</span>}
      </div>
      <p className="membre__meta muted">
        {item.statut === 'actif'
          ? item.last_login_at
            ? `Dernière connexion le ${formatDate(item.last_login_at)}`
            : 'Jamais connecté'
          : `Lien valable jusqu’au ${formatDay(item.invitation_expires_at)}`}
      </p>
      {principal ? (
        <p className="membre__meta">Accès à tous les onglets et à la gestion de l’équipe.</p>
      ) : (
        <>
          <OngletsChips onglets={onglets} value={item.onglets} onChange={setOnglets} name={`onglets-${item.id}`} />
          <div className="message__actions">
            <Button variant="ghost" size="sm" icon={item.statut === 'actif' ? KeyRound : Send} onClick={onLien}>
              {item.statut === 'actif' ? 'Envoyer un lien de nouveau mot de passe' : 'Renvoyer l’invitation'}
            </Button>
            <button type="button" className="admin-icon-button" onClick={onRemove} aria-label={`Retirer l’accès de ${item.email}`}>
              <Trash2 aria-hidden="true" />
            </button>
            {saving && (
              <span className="muted" role="status">
                Enregistrement…
              </span>
            )}
          </div>
        </>
      )}
    </li>
  );
}

export default function Equipe() {
  const request = useAdminApi();
  const [state, setState] = useState({ items: [], onglets: {}, loading: true, error: '' });
  const [lien, setLien] = useState(null);

  const load = useCallback(() => {
    request('/admin/equipe')
      .then((data) => setState({ items: data.items, onglets: data.onglets, loading: false, error: '' }))
      .catch((err) => setState((current) => ({ ...current, loading: false, error: err.message })));
  }, [request]);
  useEffect(load, [load]);

  const replace = (updated) => setState((current) => ({ ...current, items: current.items.map((row) => (row.id === updated.id ? updated : row)) }));

  const afterEnvoi = (result, email) => setLien(result.envoye ? { email, envoye: true } : { email, url: result.lien });

  const sendLien = async (item) => {
    const result = await request(`/admin/equipe/${item.id}/lien`, { method: 'POST' });
    replace(result.item);
    afterEnvoi(result, item.email);
  };

  const remove = async (item) => {
    if (!window.confirm(`Retirer l’accès au back-office de ${item.email} ? La personne est déconnectée immédiatement.`)) return;
    await request(`/admin/equipe/${item.id}`, { method: 'DELETE' });
    setState((current) => ({ ...current, items: current.items.filter((row) => row.id !== item.id) }));
  };

  return (
    <>
      <PageHead
        eyebrow="Administration"
        title={
          <>
            L’<em>équipe</em> du back-office
          </>
        }
        subtitle="Invitez des collaborateurs et choisissez les onglets que chacun peut voir. Les changements s’appliquent immédiatement."
      />

      {lien &&
        (lien.envoye ? (
          <p className="alert alert--success" role="status">
            <UserPlus aria-hidden="true" /> E-mail envoyé à {lien.email}.
          </p>
        ) : (
          <LienManuel lien={lien.url} />
        ))}

      {state.error && <p className="admin-empty admin-empty--error">{state.error}</p>}

      <InviteForm
        onglets={state.onglets}
        onInvited={(result) => {
          setState((current) => ({ ...current, items: [...current.items, result.item] }));
          afterEnvoi(result, result.item.email);
        }}
      />

      {state.loading ? (
        <p className="admin-empty">Chargement…</p>
      ) : (
        <ul className="membres">
          {state.items.map((item) => (
            <Membre key={item.id} item={item} onglets={state.onglets} onChange={replace} onRemove={() => remove(item)} onLien={() => sendLien(item)} />
          ))}
        </ul>
      )}
    </>
  );
}
