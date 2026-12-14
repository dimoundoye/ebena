import { CATEGORIES_PARTENAIRE } from '../data/site.js';
import Reveal from './Reveal.jsx';
import './PartnersWall.css';

// Un logo, cliquable s'il a un site web
function Logo({ partner }) {
  const image = <img src={partner.logo} alt={partner.nom} loading="lazy" />;
  return partner.lien ? (
    <a href={partner.lien} target="_blank" rel="noreferrer" aria-label={`${partner.nom} (nouvel onglet)`}>
      {image}
    </a>
  ) : (
    image
  );
}

function Logos({ items }) {
  return (
    <ul className="partners__grid">
      {items.map((partner, index) => (
        <Reveal as="li" key={partner.id} className="partners__item" delay={(index % 6) * 0.05}>
          <Logo partner={partner} />
        </Reveal>
      ))}
    </ul>
  );
}

// Mur de logos par catégorie (page Partenaires). `items` : partenaires publiés (voir usePartenaires) ;
// seuls ceux qui ont un logo y figurent.
export default function PartnersWall({ items, groups = ['institutions', 'partenaires'] }) {
  return (
    <div className="partners">
      {groups.map((group) => {
        const logos = items.filter((item) => item.categorie === group && item.logo);
        if (!logos.length) return null;
        return (
          <div key={group}>
            <h2 className="partners__title">{CATEGORIES_PARTENAIRE[group]}</h2>
            <Logos items={logos} />
          </div>
        );
      })}
    </div>
  );
}
