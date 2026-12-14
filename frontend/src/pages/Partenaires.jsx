import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { usePartenaires } from '../lib/useContenu.js';
import PageHero from '../components/PageHero.jsx';
import PartnersWall from '../components/PartnersWall.jsx';
import CtaBand from '../components/CtaBand.jsx';
import './pages.css';

// Partenaires confirmés, gérés depuis le back-office (onglet Partenaires).
export default function Partenaires() {
  useDocumentMeta('Partenaires', 'Les institutions et partenaires qui accompagnent ÉBËNA 2027 à Nantes.');
  const { items, loading } = usePartenaires();

  return (
    <>
      <PageHero
        eyebrow="Ils nous accompagnent"
        title={
          <>
            Nos <em className="text-gold">partenaires</em>
          </>
        }
        intro="Institutions françaises et africaines, associations nantaises, médias et programmes de coopération : ensemble, ils font d’ÉBËNA un pont entre Nantes, l’Afrique et le monde."
      />

      <section className="section" aria-busy={loading}>
        <div className="container">
          <PartnersWall items={items} />
        </div>
      </section>

      <CtaBand
        eyebrow="Devenir partenaire"
        title={
          <>
            Associez votre image <em className="text-gold">à l’excellence africaine</em>
          </>
        }
        text="Institutions, entreprises, médias : construisons ensemble un partenariat à la hauteur de vos ambitions."
        primary={{ to: '/contact?sujet=partenariat', label: 'Proposer un partenariat' }}
        secondary={{ to: '/exposants', label: 'Voir les packs exposants' }}
      />
    </>
  );
}
