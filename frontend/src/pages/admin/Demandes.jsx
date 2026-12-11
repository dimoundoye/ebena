import { useState } from 'react';
import { Mail, StickyNote, Trash2 } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { SUJETS } from '../../data/site.js';
import {
  ExportLink,
  FilterSelect,
  formatDate,
  label,
  ListState,
  NoteInterne,
  PageHead,
  SearchInput,
  StatusBadge,
  STATUTS_DEMANDE,
  useAdminApi,
  useAdminList,
  useDebounced,
} from './shared.jsx';

// Demandes reçues par le formulaire de contact, rangées par type (un onglet par motif)
// et suivies comme les demandes de stand : nouveau → en cours → traité, avec une note interne.
export default function Demandes() {
  const request = useAdminApi();
  const [search, setSearch] = useState('');
  const [statut, setStatut] = useState('');
  const [sujet, setSujet] = useState('');
  const q = useDebounced(search);
  // Le type est filtré ici (pas par l'API) pour garder les compteurs de chaque onglet.
  const list = useAdminList('messages', { q, statut });
  const items = sujet ? list.items.filter((item) => item.sujet === sujet) : list.items;
  const count = (value) => list.items.filter((item) => (!value || item.sujet === value) && item.statut === 'nouveau').length;
  const exportQs = [list.qs, sujet && `sujet=${sujet}`].filter(Boolean).join('&');

  const patch = async (item, body) => {
    const { item: updated } = await request(`/admin/messages/${item.id}`, { method: 'PATCH', body });
    list.update((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
  };

  const remove = async (item) => {
    if (!window.confirm(`Supprimer définitivement la demande de ${item.nom} ?`)) return;
    await request(`/admin/messages/${item.id}`, { method: 'DELETE' });
    list.update((rows) => rows.filter((row) => row.id !== item.id));
  };

  const tabs = [{ value: '', label: 'Toutes' }, ...SUJETS];

  return (
    <>
      <PageHead
        eyebrow="Formulaire de contact"
        title={
          <>
            Demandes <em>reçues</em>
          </>
        }
        subtitle={`${count('')} nouvelle(s) sur ${list.items.length} · partenaires, professionnels, presse, bénévoles…`}
      >
        <ExportLink resource="messages" qs={exportQs} />
      </PageHead>

      <div className="admin-tabs" role="tablist" aria-label="Type de demande">
        {tabs.map((tab) => {
          const nouveaux = count(tab.value);
          return (
            <button
              key={tab.value || 'toutes'}
              type="button"
              role="tab"
              aria-selected={sujet === tab.value}
              className={`admin-tab ${sujet === tab.value ? 'is-active' : ''}`}
              onClick={() => setSujet(tab.value)}
            >
              {tab.label.replace(' / Africa Business Meeting', '')}
              {nouveaux > 0 && (
                <span className="admin-tab__count" aria-label={`${nouveaux} nouvelle(s)`}>
                  {nouveaux}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="admin-toolbar">
        <SearchInput value={search} onChange={setSearch} placeholder="Nom, e-mail, contenu, note…" />
        <FilterSelect value={statut} onChange={setStatut} options={STATUTS_DEMANDE} allLabel="Tous les statuts" ariaLabel="Filtrer par statut" />
      </div>

      <ListState loading={list.loading} error={list.error} count={items.length} empty="Aucune demande ne correspond à ces critères." />
      <ul className="messages">
        {items.map((item) => (
          <Demande key={item.id} item={item} onPatch={(body) => patch(item, body)} onDelete={() => remove(item)} />
        ))}
      </ul>
    </>
  );
}

function Demande({ item, onPatch, onDelete }) {
  const [noteOpen, setNoteOpen] = useState(Boolean(item.note_interne));
  return (
    <li className={`message ${item.statut === 'nouveau' ? 'is-unread' : ''}`}>
      <header className="message__head">
        <div>
          <span className="message__type">{label(SUJETS, item.sujet)}</span>
          <strong>{item.nom}</strong>
          <span className="muted">Reçue le {formatDate(item.created_at)}</span>
        </div>
        <div className="message__status">
          <StatusBadge value={item.statut} list={STATUTS_DEMANDE} />
          <select
            className="admin-select admin-select--small"
            value={item.statut}
            onChange={(event) => onPatch({ statut: event.target.value })}
            aria-label={`Changer le statut de la demande de ${item.nom}`}
          >
            {STATUTS_DEMANDE.map((statut) => (
              <option key={statut.value} value={statut.value}>
                {statut.label}
              </option>
            ))}
          </select>
        </div>
      </header>
      <p className="message__contact">
        <a href={`mailto:${item.email}`}>{item.email}</a>
        {item.telephone && <span> · {item.telephone}</span>}
      </p>
      <p className="message__body">{item.message}</p>
      {noteOpen && <NoteInterne value={item.note_interne} onSave={(note) => onPatch({ note_interne: note })} placeholder="Suite donnée, personne en charge, relance prévue…" />}
      <div className="message__actions">
        <Button href={`mailto:${item.email}?subject=${encodeURIComponent(`ÉBËNA 2027 — ${label(SUJETS, item.sujet)}`)}`} size="sm" icon={Mail}>
          Répondre
        </Button>
        {!noteOpen && (
          <Button variant="ghost" size="sm" icon={StickyNote} onClick={() => setNoteOpen(true)}>
            Ajouter une note
          </Button>
        )}
        <button type="button" className="admin-icon-button" onClick={onDelete} aria-label={`Supprimer la demande de ${item.nom}`}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}
