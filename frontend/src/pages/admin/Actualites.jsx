import { ExternalLink, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { formatDate, ListState, PageHead, useAdminApi } from './shared.jsx';
import GalerieField from './Galerie.jsx';
import {
  EditorPanel,
  Etat,
  Field,
  ImageField,
  PublishCheck,
  Select,
  TextArea,
  TextInput,
  options,
  useContenus,
  useEditor,
  useReferentiels,
} from './contenus.jsx';

const FIELDS = ['titre', 'slug', 'categorie', 'chapo', 'contenu', 'image', 'image_alt', 'medias', 'publie'];

// <input type="datetime-local"> attend l'heure locale « 2027-05-04T09:30 », sans fuseau.
const toLocalInput = (iso) => {
  const date = iso ? new Date(iso) : new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const toForm = (item) =>
  item
    ? { ...item, medias: item.medias || [], publie_le: toLocalInput(item.publie_le) }
    : { titre: '', slug: '', categorie: 'annonce', chapo: '', contenu: '', image: '', image_alt: '', medias: [], publie: false, publie_le: toLocalInput() };

const toPayload = (form) => ({
  ...Object.fromEntries(FIELDS.map((field) => [field, form[field] === '' ? null : form[field]])),
  contenu: form.contenu || '',
  publie_le: form.publie_le ? new Date(form.publie_le).toISOString() : null,
});

// « 3 photos, 1 vidéo »
function galerieResume(medias) {
  const photos = medias.filter((item) => item.type === 'image').length;
  const videos = medias.length - photos;
  return [photos && `${photos} photo${photos > 1 ? 's' : ''}`, videos && `${videos} vidéo${videos > 1 ? 's' : ''}`].filter(Boolean).join(', ');
}

// En ligne, programmée (date future) ou brouillon
function etat(item) {
  if (!item.publie) return { tone: 'brouillon', label: 'Brouillon', online: false };
  if (new Date(item.publie_le) > new Date()) return { tone: 'en_cours', label: `Programmée le ${formatDate(item.publie_le)}`, online: false };
  return { tone: 'confirme', label: 'En ligne', online: true };
}

function Ligne({ item, categories, onEdit, onDelete }) {
  const state = etat(item);
  return (
    <li className="contenu-row contenu-row--media">
      <span className="contenu-row__thumb">{item.image ? <img src={item.image} alt="" loading="lazy" /> : null}</span>
      <div className="contenu-row__main">
        <span className="message__type">{categories[item.categorie] || item.categorie}</span>
        <strong>{item.titre}</strong>
        <span className="muted">
          Publication : {formatDate(item.publie_le)}
          {item.medias?.length > 0 && ` · galerie : ${galerieResume(item.medias)}`}
        </span>
      </div>
      <div className="contenu-row__states">
        <Etat tone={state.tone}>{state.label}</Etat>
      </div>
      <div className="contenu-row__actions">
        <button type="button" className="admin-icon-button" onClick={onEdit} aria-label={`Modifier « ${item.titre} »`}>
          <Pencil aria-hidden="true" />
        </button>
        {state.online && (
          <a className="admin-icon-button" href={`/actualites/${item.slug}`} target="_blank" rel="noreferrer" aria-label={`Voir « ${item.titre} » sur le site`}>
            <ExternalLink aria-hidden="true" />
          </a>
        )}
        <button type="button" className="admin-icon-button" onClick={onDelete} aria-label={`Supprimer « ${item.titre} »`}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export default function Actualites() {
  const request = useAdminApi();
  const referentiels = useReferentiels();
  const list = useContenus('actualites');
  const editor = useEditor(toForm);
  const { form, errors, set } = editor;

  const save = (values) =>
    request(values.id ? `/admin/actualites/${values.id}` : '/admin/actualites', { method: values.id ? 'PUT' : 'POST', body: toPayload(values) }).then(
      (data) => data.item
    );

  const remove = async (item) => {
    if (!window.confirm(`Supprimer l’actualité « ${item.titre} » ? Elle disparaît du site.`)) return;
    await request(`/admin/actualites/${item.id}`, { method: 'DELETE' });
    list.removeItem(item.id);
  };

  const items = [...list.items].sort((a, b) => new Date(b.publie_le) - new Date(a.publie_le));
  const enLigne = list.items.filter((item) => etat(item).online).length;

  return (
    <>
      <PageHead
        eyebrow="Contenu du site"
        title={
          <>
            Les <em>actualités</em>
          </>
        }
        subtitle={`${enLigne} actualité(s) en ligne sur ${list.items.length}. Une actualité publiée avec une date future apparaît automatiquement à cette date.`}
      >
        <Button icon={FilePlus2} size="sm" onClick={() => editor.open(null)}>
          Rédiger une actualité
        </Button>
      </PageHead>

      {form && referentiels && (
        <EditorPanel editor={editor} title={form.id ? 'Modifier l’actualité' : 'Nouvelle actualité'} onSubmit={editor.submit(save, list.upsert)}>
          <div className="form-grid">
            <Field label="Titre" error={errors.titre} wide>
              <TextInput value={form.titre} onChange={set('titre')} maxLength={200} required />
            </Field>
            <Field label="Catégorie" error={errors.categorie}>
              <Select value={form.categorie} onChange={set('categorie')} items={options(referentiels.CATEGORIES_ACTUALITE)} />
            </Field>
            <Field label="Date de publication" error={errors.publie_le}>
              <input className="input" type="datetime-local" value={form.publie_le} onChange={(event) => set('publie_le')(event.target.value)} />
            </Field>
            <Field label="Résumé" error={errors.chapo} optional wide hint="Deux phrases maximum : affiché sur la liste des actualités et lors d’un partage sur les réseaux.">
              <TextArea value={form.chapo} onChange={set('chapo')} rows={2} maxLength={400} />
            </Field>
          </div>
          <div className="form-grid">
            <ImageField value={form.image} onChange={set('image')} label="Image principale" error={errors.image} hint="Paysage de préférence. Réduite et compressée automatiquement." />
            <Field
              label="Description de l’image"
              error={errors.image_alt}
              optional={!form.image}
              hint="Ce que montre l’image, en une phrase (lu par les lecteurs d’écran)."
            >
              <TextInput value={form.image_alt} onChange={set('image_alt')} maxLength={300} />
            </Field>
          </div>
          <Field
            label="Texte"
            error={errors.contenu}
            wide
            hint="Séparez les paragraphes par une ligne vide. Une ligne qui commence par « ## » devient un intertitre."
          >
            <TextArea value={form.contenu} onChange={set('contenu')} rows={14} />
          </Field>
          <GalerieField value={form.medias} onChange={set('medias')} error={errors.medias} />
          <Field
            label="Adresse de la page"
            error={errors.slug}
            optional
            hint={`Laissée vide, elle est tirée du titre. Exemple : ebena.fr/actualites/${form.slug || 'lancement-des-candidatures'}`}
          >
            <TextInput value={form.slug} onChange={(value) => set('slug')(value.toLowerCase())} maxLength={120} />
          </Field>
          <PublishCheck value={form.publie} onChange={set('publie')}>
            Publier sur le site (à la date indiquée)
          </PublishCheck>
        </EditorPanel>
      )}

      <ListState loading={list.loading || !referentiels} error={list.error} count={items.length} empty="Aucune actualité pour l’instant." />
      {referentiels && (
        <ul className="contenu-list">
          {items.map((item) => (
            <Ligne key={item.id} item={item} categories={referentiels.CATEGORIES_ACTUALITE} onEdit={() => editor.open(item)} onDelete={() => remove(item)} />
          ))}
        </ul>
      )}
    </>
  );
}
