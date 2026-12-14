import { COUR_ROYALE, SCENE } from '../data/site.js';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import { order } from './scene/order.js';
import './CourRoyale.css';

// La Cour Royale de Maam, sur fond bordeaux, avec le rendu de La Penderie de Maam. `full` : texte complet (page Programme),
// sinon un résumé et un lien vers le programme (accueil).
export default function CourRoyale({ full = false }) {
  const projet = SCENE.projets[0];
  return (
    <div className="container s-cour">
      {/* La Penderie de Maam, modélisée dans Blender (design/blender/penderie.py) */}
      <figure className="s-cour__crest build" style={order(0)}>
        <img
          className="s-cour__penderie"
          src="/images/cour-royale/penderie.webp"
          srcSet="/images/cour-royale/penderie-600.webp 600w, /images/cour-royale/penderie.webp 1000w"
          sizes="(max-width: 900px) 86vw, 38vw"
          alt={`${COUR_ROYALE.maison} : une armoire royale couronnée, ouverte sur des boubous brodés d’or`}
          width="1000"
          height="1000"
          loading="lazy"
          decoding="async"
        />
        <figcaption className="s-cour__maison">{COUR_ROYALE.maison}</figcaption>
      </figure>
      <div className="s-cour__text">
        <p className="scene-kicker build" style={order(1)}>
          <Icon name={projet.icon} /> {projet.kicker} · {COUR_ROYALE.artiste}
        </p>
        <h2 className="scene-title build" style={order(2)}>
          {projet.title}
        </h2>
        <p className="scene-quote build" style={order(3)}>
          « {projet.quote} »
        </p>
        {full ? (
          <div className="prose s-cour__prose build" style={order(4)}>
            {COUR_ROYALE.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 24)}>{paragraph}</p>
            ))}
          </div>
        ) : (
          <p className="lead build" style={order(4)}>
            {COUR_ROYALE.paragraphs[1]}
          </p>
        )}
        {!full && (
          <Button to="/pavillons#cour-royale" variant="link" className="build" style={order(2)}>
            Découvrir l’exposition
          </Button>
        )}
      </div>
    </div>
  );
}
