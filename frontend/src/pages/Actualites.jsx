import { Link } from 'react-router-dom';
import { ArrowUpRight, Newspaper } from 'lucide-react';
import { CATEGORIES_ACTUALITE } from '../data/site.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { useContenu } from '../lib/useContenu.js';
import Button from '../components/Button.jsx';
import PageHero from '../components/PageHero.jsx';
import CtaBand from '../components/CtaBand.jsx';
import './pages.css';
import './Contenus.css';

export const formatJour = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });

// Carte d'une actualité (liste des actualités)
export function NewsCard({ item }) {
  return (
    <li className="news-card">
      <Link to={`/actualites/${item.slug}`} className="news-card__link">
        <div className="news-card__media">
          {item.image ? <img src={item.image} alt={item.image_alt || ''} loading="lazy" decoding="async" /> : <span aria-hidden="true">ÉBËNA</span>}
        </div>
        <div className="news-card__body">
          <p className="news-card__meta">
            {CATEGORIES_ACTUALITE[item.categorie]} · <time dateTime={item.publie_le}>{formatJour(item.publie_le)}</time>
          </p>
          <h2 className="news-card__title">{item.titre}</h2>
          {item.chapo && <p className="news-card__chapo">{item.chapo}</p>}
          {/* Toute la carte est déjà un lien : « Lire la suite » n'en est que le signal visuel */}
          <span className="btn btn--link btn--sm news-card__more" aria-hidden="true">
            <span className="btn__label">
              <span className="btn__text">Lire la suite</span>
            </span>
            <span className="btn__icon btn__icon--turn">
              <ArrowUpRight />
            </span>
          </span>
        </div>
      </Link>
    </li>
  );
}

// Actualités publiées depuis le back-office (onglet Actualités), de la plus récente à la plus ancienne.
export default function Actualites() {
  useDocumentMeta('Actualités', 'Annonces, portraits, coulisses et informations de programmation d’ÉBËNA 2027, le grand rendez-vous de la création africaine à Nantes.');
  const { data, loading } = useContenu('/actualites');
  const items = data?.items || [];

  return (
    <>
      <PageHero
        eyebrow="Actualités"
        title={
          <>
            Les nouvelles <em className="text-gold">d’ÉBËNA</em>
          </>
        }
        intro="Annonces, invités, coulisses et informations pratiques : suivez la préparation du salon jusqu’au 4 juin 2027."
      />

      <section className="section" aria-busy={loading}>
        <div className="container">
          {!loading && !items.length ? (
            <div className="contenu-vide gold-panel">
              <Newspaper aria-hidden="true" />
              <h2 className="h3">Les premières actualités arrivent</h2>
              <p className="lead">Inscrivez-vous pour recevoir les annonces du salon, ou suivez la préparation sur nos réseaux.</p>
              <div className="contenu-vide__actions">
                <Button to="/inscription">Je m’inscris</Button>
                <Button to="/decouvrir" variant="ghost">
                  Découvrir ÉBËNA
                </Button>
              </div>
            </div>
          ) : (
            <ul className="news-grid">
              {items.map((item) => (
                <NewsCard key={item.slug} item={item} />
              ))}
            </ul>
          )}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
