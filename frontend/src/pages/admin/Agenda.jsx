import { CalendarPlus, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { ListState, PageHead, useAdminApi } from './shared.jsx';
import { jourLabel, typeLabel, typeSuggestions } from '../../lib/agenda.js';
import {
  ChoiceChips,
  EditorPanel,
  Etat,
  Field,
  PublishCheck,
  Select,
  TextArea,
  TextInput,
  options,
  pick,
  useContenus,
  useEditor,
  useReferentiels,
} from './contenus.jsx';

const FIELDS = ['titre', 'jour', 'heure_debut', 'heure_fin', 'espace', 'type', 'lieu', 'intervenants', 'description', 'statut', 'publie'];

const VIDE = {
  titre: '',
  jour: '2027-06-04',
  heure_debut: '',
  heure_fin: '',
  espace: '',
  type: '',
  lieu: '',
  intervenants: '',
  description: '',
  statut: 'provisoire',
  publie: false,
};

// Les champs vides partent en `null` (une heure ou un espace non renseigné).
const toPayload = (form) => Object.fromEntries(FIELDS.map((field) => [field, form[field] === '' ? null : form[field]]));

const horaire = (item) => (item.heure_debut ? `${item.heure_debut}${item.heure_fin ? ` – ${item.heure_fin}` : ''}` : 'Horaire à venir');

function Activite({ item, referentiels, onEdit, onTogglePublie, onDelete }) {
  const meta = [referentiels.ESPACES[item.espace], typeLabel(item.type), item.lieu].filter(Boolean).join(' · ');
  return (
    <li className="contenu-row">
      <span className="contenu-row__time">{horaire(item)}</span>
      <div className="contenu-row__main">
        <strong>{item.titre}</strong>
        {meta && <span className="muted">{meta}</span>}
        {item.intervenants && <span className="contenu-row__extra">Avec {item.intervenants}</span>}
      </div>
      <div className="contenu-row__states">
        {item.publie ? <Etat tone="confirme">En ligne</Etat> : <Etat tone="brouillon">Brouillon</Etat>}
        {item.statut === 'provisoire' && <Etat tone="en_cours">À confirmer</Etat>}
      </div>
      <div className="contenu-row__actions">
        <button type="button" className="admin-icon-button" onClick={onEdit} aria-label={`Modifier « ${item.titre} »`}>
          <Pencil aria-hidden="true" />
        </button>
        <button
          type="button"
          className="admin-icon-button"
          onClick={onTogglePublie}
          aria-label={item.publie ? `Retirer « ${item.titre} » du site` : `Publier « ${item.titre} » sur le site`}
        >
          {item.publie ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
        <button type="button" className="admin-icon-button" onClick={onDelete} aria-label={`Supprimer « ${item.titre} »`}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export default function Agenda() {
  const request = useAdminApi();
  const referentiels = useReferentiels();
  const list = useContenus('agenda');
  // Les anciens types (« conference ») s'affichent par leur libellé, modifiable comme un texte libre
  const editor = useEditor((item) => (item ? { ...VIDE, ...item, espace: item.espace || '', type: typeLabel(item.type) } : { ...VIDE }));
  const { form, errors, set } = editor;

  const save = (values) =>
    request(values.id ? `/admin/agenda/${values.id}` : '/admin/agenda', { method: values.id ? 'PUT' : 'POST', body: toPayload(values) }).then(
      (data) => data.item
    );

  const togglePublie = async (item) => {
    const { item: updated } = await request(`/admin/agenda/${item.id}`, { method: 'PUT', body: { ...pick(item, FIELDS), publie: !item.publie } });
    list.upsert(updated);
  };

  const remove = async (item) => {
    if (!window.confirm(`Supprimer « ${item.titre} » de l’agenda ?`)) return;
    await request(`/admin/agenda/${item.id}`, { method: 'DELETE' });
    list.removeItem(item.id);
  };

  // Tri par jour puis horaire, comme sur le site
  const sorted = [...list.items].sort((a, b) => `${a.jour} ${a.heure_debut || '99'} ${a.titre}`.localeCompare(`${b.jour} ${b.heure_debut || '99'} ${b.titre}`));
  const enLigne = list.items.filter((item) => item.publie).length;

  return (
    <>
      <PageHead
        eyebrow="Contenu du site"
        title={
          <>
            L’<em>agenda</em> du salon
          </>
        }
        subtitle={`${enLigne} activité(s) en ligne sur ${list.items.length}. Publiez au fil des confirmations : une activité « à confirmer » est signalée comme telle sur le site.`}
      >
        <Button icon={CalendarPlus} size="sm" onClick={() => editor.open(null)}>
          Ajouter une activité
        </Button>
      </PageHead>

      {form && referentiels && (
        <EditorPanel editor={editor} title={form.id ? 'Modifier l’activité' : 'Nouvelle activité'} onSubmit={editor.submit(save, list.upsert)}>
          <div className="form-grid">
            <Field label="Titre" error={errors.titre} wide>
              <TextInput value={form.titre} onChange={set('titre')} maxLength={200} required />
            </Field>
            <Field label="Date" error={errors.jour} hint="N’importe quelle date : le salon a lieu du 4 au 6 juin 2027.">
              <input className="input" type="date" value={form.jour || ''} onChange={(event) => set('jour')(event.target.value)} min="2020-01-01" max="2100-12-31" required />
            </Field>
            <Field label="Espace" error={errors.espace} optional>
              <Select value={form.espace} onChange={set('espace')} items={options(referentiels.ESPACES)} empty="—" />
            </Field>
            <Field label="Début" error={errors.heure_debut} optional>
              <input className="input" type="time" value={form.heure_debut || ''} onChange={(event) => set('heure_debut')(event.target.value)} />
            </Field>
            <Field label="Fin" error={errors.heure_fin} optional>
              <input className="input" type="time" value={form.heure_fin || ''} onChange={(event) => set('heure_fin')(event.target.value)} />
            </Field>
            <Field label="Type d’activité" error={errors.type} hint="Tapez librement, ou choisissez une suggestion.">
              <TextInput value={form.type} onChange={set('type')} maxLength={80} list="agenda-types" placeholder="Conférence, masterclass, dégustation…" required />
              <datalist id="agenda-types">
                {typeSuggestions(list.items).map((label) => (
                  <option key={label} value={label} />
                ))}
              </datalist>
            </Field>
            <Field label="Lieu précis" error={errors.lieu} optional hint="Salle, stand, scène…">
              <TextInput value={form.lieu} onChange={set('lieu')} maxLength={160} />
            </Field>
            <Field label="Intervenants" error={errors.intervenants} optional wide hint="Noms séparés par des virgules.">
              <TextInput value={form.intervenants} onChange={set('intervenants')} maxLength={400} />
            </Field>
            <Field label="Description" error={errors.description} optional wide>
              <TextArea value={form.description} onChange={set('description')} rows={4} maxLength={3000} />
            </Field>
          </div>
          <fieldset className="field">
            <legend className="field__label">Statut</legend>
            <ChoiceChips value={form.statut} onChange={set('statut')} items={options(referentiels.STATUTS_ACTIVITE)} name="statut" ariaLabel="Statut de l’activité" />
          </fieldset>
          <PublishCheck value={form.publie} onChange={set('publie')}>
            Afficher sur le site
          </PublishCheck>
        </EditorPanel>
      )}

      <ListState loading={list.loading || !referentiels} error={list.error} count={list.items.length} empty="Aucune activité pour l’instant. Ajoutez la première dès qu’un horaire est connu." />
      {referentiels &&
        [...new Set(sorted.map((item) => item.jour))].map((jour) => {
          const items = sorted.filter((item) => item.jour === jour);
          return (
            <section key={jour} className="contenu-group">
              <h2 className="contenu-group__title">{jourLabel(jour)}</h2>
              <ul className="contenu-list">
                {items.map((item) => (
                  <Activite
                    key={item.id}
                    item={item}
                    referentiels={referentiels}
                    onEdit={() => editor.open(item)}
                    onTogglePublie={() => togglePublie(item)}
                    onDelete={() => remove(item)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
    </>
  );
}
