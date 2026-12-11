import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useDocumentMeta } from '../../lib/useDocumentMeta.js';
import { FormAlert, SubmitButton, TextField } from '../../components/forms.jsx';
import './admin.css';

// Lien reçu par e-mail : le collaborateur invité (ou qui a reçu un lien de nouveau mot de passe)
// choisit son nom et son mot de passe, puis arrive connecté dans le back-office.
export default function AdminInvitation() {
  useDocumentMeta('Invitation au back-office');
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const jeton = params.get('jeton') || '';
  const [invitation, setInvitation] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex, nofollow' });
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    if (!jeton) {
      setLoadError('Ce lien est incomplet. Ouvrez le lien reçu par e-mail en entier.');
      return undefined;
    }
    const controller = new AbortController();
    api(`/admin/invitation/${encodeURIComponent(jeton)}`, { signal: controller.signal })
      .then(setInvitation)
      .catch((err) => err.name !== 'AbortError' && setLoadError(err.message));
    return () => controller.abort();
  }, [jeton]);

  const onSubmit = async (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') || '');
    if (password !== String(data.get('confirmation') || '')) {
      setErrors({ confirmation: 'Les deux mots de passe ne correspondent pas.' });
      return;
    }
    setSubmitting(true);
    setErrors({});
    setError('');
    try {
      await api('/admin/invitation', { method: 'POST', body: { jeton, nom: String(data.get('nom') || '').trim(), password } });
      navigate('/admin', { replace: true });
    } catch (err) {
      setErrors(err.errors || {});
      setError(Object.keys(err.errors || {}).length ? '' : err.message);
      setSubmitting(false);
    }
  };

  const reinit = invitation?.reinitialisation;

  return (
    <main className="admin-login">
      <div className="admin-login__panel">
        <div className="admin-login__card card">
          <img className="admin-login__logo" src="/images/logo-ebena-sm.webp" alt="ÉBËNA" width="480" height="134" />
          <div className="admin-login__heading">
            <p className="eyebrow eyebrow--center">{reinit ? 'Nouveau mot de passe' : 'Invitation'}</p>
            <h1 className="h3 admin-login__title">
              {reinit ? (
                <>
                  Choisissez votre <em>mot de passe</em>
                </>
              ) : (
                <>
                  Rejoindre le <em>back-office</em>
                </>
              )}
            </h1>
            {invitation && <p className="admin-login__email">{invitation.email}</p>}
          </div>

          {loadError && <FormAlert message={loadError} />}
          {!invitation && !loadError && <p className="admin-loading-inline">Vérification du lien…</p>}

          {invitation && (
            <form className="form" onSubmit={onSubmit} noValidate>
              <FormAlert message={error} />
              <TextField label="Prénom et nom" name="nom" defaultValue={invitation.nom || ''} autoComplete="name" required error={errors.nom} />
              <input type="email" value={invitation.email} autoComplete="username" readOnly hidden />
              <TextField
                label="Mot de passe"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={10}
                hint="10 caractères minimum."
                error={errors.password}
              />
              <TextField label="Confirmer le mot de passe" name="confirmation" type="password" autoComplete="new-password" required error={errors.confirmation} />
              <SubmitButton submitting={submitting} block icon={Check}>
                {reinit ? 'Enregistrer et me connecter' : 'Créer mon accès'}
              </SubmitButton>
            </form>
          )}

          <Link to={loadError ? '/admin/login' : '/'} className="admin-login__back">
            <ArrowLeft aria-hidden="true" /> {loadError ? 'Aller à la connexion' : 'Retour au site'}
          </Link>
        </div>
      </div>
      <div className="grain" aria-hidden="true" />
    </main>
  );
}
