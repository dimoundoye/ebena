import { ArrowLeft, ArrowRight } from 'lucide-react';
import { PAVILLONS, pavillonImage, pavillonSrcSet } from '../../data/site.js';
import Button from '../../components/Button.jsx';
import { order } from '../../components/scene/order.js';
import './PavillonsCorridor.css';

// Les six pavillons, l'un après l'autre, chacun dans sa couleur : la maison du pavillon (modélisée
// dans Blender, design/blender/pavillons.py) à côté de son texte. Sur grand écran, la maison reste
// à l'écran pendant qu'on lit.

// Salles sombres, où le texte est clair
const DARK_ROOMS = new Set(['memoire', 'numerique', 'musique', 'business']);

function Pavillon({ pavillon, index }) {
  const previous = PAVILLONS[index - 1];
  const next = PAVILLONS[index + 1];
  const titleId = `${pavillon.slug}-titre`;

  return (
    <section
      id={pavillon.slug}
      className={`pav-walk pav-walk--${pavillon.slug}`}
      data-room={DARK_ROOMS.has(pavillon.slug) ? 'dark' : 'light'}
      aria-labelledby={titleId}
    >
      <div className="container pav-walk__layout">
        <div className="pav-walk__visual">
          <img
            className="pav-walk__house build"
            style={order(0)}
            src={pavillonImage(pavillon.slug)}
            srcSet={pavillonSrcSet(pavillon.slug)}
            sizes="(max-width: 900px) min(112vw, 29rem), 560px"
            alt=""
            width="1000"
            height="1000"
            loading="lazy"
            decoding="async"
          />
        </div>

        <div className="pav-walk__text">
          <div className="pav-walk__heading">
            <p className="pav-walk__kicker build" style={order(0)}>
              Pavillon {pavillon.numero} <span>/ {String(PAVILLONS.length).padStart(2, '0')}</span>
            </p>
            <h2 id={titleId} className="pav-walk__title build" style={order(1)}>
              {pavillon.title}
            </h2>
            <p className="pav-walk__quote build" style={order(2)}>
              « {pavillon.quote} »
            </p>
          </div>

          <div className="prose pav-walk__prose build" style={order(3)}>
            {pavillon.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </div>

          {(pavillon.list || pavillon.note) && (
            <div className="pav-walk__extras build" style={order(0)}>
              {pavillon.list && (
                <div>
                  <p className="pav-walk__list-title">{pavillon.listTitle}</p>
                  <ul className="list-cowrie">
                    {pavillon.list.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {pavillon.note && <p className="pav-walk__note">{pavillon.note}</p>}
            </div>
          )}

          <nav className="pav-walk__nav build" style={order(0)} aria-label="Pavillons voisins">
            {previous ? (
              <Button to={`#${previous.slug}`} variant="link" icon={ArrowLeft} iconStart>
                {previous.short}
              </Button>
            ) : (
              <span />
            )}
            {next ? (
              <Button to={`#${next.slug}`} variant="link" icon={ArrowRight}>
                {next.short}
              </Button>
            ) : (
              <Button to="#scene" variant="link" icon={ArrowRight}>
                La Scène ÉBËNA
              </Button>
            )}
          </nav>
        </div>
      </div>
    </section>
  );
}

export default function PavillonsCorridor() {
  return (
    <div className="pav-corridor">
      {PAVILLONS.map((pavillon, index) => (
        <Pavillon key={pavillon.slug} pavillon={pavillon} index={index} />
      ))}
    </div>
  );
}
