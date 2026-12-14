import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  ExternalLink,
  KeyRound,
  FileText,
  Handshake,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import Button from '../../components/Button.jsx';
import { api } from '../../lib/api.js';
import { useDocumentMeta } from '../../lib/useDocumentMeta.js';
import { formatPrix, INTERETS, JOURS, PACKS, PAVILLONS, PROFILS, SUJETS } from '../../data/site.js';
import {
  AdminContext,
  BarList,
  ExportLink,
  FilterSelect,
  formatDate,
  formatNumber,
  label,
  ListState,
  NoteInterne,
  PageHead,
  SearchInput,
  StatusBadge,
  STATUTS,
  STATUTS_DEMANDE,
  useAdmin,
  useAdminApi,
  useAdminList,
  useDebounced,
} from './shared.jsx';
import Demandes from './Demandes.jsx';
import Equipe from './Equipe.jsx';
import Donnees from './Donnees.jsx';
import Agenda from './Agenda.jsx';
import Actualites from './Actualites.jsx';
import Partenaires from './Partenaires.jsx';
import Compte from './Compte.jsx';
import './admin.css';

const packName = (id) => PACKS.find((pack) => pack.id === id)?.name || id;
const pavillonName = (slug) => (slug === 'indecis' ? 'À définir' : PAVILLONS.find((p) => p.slug === slug)?.short || slug);

// Jours restants avant l'ouverture du salon (vendredi 4 juin 2027), en libellé d'en-tête.
const OUVERTURE = new Date('2027-06-04T10:00:00+02:00');
function countdown() {
  const days = Math.ceil((OUVERTURE - Date.now()) / 86_400_000);
  if (days > 1) return `J-${days} avant l’ouverture`;
  if (days === 1) return 'Ouverture demain';
  return 'ÉBËNA 2027';
}

/* --- Vue d'ensemble ------------------------------------------------------------------------- */

const TYPES_ACTIVITE = {
  reservations: 'Demandes de stand',
  inscriptions: 'Inscriptions visiteurs',
  demandes: 'Demandes (contact)',
  newsletter: 'Abonnés newsletter',
};

const formatWeek = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

// Formulaires reçus par semaine : une seule série (le total), le détail par type dans l'infobulle
// et dans un tableau lu par les lecteurs d'écran. Barres arrondies en haut, posées sur la ligne de base.
function ActivityChart({ semaines }) {
  const types = Object.keys(TYPES_ACTIVITE).filter((type) => semaines.some((week) => type in week));
  const rows = semaines.map((week) => ({ ...week, total: types.reduce((sum, type) => sum + (week[type] || 0), 0) }));
  const max = Math.max(...rows.map((row) => row.total));
  // Graduation : 0, la moitié et le haut de l'échelle, arrondis à l'entier supérieur
  const top = Math.max(4, Math.ceil(max / 4) * 4);
  const ticks = [top, top / 2, 0];
  const total = rows.reduce((sum, row) => sum + row.total, 0);

  return (
    <figure className="activity">
      <div className="activity__plot" aria-hidden="true">
        <div className="activity__grid">
          {ticks.map((tick) => (
            <span key={tick} className="activity__tick" style={{ bottom: `${(tick / top) * 100}%` }}>
              {formatNumber(tick)}
            </span>
          ))}
        </div>
        <div className="activity__bars">
          {rows.map((row) => (
            <div key={row.semaine} className="activity__col" tabIndex={-1}>
              <span className="activity__bar" style={{ height: `${(row.total / top) * 100}%` }} />
              <span className="activity__tip">
                <strong>Semaine du {formatWeek(row.semaine)}</strong>
                {types.map((type) => (
                  <span key={type}>
                    {TYPES_ACTIVITE[type]} <b>{formatNumber(row[type])}</b>
                  </span>
                ))}
                <span className="activity__tip-total">
                  Total <b>{formatNumber(row.total)}</b>
                </span>
              </span>
              <span className="activity__label">{formatWeek(row.semaine)}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="activity__caption">
        {formatNumber(total)} formulaire{total > 1 ? 's' : ''} reçu{total > 1 ? 's' : ''} sur les 12 dernières semaines · survolez une barre pour le détail
      </figcaption>
      {/* Un tableau ne se réduit pas sous la largeur de son contenu : c'est son conteneur qui est masqué. */}
      <div className="sr-only">
        <table>
          <caption>Formulaires reçus par semaine</caption>
          <thead>
            <tr>
              <th scope="col">Semaine du</th>
              {types.map((type) => (
                <th key={type} scope="col">
                  {TYPES_ACTIVITE[type]}
                </th>
              ))}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.semaine}>
                <th scope="row">{formatWeek(row.semaine)}</th>
                {types.map((type) => (
                  <td key={type}>{row[type]}</td>
                ))}
                <td>{row.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Tile({ label: tileLabel, value, detail, to, icon: IconComponent, feature }) {
  return (
    <Link to={to} className={feature ? 'tile tile--feature' : 'tile'}>
      <span className="tile__top">
        <span className="tile__label">{tileLabel}</span>
        <span className="tile__badge" aria-hidden="true">
          <IconComponent className="tile__icon" />
          <ArrowUpRight className="tile__arrow" />
        </span>
      </span>
      <span>
        <span className={String(value).length > 7 ? 'tile__value tile__value--long' : 'tile__value'}>{value}</span>
        <span className="tile__detail">{detail}</span>
      </span>
    </Link>
  );
}

function Overview() {
  const request = useAdminApi();
  const { admin } = useAdmin();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    request('/admin/stats')
      .then((data) => {
        setStats(data);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [request]);

  useEffect(load, [load]);

  const head = (
    <PageHead
      eyebrow={countdown()}
      title={
        <>
          Vue d’<em>ensemble</em>
        </>
      }
      subtitle={`Bonjour ${admin.nom || ''}`.trim() + ', voici le suivi des demandes d’ÉBËNA 2027.'}
    >
      <Button variant="ghost" size="sm" icon={RefreshCw} onClick={load}>
        Actualiser
      </Button>
    </PageHead>
  );

  if (error || !stats) {
    return (
      <>
        {head}
        <p className={error ? 'admin-empty admin-empty--error' : 'admin-empty'}>{error || 'Chargement…'}</p>
      </>
    );
  }

  const { totals } = stats;
  const see = (onglet) => admin.onglets.includes(onglet);
  const tiles = [
    see('demandes') && {
      label: 'Demandes à traiter',
      value: formatNumber(totals.demandes_nouvelles),
      detail: `sur ${formatNumber(totals.demandes)} reçue(s) par le formulaire de contact`,
      to: 'demandes',
      icon: Inbox,
      feature: true,
    },
    see('reservations') && {
      label: 'Demandes de stand',
      value: formatNumber(totals.reservations),
      detail: `${formatNumber(totals.reservations_nouvelles)} à traiter`,
      to: 'reservations',
      icon: Store,
    },
    see('reservations') && {
      label: 'Stands confirmés (estimation)',
      value: `${formatPrix(stats.montantStands.confirme)} HT`,
      detail: `sur ${formatPrix(stats.montantStands.demande)} HT demandés, d’après la grille de tarifs`,
      to: 'reservations',
      icon: CircleCheck,
    },
    see('inscriptions') && {
      label: 'Inscriptions visiteurs',
      value: formatNumber(totals.inscriptions),
      detail: 'pré-inscriptions',
      to: 'inscriptions',
      icon: Users,
    },
    see('newsletter') && {
      label: 'Abonnés newsletter',
      value: formatNumber(totals.newsletter),
      detail: 'avec consentement enregistré',
      to: 'newsletter',
      icon: Newspaper,
    },
  ].filter(Boolean);

  if (!tiles.length) {
    return (
      <>
        {head}
        <p className="admin-empty">Aucune rubrique ne vous est encore ouverte. Demandez à l’administrateur principal de vous donner accès aux onglets utiles.</p>
      </>
    );
  }

  return (
    <>
      {head}

      <div className="tiles">
        {tiles.map((tile) => (
          <Tile key={tile.label} {...tile} />
        ))}
      </div>

      <section className="admin-panel">
        <h2 className="admin-panel__title">Formulaires reçus par semaine</h2>
        <ActivityChart semaines={stats.activite} />
      </section>

      {(see('reservations') || see('inscriptions')) && (
        <div className="admin-panels">
          {see('reservations') && (
            <section className="admin-panel">
              <h2 className="admin-panel__title">Demandes de stand par pack</h2>
              <BarList
                items={PACKS.map((pack) => ({
                  label: `Pack ${pack.name}`,
                  value: stats.packs[pack.id]?.total || 0,
                  detail: `${stats.packs[pack.id]?.confirmes || 0} confirmée(s)`,
                }))}
              />
            </section>
          )}
          {see('inscriptions') && (
            <>
              <section className="admin-panel">
                <h2 className="admin-panel__title">Visiteurs attendus par jour</h2>
                <BarList items={stats.inscriptionsParJour.map((row) => ({ label: label(JOURS, row.jour), value: row.total }))} />
              </section>
              <section className="admin-panel">
                <h2 className="admin-panel__title">Profils des visiteurs</h2>
                {stats.inscriptionsParProfil.length ? (
                  <BarList items={stats.inscriptionsParProfil.map((row) => ({ label: label(PROFILS, row.profil), value: row.total }))} />
                ) : (
                  <p className="admin-empty">Aucune inscription pour le moment.</p>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {(see('reservations') || see('demandes')) && (
        <div className="admin-panels admin-panels--two">
          {see('reservations') && (
            <section className="admin-panel">
              <h2 className="admin-panel__title">Dernières demandes de stand</h2>
              {stats.recentReservations.length ? (
                <ul className="recent">
                  {stats.recentReservations.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.entreprise}</strong>
                        <span>
                          Pack {packName(item.pack)} · {formatDate(item.created_at)}
                        </span>
                      </div>
                      <StatusBadge value={item.statut} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="admin-empty">Aucune demande pour le moment.</p>
              )}
            </section>
          )}
          {see('demandes') && (
            <section className="admin-panel">
              <h2 className="admin-panel__title">Dernières demandes reçues</h2>
              {stats.recentDemandes.length ? (
                <ul className="recent">
                  {stats.recentDemandes.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>{item.nom}</strong>
                        <span>
                          {label(SUJETS, item.sujet)} · {formatDate(item.created_at)}
                        </span>
                      </div>
                      <StatusBadge value={item.statut} list={STATUTS_DEMANDE} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="admin-empty">Aucune demande pour le moment.</p>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}

/* --- Réservations --------------------------------------------------------------------------- */

function ReservationDetails({ item, onSaveNote }) {
  return (
    <div className="details">
      <dl className="details__grid">
        <div>
          <dt>Pavillon souhaité</dt>
          <dd>{pavillonName(item.pavillon)}</dd>
        </div>
        <div>
          <dt>Pays / ville</dt>
          <dd>{[item.pays, item.ville].filter(Boolean).join(' — ') || '—'}</dd>
        </div>
        <div>
          <dt>Fonction</dt>
          <dd>{item.contact_fonction || '—'}</dd>
        </div>
        <div>
          <dt>Site web</dt>
          <dd>{item.site_web || '—'}</dd>
        </div>
        <div className="details__wide">
          <dt>Message</dt>
          <dd className="details__message">{item.message || '—'}</dd>
        </div>
      </dl>
      <NoteInterne value={item.note_interne} onSave={(note) => onSaveNote(item, note)} placeholder="Emplacement attribué, relances, paiement…" />
    </div>
  );
}

function Reservations() {
  const request = useAdminApi();
  const [search, setSearch] = useState('');
  const [statut, setStatut] = useState('');
  const [pack, setPack] = useState('');
  const [open, setOpen] = useState(null);
  const q = useDebounced(search);
  const list = useAdminList('reservations', { q, statut, pack });

  const patch = async (item, body) => {
    const { item: updated } = await request(`/admin/reservations/${item.id}`, {
      method: 'PATCH',
      body,
    });
    list.update((items) => items.map((row) => (row.id === updated.id ? updated : row)));
  };

  const remove = async (item) => {
    if (!window.confirm(`Supprimer définitivement la demande de « ${item.entreprise} » (${item.reference}) ?`)) return;
    await request(`/admin/reservations/${item.id}`, { method: 'DELETE' });
    list.update((items) => items.filter((row) => row.id !== item.id));
  };

  return (
    <>
      <PageHead
        eyebrow="Exposants"
        title={
          <>
            Demandes de <em>stand</em>
          </>
        }
        subtitle={`${list.items.length} demande(s) affichée(s)`}
      >
        <ExportLink resource="reservations" qs={list.qs} />
      </PageHead>
      <div className="admin-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Entreprise, contact, e-mail, référence…" />
        <FilterSelect value={statut} onChange={setStatut} options={STATUTS} allLabel="Tous les statuts" ariaLabel="Filtrer par statut" />
        <FilterSelect
          value={pack}
          onChange={setPack}
          options={PACKS.map((item) => ({
            value: item.id,
            label: `Pack ${item.name}`,
          }))}
          allLabel="Tous les packs"
          ariaLabel="Filtrer par pack"
        />
      </div>
      <ListState loading={list.loading} error={list.error} count={list.items.length} empty="Aucune demande ne correspond à ces critères." />
      {list.items.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Entreprise</th>
                <th>Contact</th>
                <th>Pack</th>
                <th>Statut</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <ReservationRow
                  key={item.id}
                  item={item}
                  open={open === item.id}
                  onToggle={() => setOpen(open === item.id ? null : item.id)}
                  onStatus={(value) => patch(item, { statut: value })}
                  onSaveNote={(row, note) => patch(row, { note_interne: note })}
                  onDelete={() => remove(item)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function ReservationRow({ item, open, onToggle, onStatus, onSaveNote, onDelete }) {
  const pack = PACKS.find((p) => p.id === item.pack);
  return (
    <>
      <tr className={open ? 'is-open' : ''}>
        <td>
          <strong className="mono">{item.reference}</strong>
          <span className="muted">{formatDate(item.created_at)}</span>
        </td>
        <td>
          <strong>{item.entreprise}</strong>
          <span className="muted">{item.secteur || '—'}</span>
        </td>
        <td>
          {item.contact_nom}
          <a className="muted" href={`mailto:${item.email}`}>
            {item.email}
          </a>
          <a className="muted" href={`tel:${item.telephone.replace(/[^\d+]/g, '')}`}>
            {item.telephone}
          </a>
        </td>
        <td>
          <span className={`pack-pill pack-pill--${item.pack}`}>{pack?.name}</span>
          <span className="muted">{pack ? `${formatPrix(pack.prix)} HT` : ''}</span>
        </td>
        <td>
          <StatusBadge value={item.statut} />
          <select
            className="admin-select admin-select--small"
            value={item.statut}
            onChange={(event) => onStatus(event.target.value)}
            aria-label={`Changer le statut de ${item.entreprise}`}
          >
            {STATUTS.map((statut) => (
              <option key={statut.value} value={statut.value}>
                {statut.label}
              </option>
            ))}
          </select>
        </td>
        <td className="admin-table__actions">
          <button type="button" className="admin-link" onClick={onToggle} aria-expanded={open}>
            {open ? 'Masquer' : 'Détails'}
          </button>
          <button type="button" className="admin-icon-button" onClick={onDelete} aria-label={`Supprimer la demande de ${item.entreprise}`}>
            <Trash2 aria-hidden="true" />
          </button>
        </td>
      </tr>
      {open && (
        <tr className="admin-table__details">
          <td colSpan={6}>
            <ReservationDetails item={item} onSaveNote={onSaveNote} />
          </td>
        </tr>
      )}
    </>
  );
}

/* --- Inscriptions ------------------------------------------------------------------------------- */

function Inscriptions() {
  const request = useAdminApi();
  const [search, setSearch] = useState('');
  const [jour, setJour] = useState('');
  const [profil, setProfil] = useState('');
  const q = useDebounced(search);
  const list = useAdminList('inscriptions', { q, jour, profil });

  const remove = async (item) => {
    if (!window.confirm(`Supprimer définitivement l’inscription de ${item.prenom} ${item.nom} (${item.reference}) ?`)) return;
    await request(`/admin/inscriptions/${item.id}`, { method: 'DELETE' });
    list.update((items) => items.filter((row) => row.id !== item.id));
  };

  return (
    <>
      <PageHead
        eyebrow="Visiteurs"
        title={
          <>
            Inscriptions <em>visiteurs</em>
          </>
        }
        subtitle={`${list.items.length} inscription(s) affichée(s)`}
      >
        <ExportLink resource="inscriptions" qs={list.qs} />
      </PageHead>
      <div className="admin-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Nom, e-mail, ville, référence…" />
        <FilterSelect value={jour} onChange={setJour} options={JOURS} allLabel="Tous les jours" ariaLabel="Filtrer par jour" />
        <FilterSelect value={profil} onChange={setProfil} options={PROFILS} allLabel="Tous les profils" ariaLabel="Filtrer par profil" />
      </div>
      <ListState loading={list.loading} error={list.error} count={list.items.length} empty="Aucune inscription ne correspond à ces critères." />
      {list.items.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Référence</th>
                <th>Visiteur</th>
                <th>Profil</th>
                <th>Jours</th>
                <th>Centres d’intérêt</th>
                <th>Newsletter</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong className="mono">{item.reference}</strong>
                    <span className="muted">{formatDate(item.created_at)}</span>
                  </td>
                  <td>
                    <strong>
                      {item.prenom} {item.nom}
                    </strong>
                    <a className="muted" href={`mailto:${item.email}`}>
                      {item.email}
                    </a>
                    {item.telephone && <span className="muted">{item.telephone}</span>}
                    {item.ville && <span className="muted">{item.ville}</span>}
                  </td>
                  <td>{label(PROFILS, item.profil)}</td>
                  <td>
                    {item.jours.map((value) => (
                      <span key={value} className="day-pill">
                        {label(JOURS, value).replace(/ juin$/, '')}
                      </span>
                    ))}
                  </td>
                  <td className="muted-cell">{item.interets.map((value) => label(INTERETS, value)).join(', ') || '—'}</td>
                  <td>{item.newsletter ? 'Oui' : 'Non'}</td>
                  <td className="admin-table__actions">
                    <button type="button" className="admin-icon-button" onClick={() => remove(item)} aria-label={`Supprimer l’inscription de ${item.prenom} ${item.nom}`}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* --- Newsletter -------------------------------------------------------------------------------------- */

function Newsletter() {
  const request = useAdminApi();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const list = useAdminList('newsletter', { q });

  const remove = async (item) => {
    if (!window.confirm(`Désinscrire ${item.email} de la newsletter ?`)) return;
    await request(`/admin/newsletter/${item.id}`, { method: 'DELETE' });
    list.update((items) => items.filter((row) => row.id !== item.id));
  };

  return (
    <>
      <PageHead
        eyebrow="Newsletter"
        title={
          <>
            Abonnés à la <em>newsletter</em>
          </>
        }
        subtitle={`${list.items.length} abonné(s) affiché(s). L’export contient pour chacun la preuve du consentement et son lien de désinscription personnel, à utiliser dans l’outil d’envoi.`}
      >
        <ExportLink resource="newsletter" qs={list.qs} />
      </PageHead>
      <div className="admin-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Adresse e-mail…" />
      </div>
      <ListState loading={list.loading} error={list.error} count={list.items.length} empty="Aucun abonné pour le moment." />
      {list.items.length > 0 && (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>E-mail</th>
                <th>Origine</th>
                <th>Consentement</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <a href={`mailto:${item.email}`}>{item.email}</a>
                  </td>
                  <td>{item.source === 'inscription' ? 'Inscription visiteur' : 'Site'}</td>
                  <td>
                    {formatDate(item.created_at)}
                    <span className="muted consent-text">{item.consentement_texte ? `« ${item.consentement_texte} »` : 'Texte accepté non enregistré (abonné antérieur)'}</span>
                  </td>
                  <td className="admin-table__actions">
                    <button type="button" className="admin-icon-button" onClick={() => remove(item)} aria-label={`Désinscrire ${item.email}`}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* --- Structure ------------------------------------------------------------------------------------------ */

// Onglets de la barre latérale. `onglet` : droit nécessaire (les collaborateurs ne voient que les leurs) ;
// `principal` : réservé à l'administrateur principal.
const NAV = [
  { to: '/admin', label: 'Vue d’ensemble', icon: LayoutDashboard, end: true },
  { to: '/admin/demandes', label: 'Demandes', icon: Inbox, onglet: 'demandes' },
  { to: '/admin/reservations', label: 'Demandes de stand', icon: Store, onglet: 'reservations' },
  { to: '/admin/inscriptions', label: 'Inscriptions', icon: Users, onglet: 'inscriptions' },
  { to: '/admin/newsletter', label: 'Newsletter', icon: Newspaper, onglet: 'newsletter' },
  { to: '/admin/agenda', label: 'Agenda', icon: CalendarDays, onglet: 'agenda' },
  { to: '/admin/actualites', label: 'Actualités', icon: FileText, onglet: 'actualites' },
  { to: '/admin/partenaires', label: 'Partenaires', icon: Handshake, onglet: 'partenaires' },
  { to: '/admin/donnees', label: 'Données personnelles', icon: ShieldCheck, onglet: 'donnees' },
  { to: '/admin/equipe', label: 'Équipe', icon: UserCog, principal: true },
];

const PAGES = [
  { path: 'demandes', element: <Demandes />, onglet: 'demandes' },
  { path: 'reservations', element: <Reservations />, onglet: 'reservations' },
  { path: 'inscriptions', element: <Inscriptions />, onglet: 'inscriptions' },
  { path: 'newsletter', element: <Newsletter />, onglet: 'newsletter' },
  { path: 'agenda', element: <Agenda />, onglet: 'agenda' },
  { path: 'actualites', element: <Actualites />, onglet: 'actualites' },
  { path: 'partenaires', element: <Partenaires />, onglet: 'partenaires' },
  { path: 'donnees', element: <Donnees />, onglet: 'donnees' },
  { path: 'equipe', element: <Equipe />, principal: true },
];

const allowed = (admin, item) => (item.principal ? admin.role === 'principal' : !item.onglet || admin.onglets.includes(item.onglet));

// Suit une requête média (ex. petit écran) et se met à jour quand elle change.
function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setMatches(media.matches);
    onChange();
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

const COLLAPSED_KEY = 'ebena-admin-sidebar-repliee';

export default function AdminDashboard() {
  useDocumentMeta('Back-office');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [admin, setAdmin] = useState(null);
  // Grand écran : barre repliée (icônes seules), choix mémorisé. Petit écran : tiroir ouvert ou fermé.
  const isMobile = useMediaQuery('(max-width: 900px)');
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    api('/admin/me', { signal: controller.signal })
      .then((data) => setAdmin(data.admin))
      .catch((err) => {
        if (err.name !== 'AbortError') navigate('/admin/login', { replace: true });
      });
    return () => controller.abort();
  }, [navigate]);

  const toggleCollapsed = () =>
    setCollapsed((value) => {
      localStorage.setItem(COLLAPSED_KEY, value ? '0' : '1');
      return !value;
    });

  // Le tiroir se referme quand on change de page ou qu'on repasse sur grand écran.
  useEffect(() => setDrawerOpen(false), [pathname, isMobile]);

  // Tiroir ouvert : la page dessous ne défile plus, Échap le referme.
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const onKey = (event) => event.key === 'Escape' && setDrawerOpen(false);
    document.body.classList.add('menu-open');
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('menu-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const logout = async () => {
    await api('/admin/logout', { method: 'POST' }).catch(() => {});
    navigate('/admin/login', { replace: true });
  };

  const adminContext = useMemo(() => ({ admin, setAdmin }), [admin]);
  const initials = useMemo(() => (admin?.nom || admin?.email || '?').slice(0, 1).toUpperCase(), [admin]);

  if (!admin) return <div className="admin-loading">Chargement du back-office…</div>;

  const isCollapsed = collapsed && !isMobile;
  const classes = ['admin', isCollapsed && 'admin--collapsed', drawerOpen && 'admin--drawer-open'].filter(Boolean).join(' ');
  // Libellé d'un lien : masqué à l'œil quand la barre est repliée (une infobulle prend le relais), toujours lu par les lecteurs d'écran.
  const text = (value) => <span className="admin-nav__text">{value}</span>;

  return (
    <AdminContext.Provider value={adminContext}>
      <div className={classes}>
        {/* Petit écran : barre du haut avec le logo et le bouton du menu */}
        <header className="admin-topbar">
          <Link to="/admin" className="admin-topbar__brand">
            <img src="/images/logo-ebena-sm.webp" alt="ÉBËNA, back-office" width="480" height="134" />
          </Link>
          <button type="button" className="admin-toggle" onClick={() => setDrawerOpen(true)} aria-expanded={drawerOpen} aria-controls="admin-sidebar">
            <Menu aria-hidden="true" />
            <span className="sr-only">Ouvrir le menu</span>
          </button>
        </header>

        <div className="admin-backdrop" onClick={() => setDrawerOpen(false)} aria-hidden="true" />

        <aside id="admin-sidebar" className="admin-sidebar" inert={isMobile && !drawerOpen ? true : undefined}>
          <div className="admin-sidebar__head">
            <Link to="/admin" className="admin-sidebar__brand">
              <img src="/images/logo-ebena-sm.webp" alt="ÉBËNA" width="480" height="134" />
              <span className="eyebrow">Back-office</span>
            </Link>
            {isMobile ? (
              <button type="button" className="admin-toggle" onClick={() => setDrawerOpen(false)}>
                <X aria-hidden="true" />
                <span className="sr-only">Fermer le menu</span>
              </button>
            ) : (
              <button
                type="button"
                className="admin-toggle"
                onClick={toggleCollapsed}
                aria-expanded={!collapsed}
                aria-controls="admin-sidebar"
                data-label={collapsed ? 'Déplier' : undefined}
              >
                {collapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
                <span className="sr-only">{collapsed ? 'Déplier la barre latérale' : 'Replier la barre latérale'}</span>
              </button>
            )}
          </div>
          <nav className="admin-nav" aria-label="Back-office">
            {NAV.filter((item) => allowed(admin, item)).map(({ to, label: navLabel, icon: IconComponent, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-nav__link ${isActive ? 'is-active' : ''}`} data-label={navLabel}>
                <IconComponent aria-hidden="true" /> {text(navLabel)}
              </NavLink>
            ))}
          </nav>
          <div className="admin-sidebar__footer">
            <a href="/" target="_blank" rel="noreferrer" className="admin-nav__link" data-label="Voir le site">
              <ExternalLink aria-hidden="true" /> {text('Voir le site')}
            </a>
            <Link to="/admin/compte#mot-de-passe" className="admin-nav__link" data-label="Mon mot de passe">
              <KeyRound aria-hidden="true" /> {text('Mon mot de passe')}
            </Link>
            <NavLink to="/admin/compte" className={({ isActive }) => `admin-user ${isActive ? 'is-active' : ''}`} data-label="Mon compte">
              <span className="admin-user__avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="admin-user__text">
                <span className="admin-user__name">{admin.nom || 'Mon compte'}</span>
                <span className="admin-user__email">{admin.role === 'principal' ? 'Administrateur principal' : admin.email}</span>
              </span>
            </NavLink>
            <button type="button" className="admin-nav__link admin-logout" onClick={logout} data-label="Se déconnecter">
              <LogOut aria-hidden="true" /> {text('Se déconnecter')}
            </button>
          </div>
        </aside>
        <main className="admin-main">
          <Routes>
            <Route index element={<Overview />} />
            {PAGES.filter((page) => allowed(admin, page)).map((page) => (
              <Route key={page.path} path={page.path} element={page.element} />
            ))}
            <Route path="compte" element={<Compte />} />
            <Route path="messages" element={<Navigate to="/admin/demandes" replace />} />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
        <div className="grain" aria-hidden="true" />
      </div>
    </AdminContext.Provider>
  );
}
