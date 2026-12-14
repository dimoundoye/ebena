import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { KeyRound, Save } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { PageHead, useAdmin, useAdminApi } from './shared.jsx';

// Formulaire court du back-office : erreurs par champ, message de réussite.
function useForm(submit) {
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);
  const onSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setErrors({});
    setMessage({ type: '', text: '' });
    try {
      setMessage({ type: 'success', text: await submit() });
    } catch (err) {
      setErrors(err.errors || {});
      if (!Object.keys(err.errors || {}).length) setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };
  return { errors, message, submitting, onSubmit };
}

function Field({ label: fieldLabel, error, ...props }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span className="field__label">{fieldLabel}</span>
      <input className="input" {...props} />
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

function FormMessage({ message }) {
  if (!message.text) return null;
  return (
    <p className={message.type === 'success' ? 'form-success' : 'field__error'} role="status">
      {message.text}
    </p>
  );
}

export default function Compte() {
  const request = useAdminApi();
  const { admin, setAdmin } = useAdmin();
  const [nom, setNom] = useState(admin.nom || '');
  const [actuel, setActuel] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const location = useLocation();
  const passwordRef = useRef(null);

  // Arrivée depuis « Mon mot de passe » : le formulaire est amené à l'écran et son premier champ activé.
  useEffect(() => {
    if (location.hash !== '#mot-de-passe' || !passwordRef.current) return;
    passwordRef.current.scrollIntoView({ block: 'start', behavior: 'smooth' });
    passwordRef.current.querySelector('input:not([hidden])')?.focus({ preventScroll: true });
  }, [location.hash, location.key]);

  const profil = useForm(async () => {
    const data = await request('/admin/me', { method: 'PATCH', body: { nom } });
    setAdmin(data.admin);
    return 'Nom enregistré.';
  });

  const motDePasse = useForm(async () => {
    if (nouveau !== confirmation) {
      throw Object.assign(new Error('Les deux mots de passe ne correspondent pas.'), { errors: { confirmation: 'Les deux saisies ne correspondent pas.' } });
    }
    if (nouveau === actuel) {
      throw Object.assign(new Error('Choisissez un mot de passe différent.'), { errors: { nouveau: 'Le nouveau mot de passe doit être différent de l’actuel.' } });
    }
    await request('/admin/me/mot-de-passe', { method: 'POST', body: { actuel, nouveau } });
    setActuel('');
    setNouveau('');
    setConfirmation('');
    return 'Mot de passe modifié. Vos autres sessions ouvertes ont été fermées.';
  });

  return (
    <>
      <PageHead
        eyebrow={admin.role === 'principal' ? 'Administrateur principal' : 'Collaborateur'}
        title={
          <>
            Mon <em>compte</em>
          </>
        }
        subtitle={admin.email}
      />
      <div className="admin-panels admin-panels--two">
        <form className="admin-panel" onSubmit={profil.onSubmit} noValidate>
          <h2 className="admin-panel__title">Mon nom</h2>
          <p className="admin-panel__intro">Affiché dans la barre latérale et dans les invitations que vous envoyez.</p>
          <Field label="Prénom et nom" value={nom} onChange={(event) => setNom(event.target.value)} error={profil.errors.nom} autoComplete="name" />
          <FormMessage message={profil.message} />
          <div>
            <Button type="submit" size="sm" icon={Save} disabled={profil.submitting || nom === (admin.nom || '')}>
              Enregistrer
            </Button>
          </div>
        </form>
        <form className="admin-panel" id="mot-de-passe" ref={passwordRef} onSubmit={motDePasse.onSubmit} noValidate>
          <h2 className="admin-panel__title">Mot de passe</h2>
          <p className="admin-panel__intro">10 caractères minimum. Les autres appareils connectés à votre compte seront déconnectés.</p>
          <input type="email" value={admin.email} autoComplete="username" readOnly hidden />
          <Field
            label="Mot de passe actuel"
            type="password"
            value={actuel}
            onChange={(event) => setActuel(event.target.value)}
            error={motDePasse.errors.actuel}
            autoComplete="current-password"
          />
          <Field
            label="Nouveau mot de passe"
            type="password"
            value={nouveau}
            onChange={(event) => setNouveau(event.target.value)}
            error={motDePasse.errors.nouveau}
            autoComplete="new-password"
            minLength={10}
          />
          <Field
            label="Confirmer le nouveau mot de passe"
            type="password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            error={motDePasse.errors.confirmation}
            autoComplete="new-password"
          />
          <FormMessage message={motDePasse.message} />
          <div>
            <Button type="submit" size="sm" icon={KeyRound} disabled={motDePasse.submitting || !actuel || nouveau.length < 10 || !confirmation}>
              Changer le mot de passe
            </Button>
          </div>
        </form>
      </div>
    </>
  );
}
