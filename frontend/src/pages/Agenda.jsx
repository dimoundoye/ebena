import { useMemo, useState } from 'react';
import { CalendarClock, MapPin } from 'lucide-react';
import { ESPACES, EVENT, JOURS } from '../data/site.js';
import { jourLabel, typeLabel } from '../lib/agenda.js';
import { useDocumentMeta } from '../lib/useDocumentMeta.js';
import { useContenu } from '../lib/useContenu.js';
import Button from '../components/Button.jsx';
import PageHero from '../components/PageHero.jsx';
import CtaBand from '../components/CtaBand.jsx';
import './pages.css';
import './Contenus.css';

// Programme jour par jour, saisi dans le back-office (onglet Agenda) et publié au fil des confirmations.
function Activite({ item }) {
  const meta = [typeLabel(item.type), ESPACES[item.espace]].filter(Boolean).join(' · ');
  return (
    <li className="agenda-item">
      <p className="agenda-item__time">
        {item.heure_debut ? (
          <>
            <time>{item.heure_debut.replace(':', 'h')}</time>
            {item.heure_fin && <small>→ {item.heure_fin.replace(':', 'h')}</small>}
          </>
        ) : (
          <small>Horaire à venir</small>
        )}
      </p>
      <div className="agenda-item__body">
        {meta && <p className="agenda-item__meta">{meta}</p>}
        <h3 className="agenda-item__title">{item.titre}</h3>
        {item.intervenants && <p className="agenda-item__people">Avec {item.intervenants}</p>}
        {item.description && <p className="agenda-item__text">{item.description}</p>}
        {item.lieu && (
          <p className="agenda-item__place">
            <MapPin aria-hidden="true" /> {item.lieu}
          </p>
        )}
      </div>
      {item.statut === 'provisoire' && <span className="agenda-item__badge">À confirmer</span>}
    </li>
  );
}

function AgendaVide() {
  return (
    <div className="contenu-vide gold-panel">
      <CalendarClock aria-hidden="true" />
      <h2 className="h3">La programmation arrive</h2>
      <p className="lead">
        Conférences, showcases, défilés et rencontres professionnelles sont publiés ici au fil des confirmations. Inscrivez-vous pour
        recevoir le programme en avant-première.
      </p>
      <div className="contenu-vide__actions">
        <Button to="/inscription">Je m’inscris</Button>
        <Button to="/pavillons" variant="ghost">
          Découvrir les pavillons
        </Button>
      </div>
    </div>
  );
}

export default function Agenda() {
  useDocumentMeta('Agenda', `Le programme jour par jour d’ÉBËNA 2027 : conférences, showcases, défilés et rencontres, ${EVENT.datesLong.toLowerCase()} au ${EVENT.venue}, ${EVENT.city}.`);
  const { data, loading } = useContenu('/agenda');
  const items = useMemo(() => data?.items || [], [data]);

  // Onglets : les trois jours du salon, plus toute autre date où une activité est publiée (avant-programme, after…)
  const jours = useMemo(() => {
    const dates = [...new Set([...JOURS.map((day) => day.value), ...items.map((item) => item.jour)])].sort();
    return dates.map((value) => ({ value, label: JOURS.find((day) => day.value === value)?.label || jourLabel(value) }));
  }, [items]);

  const [choix, setJour] = useState('');
  const [espace, setEspace] = useState('');
  // Jour affiché : celui choisi, sinon la prochaine date qui a des activités (dates passées en dernier recours)
  const today = new Date().toLocaleDateString('sv-SE');
  const avecActivites = jours.filter((day) => items.some((item) => item.jour === day.value));
  const jour = choix || (avecActivites.find((day) => day.value >= today) || avecActivites[0] || jours[0]).value;
  const duJour = items.filter((item) => item.jour === jour);
  // Le filtre par espace n'apparaît que s'il aide vraiment à choisir (plusieurs espaces ce jour-là)
  const espaces = [...new Set(duJour.map((item) => item.espace).filter(Boolean))];
  const visibles = espace && espaces.includes(espace) ? duJour.filter((item) => item.espace === espace) : duJour;

  return (
    <>
      <PageHero
        eyebrow={`${EVENT.dates} · ${EVENT.venue}`}
        title={
          <>
            L’<em className="text-gold">agenda</em> du salon
          </>
        }
        intro="Trois jours de conférences, de showcases, de défilés et de rencontres. Le programme s’enrichit au fil des confirmations : les rendez-vous encore à confirmer sont signalés."
      />

      <section className="section" aria-busy={loading}>
        <div className="container agenda">
          {!loading && !items.length ? (
            <AgendaVide />
          ) : (
            <>
              <div className={`agenda__days ${jours.length > 3 ? 'agenda__days--many' : ''}`} role="tablist" aria-label="Jour du programme">
                {jours.map((day) => {
                  const count = items.filter((item) => item.jour === day.value).length;
                  return (
                    <button
                      key={day.value}
                      type="button"
                      role="tab"
                      aria-selected={jour === day.value}
                      className={`agenda__day ${jour === day.value ? 'is-active' : ''}`}
                      onClick={() => {
                        setJour(day.value);
                        setEspace('');
                      }}
                    >
                      <span>{day.label}</span>
                      <small>{count ? `${count} rendez-vous` : 'Programme à venir'}</small>
                    </button>
                  );
                })}
              </div>

              {espaces.length > 1 && (
                <div className="agenda__filters" role="group" aria-label="Filtrer par espace">
                  {['', ...espaces].map((value) => (
                    <button key={value || 'tous'} type="button" className={`agenda__filter ${espace === value ? 'is-active' : ''}`} aria-pressed={espace === value} onClick={() => setEspace(value)}>
                      {value ? ESPACES[value] : 'Tous les espaces'}
                    </button>
                  ))}
                </div>
              )}

              {visibles.length ? (
                <ul className="agenda__list" role="tabpanel">
                  {visibles.map((item) => (
                    <Activite key={item.id} item={item} />
                  ))}
                </ul>
              ) : (
                !loading && <p className="agenda__none lead">Le programme de cette journée sera publié prochainement.</p>
              )}
            </>
          )}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
