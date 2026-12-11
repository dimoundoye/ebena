import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MailX } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import Button from '../components/Button.jsx';
import { FormAlert } from '../components/forms.jsx';
import './NotFound.css';

// Lien personnel présent dans chaque e-mail de la newsletter : la personne confirme d'un clic.
// La confirmation est un bouton (et non l'ouverture du lien) pour que les antivirus de messagerie,
// qui ouvrent les liens automatiquement, ne désinscrivent personne.
export default function NewsletterDesinscription() {
  useDocumentMeta('Désinscription de la newsletter');
  const [params] = useSearchParams();
  const jeton = params.get('jeton') || '';
  const [email, setEmail] = useState('');
  const [error, setError] = useState(jeton ? '' : 'Ce lien est incomplet. Ouvrez le lien de désinscription reçu par e-mail en entier.');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const meta = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex, nofollow' });
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    if (!jeton) return undefined;
    const controller = new AbortController();
    api(`/newsletter/desinscription/${encodeURIComponent(jeton)}`, { signal: controller.signal })
      .then((data) => setEmail(data.email))
      .catch((err) => err.name !== 'AbortError' && setError(err.message));
    return () => controller.abort();
  }, [jeton]);

  const confirm = async () => {
    setSubmitting(true);
    try {
      await api('/newsletter/desinscription', { method: 'POST', body: { jeton } });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="not-found">
      <div className="container not-found__inner">
        <p className="eyebrow eyebrow--center">Newsletter</p>
        {done ? (
          <>
            <h1 className="h2">
              Vous êtes <em className="text-gold">désinscrit</em>
            </h1>
            <p className="lead">Vous ne recevrez plus la newsletter d’ÉBËNA. Vous pouvez vous réinscrire à tout moment depuis le site.</p>
            <Button to="/">Retour à l’accueil</Button>
          </>
        ) : (
          <>
            <h1 className="h2">
              Se <em className="text-gold">désinscrire</em> de la newsletter
            </h1>
            {email && <p className="lead">L’adresse {email} ne recevra plus la newsletter d’ÉBËNA.</p>}
            <FormAlert message={error} />
            {email && (
              <Button icon={MailX} onClick={confirm} disabled={submitting}>
                {submitting ? 'Désinscription…' : 'Confirmer la désinscription'}
              </Button>
            )}
            {error && <Button to="/">Retour à l’accueil</Button>}
          </>
        )}
      </div>
    </section>
  );
}
