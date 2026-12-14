import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import {
  BENIN,
  CHIFFRES,
  EVENT,
  EXPOSITIONS,
  LEADERS,
  MANIFESTE,
  PACKS,
  PARRAIN,
  PAVILLONS,
  SCENE,
  formatPrix,
  pavillonImage,
  pavillonSrcSet,
} from '../../data/site.js';
import Button from '../../components/Button.jsx';
import Countdown from '../../components/Countdown.jsx';
import Icon from '../../components/Icon.jsx';
import TramLine from '../../components/TramLine.jsx';
import { CowriePair } from '../../components/Cowrie.jsx';
import { order } from '../../components/scene/order.js';
import { srcSet } from '../../lib/images.js';
import { usePartenaires } from '../../lib/useContenu.js';

// Pourquoi ÉBËNA : l'histoire du mot et l'imaginaire visé, en une seule section ; le manifeste
// complet est sur la page Découvrir ÉBËNA.
export function Pourquoi() {
  return (
    <div className="container s-pourquoi">
      <div className="s-pourquoi__intro">
        <p className="eyebrow build" style={order(0)}>
          {MANIFESTE.title}
        </p>
        <h2 className="scene-title build" style={order(1)}>
          La réappropriation du sens historique d’un <em className="text-gold">mot</em>
        </h2>
        <div className="s-pourquoi__word">
          <span className="s-pourquoi__new build" style={order(2)}>
            ÉBËNA
          </span>
        </div>
      </div>
      <div className="s-pourquoi__text">
        <p className="s-pourquoi__paragraph build" style={order(1)}>
          {MANIFESTE.paragraphs[0]}
        </p>
        <div className="s-pourquoi__shift build" style={order(2)}>
          <p className="s-pourquoi__label">Vers un imaginaire de</p>
          <ul className="s-pourquoi__to">
            {MANIFESTE.to.map((word) => (
              <li key={word}>{word}</li>
            ))}
          </ul>
        </div>
        <Button to="/decouvrir#manifeste" variant="link" className="build" style={order(3)}>
          Lire le manifeste
        </Button>
      </div>
    </div>
  );
}

// Les chiffres, en très grand, sont pris dans une seule phrase dont chaque morceau mène
// à la section qui le détaille.
const CHIFFRE_ANCRES = ['#rendez-vous', '#pavillons', '#scene', '#benin'];

export function Chiffres() {
  const last = CHIFFRES.length - 1;
  return (
    <div className="container s-chiffres">
      <p className="eyebrow eyebrow--center build" style={order(0)}>
        ÉBËNA en chiffres
      </p>
      <h2 className="s-chiffres__phrase">
        {CHIFFRES.map((chiffre, index) => (
          <span key={chiffre.label} className="s-chiffres__line build" style={order(1 + index * 1.5)}>
            <Link to={CHIFFRE_ANCRES[index]} className="s-chiffres__part">
              <span className="s-chiffres__value">{chiffre.value}</span>&nbsp;
              <span className="s-chiffres__words">{chiffre.label}</span>
            </Link>
            {index === last && (
              <>
                &nbsp;: <span className="text-gold">le Bénin</span>.
              </>
            )}
            {/* Séparateur en fin de morceau : sur mobile, chaque morceau a sa propre ligne */}
            {index < last && (index === last - 1 ? ' et ' : ', ')}
          </span>
        ))}
      </h2>
      <p className="s-chiffres__signature build" style={order(6)}>
        Le grand rendez-vous de la création africaine en Europe
      </p>
    </div>
  );
}

// Les six pavillons en aperçu : chaque carte mène à son pavillon sur la page Pavillons.
export function Pavillons() {
  return (
    <div className="container s-pavillons">
      <div className="s-pavillons__head">
        <p className="eyebrow build" style={order(0)}>
          {EXPOSITIONS.title}
        </p>
        <h2 className="scene-title build" style={order(1)}>
          Six univers,
          <br />
          <em className="text-gold">six portes d’entrée</em>
        </h2>
        <p className="lead build" style={order(2)}>
          {EXPOSITIONS.intro}
        </p>
      </div>
      <ul className="s-pav-grid">
        {PAVILLONS.map((pavillon, index) => (
          <li key={pavillon.slug} className="build" style={order(1 + index * 0.5)}>
            <Link to={`/pavillons#${pavillon.slug}`} className="s-pav-card">
              <img
                className="s-pav-card__house"
                src={pavillonImage(pavillon.slug)}
                srcSet={pavillonSrcSet(pavillon.slug)}
                sizes="(max-width: 640px) 40vw, (max-width: 1000px) 30vw, 220px"
                alt=""
                width="1000"
                height="1000"
                loading="lazy"
                decoding="async"
              />
              <span className="s-pav-card__num">Pavillon {pavillon.numero}</span>
              <span className="s-pav-card__title">{pavillon.short}</span>
              <span className="s-pav-card__quote">« {pavillon.quote} »</span>
              <ArrowUpRight className="s-pav-card__arrow" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <Button to="/pavillons" variant="link" className="build" style={order(0)}>
        Le programme des pavillons
      </Button>
    </div>
  );
}

// Le Voyage : les trois collections, stations d'une ligne de tramway ; le tram avance au fil du
// défilement et allume chaque station à son passage (TramLine).
export function Voyage() {
  const projet = SCENE.projets[1];
  return (
    <div className="container s-voyage">
      <div className="s-pavillons__head">
        <p className="scene-kicker build" style={order(0)}>
          <Icon name={projet.icon} /> {projet.kicker}
        </p>
        <div className="s-voyage__title">
          <h2 className="scene-title build" style={order(1)}>
            {projet.title}
          </h2>
          <p className="scene-quote build" style={order(2)}>
            « {projet.quote} »
          </p>
        </div>
        <p className="lead build" style={order(3)}>
          {projet.excerpt}
        </p>
      </div>
      <TramLine />

      <Button to="/pavillons#voyage" variant="link" className="build" style={order(0)}>
        Le parcours en détail
      </Button>
    </div>
  );
}

// La Méthode des Leaders, en résumé : les affiches donnent déjà nom, fonction et pays de chaque
// intervenant (repris dans le texte alternatif) ; le cycle complet est sur la page Pavillons.
export function Leaders() {
  const projet = SCENE.projets[2];
  return (
    <div className="container s-leaders">
      <div className="s-pavillons__head">
        <p className="scene-kicker build" style={order(0)}>
          <Icon name={projet.icon} /> {projet.kicker}
        </p>
        <div className="s-voyage__title">
          <h2 className="scene-title build" style={order(1)}>
            {projet.title}
          </h2>
          <p className="scene-quote build" style={order(2)}>
            « {projet.quote} »
          </p>
        </div>
        <p className="lead build" style={order(3)}>
          {projet.excerpt}
        </p>
      </div>
      <ul className="s-leaders__posters build" style={order(1)}>
        {LEADERS.map((leader) => (
          <li key={leader.slug}>
            <Link to="/pavillons#leaders" className="s-leaders__poster">
              <img
                src={`/images/leaders/${leader.slug}-480.webp`}
                srcSet={srcSet(`/images/leaders/${leader.slug}.webp`, 615, [160, 480])}
                sizes="(max-width: 640px) 46vw, (max-width: 1000px) 30vw, 200px"
                alt={`${leader.name}, ${leader.role} (${leader.pays})`}
                width="615"
                height="922"
                loading="lazy"
                decoding="async"
              />
            </Link>
          </li>
        ))}
      </ul>
      <Button to="/pavillons#leaders" variant="link" className="build" style={order(0)}>
        Le cycle en détail
      </Button>
    </div>
  );
}

// Le Bénin, pays invité d'honneur, et son parrain, Claudy Siar, dans une même section.
export function Benin() {
  return (
    <div className="container s-benin">
      <figure className="s-parrain__photo build" style={order(0)}>
        <div className="arch-frame">
          <div className="arch">
            <img
              src="/images/parrain-claudy-siar.webp"
              srcSet={srcSet('/images/parrain-claudy-siar.webp', 768, [480])}
              sizes="(max-width: 900px) 70vw, min(47vh, 400px)"
              alt={`${PARRAIN.name}, parrain d’ÉBËNA 2027`}
              width="768"
              height="1004"
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
        <span className="s-benin__badge" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </figure>
      <div className="s-benin__text">
        <p className="eyebrow build" style={order(1)}>
          Pays invité d’honneur
        </p>
        <h2 className="scene-title build" style={order(2)}>
          Le Bénin <em className="text-gold">en lumières</em>, l’Afrique en mouvement
        </h2>
        <p className="s-benin__lead build" style={order(3)}>
          {BENIN.text}
        </p>
        <blockquote className="s-benin__parrain build" style={order(4)}>
          <p className="s-benin__parrain-label">{PARRAIN.title}</p>
          <p className="s-benin__quote">« {PARRAIN.quote} »</p>
          <footer>
            <strong>{PARRAIN.name}</strong>, {PARRAIN.role.charAt(0).toLowerCase() + PARRAIN.role.slice(1)}
          </footer>
        </blockquote>
        <div className="s-benin__links build" style={order(5)}>
          <Button to="/decouvrir#benin" variant="link">
            Le Bénin à ÉBËNA
          </Button>
          <Button to="/decouvrir#parrain" variant="link">
            Lire le mot du parrain
          </Button>
        </div>
      </div>
    </div>
  );
}

// Espaces insécables : « 18 m² » ou « 600 € HT » ne se coupent pas en fin de ligne
const insecable = (text) => text.replace(/ /g, '\u00a0');

// Exposants : un bandeau qui résume les formules ; le détail des packs est sur la page Exposants.
export function Exposer() {
  const prixMin = Math.min(...PACKS.map((pack) => pack.prix));
  return (
    <div className="container">
      <div className="s-exposer">
        <div className="s-exposer__text">
          <p className="eyebrow build" style={order(0)}>
            Exposants et sponsors
          </p>
          <h2 className="scene-title build" style={order(1)}>
            Exposez à <em className="text-gold">ÉBËNA</em>
          </h2>
          <p className="lead build" style={order(2)}>
            Trois formules de stand, de {insecable(PACKS[0].surface)} à {insecable(PACKS[PACKS.length - 1].surface)}, à
            partir de {insecable(`${formatPrix(prixMin)} HT`)} : visibilité, networking et rencontres professionnelles pendant trois jours.
          </p>
        </div>
        <ul className="s-exposer__packs build" style={order(3)}>
          {PACKS.map((pack) => (
            <li key={pack.id} className={`s-exposer__pack s-exposer__pack--${pack.id}`}>
              <span className="s-exposer__pack-name">{pack.name}</span>
              <span className="s-exposer__pack-meta">
                {pack.surface} · {formatPrix(pack.prix)} HT
              </span>
            </li>
          ))}
        </ul>
        <div className="s-exposer__actions build" style={order(4)}>
          <Button to="/exposants">Voir les formules</Button>
          <Button to="/contact?sujet=partenariat" variant="ghost">
            Devenir partenaire
          </Button>
        </div>
      </div>
    </div>
  );
}

// Aperçu des partenaires (gérés depuis le back-office) ; la page Partenaires les présente par catégorie.
export function Partenaires() {
  const { items } = usePartenaires();
  const logos = items.filter((item) => item.logo);
  return (
    <div className="container s-partenaires">
      <div className="s-partenaires__head">
        <div className="build" style={order(0)} aria-hidden="true">
          <CowriePair className="s-partenaires__cowries" />
        </div>
        <h2 className="scene-title build" style={order(1)}>
          Ils accompagnent <em className="text-gold">ÉBËNA</em>
        </h2>
      </div>
      <ul className="s-logos">
        {logos.map((partner, index) => (
          <li key={partner.id} className="s-logos__item build" style={order(index * 0.5)}>
            <img src={partner.logo} alt={partner.nom} loading="lazy" decoding="async" />
          </li>
        ))}
      </ul>
      <Button to="/partenaires" variant="link" className="build" style={order(0)}>
        Tous nos partenaires
      </Button>
    </div>
  );
}

export function RendezVous() {
  return (
    <div className="container s-rdv">
      <p className="eyebrow eyebrow--center build" style={order(0)}>
        Ouverture le 4 juin 2027
      </p>
      <h2 className="scene-title build" style={order(1)}>
        Le compte à rebours <em className="text-gold">est lancé</em>
      </h2>
      <div className="build" style={order(2)}>
        <Countdown className="countdown--large" showTitle={false} />
      </div>
      <p className="s-rdv__where build" style={order(3)}>
        {EVENT.datesLong} · {EVENT.venue}, {EVENT.city}
      </p>
      <div className="s-rdv__actions build" style={order(4)}>
        <Button to="/inscription" size="lg">
          Je m’inscris
        </Button>
        <Button to="/exposants" variant="ghost" size="lg">
          Devenir exposant
        </Button>
      </div>
    </div>
  );
}
