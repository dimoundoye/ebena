import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Share2 } from 'lucide-react';
import { CATEGORIES_ACTUALITE } from '../data/site.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { useContenu } from '../lib/useContenu.js';
import Button from '../components/Button.jsx';
import CtaBand from '../components/CtaBand.jsx';
import { formatJour } from './Actualites.jsx';
import ArticleGalerie from './ArticleGalerie.jsx';
import './pages.css';
import './Contenus.css';

// Texte saisi dans le back-office : paragraphes séparés par une ligne vide, « ## » pour un intertitre.
// Rendu en éléments React (jamais en HTML brut).
function Texte({ contenu }) {
  const blocks = contenu
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  return (
    <div className="article__text prose">
      {blocks.map((block, index) =>
        block.startsWith('## ') ? (
          <h2 key={index} className="h4">
            {block.slice(3)}
          </h2>
        ) : (
          <p key={index}>
            {block.split('\n').map((line, lineIndex, lines) => (
              <span key={lineIndex}>
                {line}
                {lineIndex < lines.length - 1 && <br />}
              </span>
            ))}
          </p>
        )
      )}
    </div>
  );
}

// Partage natif sur mobile, sinon copie du lien
function Partager({ titre }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: titre, url });
      } catch {
        // partage annulé
      }
      return;
    }
    await navigator.clipboard?.writeText(url);
    setCopied(true);
  };
  return (
    <Button variant="ghost" size="sm" icon={copied ? Check : Share2} onClick={share}>
      {copied ? 'Lien copié' : 'Partager'}
    </Button>
  );
}

export default function Article() {
  const { slug } = useParams();
  const { data, loading, error } = useContenu(`/actualites/${encodeURIComponent(slug)}`);
  const item = data?.item;
  useDocumentMeta(item?.titre || 'Actualités', item?.chapo || undefined);

  return (
    <>
      <article className="section article" aria-busy={loading}>
        <div className="container article__inner">
          <Link to="/actualites" className="article__back">
            <ArrowLeft aria-hidden="true" /> Toutes les actualités
          </Link>

          {error && (
            <div className="article__head">
              <h1 className="h2">Actualité introuvable</h1>
              <p className="lead">{error.status === 404 ? error.message : 'Cette actualité ne peut pas être affichée pour le moment. Réessayez dans un instant.'}</p>
            </div>
          )}

          {item && (
            <>
              <header className="article__head">
                <p className="eyebrow">
                  {CATEGORIES_ACTUALITE[item.categorie]} · <time dateTime={item.publie_le}>{formatJour(item.publie_le)}</time>
                </p>
                <h1 className="h2 article__title">{item.titre}</h1>
                {item.chapo && <p className="lead article__chapo">{item.chapo}</p>}
              </header>
              {item.image && (
                <figure className="article__media">
                  <img src={item.image} alt={item.image_alt || ''} decoding="async" />
                </figure>
              )}
              <Texte contenu={item.contenu} />
              <ArticleGalerie medias={item.medias || []} />
              <footer className="article__foot">
                <Partager titre={item.titre} />
                <Button to="/actualites" variant="link">
                  Toutes les actualités
                </Button>
              </footer>
            </>
          )}
        </div>
      </article>

      <CtaBand />
    </>
  );
}
