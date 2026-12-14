import { BENIN, CONCEPT, EQUIPE_PROJET, EQUIPE_SALON, EVENT, MANIFESTE, PARRAIN } from '../data/site.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import Button from '../components/Button.jsx';
import PageHero from '../components/PageHero.jsx';
import Reveal from '../components/Reveal.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import { Ornament } from '../components/Cowrie.jsx';
import SceneFlow, { Scene } from '../components/scene/SceneFlow.jsx';
import ClosingCta from '../components/ClosingCta.jsx';
import { ChefDeProjet, Team } from './EquipeSections.jsx';
import './pages.css';
import './Salon.css';

// Découvrir ÉBËNA : histoire, vision et valeurs, lieu, pays invité, parrain, puis l'association
// porteuse et l'équipe (ancienne page L'équipe). L'accueil n'en donne qu'un aperçu.
export default function Decouvrir() {
  useDocumentMeta(
    'Découvrir ÉBËNA',
    'Le manifeste et le concept d’ÉBËNA, le Parc des Chantiers, le Bénin pays invité d’honneur, le mot du parrain Claudy Siar, l’association Art à Conter et l’équipe du salon.'
  );

  return (
    <>
      <PageHero
        eyebrow="Découvrir ÉBËNA"
        title={
          <>
            Un carrefour des <em className="text-gold">talents</em>, des identités et de l’avenir
          </>
        }
        intro={CONCEPT.lead}
        aside={
          <figure className="salon-poster">
            <img src="/images/affiche-ebena.webp" alt="Affiche officielle d’ÉBËNA 2027" width="922" height="1383" />
          </figure>
        }
      />

      {/* Pourquoi ÉBËNA */}
      <section className="section" id="manifeste">
        <div className="container split">
          <div className="split__aside">
            <Reveal as="p" className="eyebrow">
              {MANIFESTE.title}
            </Reveal>
            <Reveal as="h2" className="h2" delay={0.08}>
              La réappropriation du sens historique d’un <em className="text-gold">mot</em>
            </Reveal>
          </div>
          <div className="split__body">
            <Reveal className="prose lead">
              {MANIFESTE.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </Reveal>
            <Reveal as="blockquote" className="pullquote" delay={0.1}>
              <p>
                C’est le passage d’un imaginaire de marchandisation et de déshumanisation à un imaginaire de création, d’excellence,
                de dignité et de fraternité.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Le concept */}
      <section className="section section--alt" id="concept">
        <div className="container split">
          <div className="split__aside">
            <Reveal as="p" className="eyebrow">
              {CONCEPT.title}
            </Reveal>
            <Reveal as="h2" className="h2" delay={0.08}>
              Une Afrique plurielle, <em className="text-gold">tournée vers l’avenir</em>
            </Reveal>
          </div>
          <div className="split__body">
            <Reveal className="prose lead">
              {CONCEPT.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </Reveal>
            <Reveal className="salon-themes" delay={0.15}>
              {EVENT.themes.map((theme, index) => (
                <span key={theme}>
                  <small>{String(index + 1).padStart(2, '0')}</small>
                  {theme}
                </span>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* Le lieu */}
      <section className="section" id="lieu">
        <div className="container">
          <SectionHeading
            eyebrow={`${EVENT.venue} · ${EVENT.city}`}
            title={
              <>
                D’un héritage de souffrance <em className="text-gold">à un espace d’espérance</em>
              </>
            }
          />
          <div className="salon-lieu">
            <Reveal className="prose lead">
              {CONCEPT.lieu.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </Reveal>
            <Reveal className="gold-panel" delay={0.12}>
              <p className="eyebrow">Au cœur du salon</p>
              <h3 className="h3">{CONCEPT.mat.title}</h3>
              <p className="lead">{CONCEPT.mat.text}</p>
              <Button to="/pavillons" variant="link">
                Découvrir les pavillons et la scène
              </Button>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Bénin */}
      <section className="section section--alt" id="benin">
        <div className="container salon-benin">
          <div className="salon-benin__head">
            <Reveal as="p" className="eyebrow">
              Pays invité d’honneur
            </Reveal>
            <Reveal as="h2" className="h2" delay={0.08}>
              {BENIN.title}
            </Reveal>
            <Reveal as="p" className="quote" delay={0.12}>
              {BENIN.slogan}
            </Reveal>
          </div>
          <Reveal as="p" className="lead salon-benin__text" delay={0.16}>
            {BENIN.text}
          </Reveal>
        </div>
      </section>

      {/* Le mot du parrain */}
      <section className="section" id="parrain">
        <div className="container feature">
          <Reveal className="feature__media">
            <div className="arch-frame salon-parrain__photo">
              <div className="arch">
                <img src="/images/parrain-claudy-siar.webp" alt={`${PARRAIN.name}, parrain d’ÉBËNA 2027`} loading="lazy" width="768" height="1004" />
              </div>
            </div>
          </Reveal>
          <div className="feature__text">
            <Reveal as="p" className="eyebrow">
              {PARRAIN.title}
            </Reveal>
            <Reveal as="h2" className="h2" delay={0.08}>
              {PARRAIN.name}
            </Reveal>
            <Reveal as="p" className="salon-parrain__role" delay={0.1}>
              {PARRAIN.role}
            </Reveal>
            <Reveal as="blockquote" className="pullquote" delay={0.14}>
              <p>{PARRAIN.quote}</p>
            </Reveal>
            <Reveal className="prose" delay={0.18}>
              {PARRAIN.paragraphs.map((paragraph) => (
                <p key={paragraph.slice(0, 24)}>{paragraph}</p>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      <SceneFlow>
        {/* L'association porteuse */}
        <Scene id="association" tone="sable" transition="fondu">
          <div className="container salon-porteurs">
            <Ornament />
            <Reveal as="p" className="eyebrow eyebrow--center">
              Un projet de l’association
            </Reveal>
            <Reveal as="h2" className="h2" delay={0.08}>
              Art à Conter
            </Reveal>
            <Reveal as="p" className="lead" delay={0.12}>
              ÉBËNA est porté par l’association Art à Conter, engagée dans la vie culturelle et associative nantaise.
            </Reveal>
            <Reveal className="salon-porteurs__actions" delay={0.16}>
              <Button to="/partenaires" variant="link">
                Voir les partenaires
              </Button>
            </Reveal>
          </div>
        </Scene>
        <Scene id="equipe" transition="fondu">
          <ChefDeProjet />
        </Scene>
        <Scene id="equipe-du-salon" tone="sable" transition="fondu">
          <Team
            eyebrow="Équipe du salon"
            title={
              <>
                L’équipe qui fait <em className="text-gold">vivre le salon</em>
              </>
            }
            people={EQUIPE_SALON}
          />
        </Scene>
        <Scene id="equipe-du-projet" transition="fondu">
          <Team
            eyebrow="Équipe du projet"
            title={
              <>
                Les forces vives <em className="text-gold">du projet</em>
              </>
            }
            people={EQUIPE_PROJET}
          />
        </Scene>
        <Scene id="rejoindre" tone="soleil" transition="cercle">
          <ClosingCta
            eyebrow="Rejoindre l’aventure"
            title={
              <>
                Envie de contribuer à <em className="text-gold">ÉBËNA</em> ?
              </>
            }
            text="Bénévoles, partenaires, médias : écrivez-nous, nous serons ravis d’échanger avec vous."
            primary={{ to: '/contact?sujet=benevolat', label: 'Nous écrire' }}
            secondary={{ to: '/exposants', label: 'Devenir exposant' }}
          />
        </Scene>
      </SceneFlow>
    </>
  );
}
