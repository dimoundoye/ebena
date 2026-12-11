import { MapPin } from 'lucide-react';
import { EVENT } from '../data/site.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { srcSet } from '../lib/images.js';
import Button from '../components/Button.jsx';
import SceneFlow, { Scene } from '../components/scene/SceneFlow.jsx';
import CourRoyale from '../components/CourRoyale.jsx';
import SceneProjects from '../components/SceneProjects.jsx';
import Carrefour from '../components/Carrefour.jsx';
import {
  Benin,
  Chiffres,
  Exposer,
  Imaginaire,
  Leaders,
  Parrain,
  Partenaires,
  Pavillons,
  Pourquoi,
  RendezVous,
  Voyage,
} from './home/HomeSections.jsx';
import './Home.css';
import './home/HomeSections.css';

function Hero() {
  return (
    <section className="hero">
      <div className="container hero__grid">
        <div className="hero__text">
          <h1 className="hero__title hero-in" style={{ '--d': '0.15s' }}>
            <img
              src="/images/logo-ebena.webp"
              srcSet={srcSet('/images/logo-ebena.webp', 1184, [640])}
              sizes="(max-width: 900px) min(92vw, 640px), min(48vw, 640px)"
              alt="ÉBËNA — Carrefour des talents, des identités et de l’avenir"
              width="1184"
              height="330"
              fetchPriority="high"
            />
          </h1>

          <p className="hero__script script hero-in" style={{ '--d': '0.45s' }}>
            {EVENT.signature}
            <svg className="hero__stroke" viewBox="0 0 320 24" preserveAspectRatio="none" aria-hidden="true">
              <path d="M4 18 C 90 6, 200 2, 316 10" />
            </svg>
          </p>

          <p className="lead hero__lead hero-in" style={{ '--d': '0.6s' }}>
            {EVENT.baseline} : trois jours dédiés à l’excellence, à l’innovation et à la créativité africaines et afro-descendantes.
          </p>

          <div className="hero__meta hero-in" style={{ '--d': '0.7s' }}>
            <div>
              <p className="hero__date">{EVENT.dates}</p>
              <p className="hero__meta-label">Du vendredi au dimanche</p>
            </div>
            <span className="hero__meta-sep" aria-hidden="true" />
            <div>
              <p className="hero__venue">
                <MapPin aria-hidden="true" /> {EVENT.venue}
              </p>
              <p className="hero__meta-label">{EVENT.city}</p>
            </div>
          </div>

          <div className="hero__actions hero-in" style={{ '--d': '0.8s' }}>
            <Button to="/inscription" size="lg">
              Je m’inscris
            </Button>
            <Button to="/exposants" variant="ghost" size="lg">
              Devenir exposant
            </Button>
          </div>
        </div>

        <div className="hero__visual">
          <div className="hero__sun" aria-hidden="true" />
          <div className="hero__band band-zigzag-v" aria-hidden="true" />
          <div className="hero__arch-frame arch-frame">
            <div className="arch hero__arch">
              <img
                src="/images/hero-portrait.webp"
                alt="Visage d’une femme orné de motifs africains peints en blanc, visuel officiel d’ÉBËNA 2027"
                width="570"
                height="1091"
                fetchPriority="high"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// Après le hero, la page défile normalement ; chaque section arrive avec sa propre transition
// (balayage, porte en arche, rideau, cercle doré…) qui avance au rythme du défilement.
export default function Home() {
  useDocumentMeta(
    null,
    'ÉBËNA, le grand rendez-vous de la création africaine en Europe : 4, 5 et 6 juin 2027 au Parc des Chantiers, Nantes. Six pavillons, la Scène ÉBËNA, le Bénin pays invité d’honneur.'
  );

  return (
    <>
      <Hero />
      <SceneFlow>
        <Scene id="pourquoi">
          <Pourquoi />
        </Scene>
        <Scene id="imaginaire" tone="sable" transition="fondu">
          <Imaginaire />
        </Scene>
        <Scene id="en-chiffres" transition="fondu">
          <Chiffres />
        </Scene>
        <Scene id="carrefour" tone="ebene" transition="fondu" className="scene--flush">
          <Carrefour />
        </Scene>
        <Scene id="pavillons" tone="sable" transition="porte">
          <Pavillons />
        </Scene>
        <Scene id="scene" transition="fondu">
          <SceneProjects />
        </Scene>
        <Scene id="cour-royale" tone="bordeaux" transition="fondu">
          <CourRoyale />
        </Scene>
        <Scene id="voyage" tone="sable" transition="fondu">
          <Voyage />
        </Scene>
        <Scene id="leaders" tone="ebene" transition="fondu">
          <Leaders />
        </Scene>
        <Scene id="benin" transition="fondu">
          <Benin />
        </Scene>
        <Scene id="parrain" tone="sable" transition="fondu">
          <Parrain />
        </Scene>
        <Scene id="exposants" transition="fondu">
          <Exposer />
        </Scene>
        <Scene id="partenaires" tone="sable" transition="fondu">
          <Partenaires />
        </Scene>
        <Scene id="rendez-vous" tone="soleil" transition="cercle">
          <RendezVous />
        </Scene>
      </SceneFlow>
    </>
  );
}
