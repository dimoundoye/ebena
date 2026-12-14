import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { ListState, PageHead, useAdminApi } from './shared.jsx';
import {
  EditorPanel,
  Etat,
  Field,
  ImageField,
  PublishCheck,
  Select,
  TextInput,
  options,
  pick,
  useContenus,
  useEditor,
  useReferentiels,
} from './contenus.jsx';

const FIELDS = ['nom', 'categorie', 'logo', 'lien', 'publie'];

const toForm = (item) => (item ? { ...item, logo: item.logo || '', lien: item.lien || '' } : { nom: '', categorie: 'partenaires', logo: '', lien: '', publie: true });
const toPayload = (form) => Object.fromEntries(FIELDS.map((field) => [field, form[field] === '' ? null : form[field]]));
const byOrder = (a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom);

function Ligne({ item, first, last, onMove, onEdit, onTogglePublie, onDelete }) {
  return (
    <li className="contenu-row contenu-row--media">
      <span className="contenu-row__thumb contenu-row__thumb--logo">{item.logo ? <img src={item.logo} alt="" loading="lazy" /> : null}</span>
      <div className="contenu-row__main">
        <strong>{item.nom}</strong>
        {item.lien ? (
          <a className="muted" href={item.lien} target="_blank" rel="noreferrer">
            {item.lien.replace(/^https?:\/\/(www\.)?/, '')} <ExternalLink aria-hidden="true" className="contenu-row__link-icon" />
          </a>
        ) : (
          <span className="muted">Pas de lien</span>
        )}
      </div>
      <div className="contenu-row__states">{item.publie ? <Etat tone="confirme">Affiché</Etat> : <Etat tone="brouillon">Masqué</Etat>}</div>
      <div className="contenu-row__actions">
        <button type="button" className="admin-icon-button" onClick={() => onMove(-1)} disabled={first} aria-label={`Monter ${item.nom}`}>
          <ArrowUp aria-hidden="true" />
        </button>
        <button type="button" className="admin-icon-button" onClick={() => onMove(1)} disabled={last} aria-label={`Descendre ${item.nom}`}>
          <ArrowDown aria-hidden="true" />
        </button>
        <button type="button" className="admin-icon-button" onClick={onEdit} aria-label={`Modifier ${item.nom}`}>
          <Pencil aria-hidden="true" />
        </button>
        <button type="button" className="admin-icon-button" onClick={onTogglePublie} aria-label={item.publie ? `Masquer ${item.nom} sur le site` : `Afficher ${item.nom} sur le site`}>
          {item.publie ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
        </button>
        <button type="button" className="admin-icon-button" onClick={onDelete} aria-label={`Supprimer ${item.nom}`}>
          <Trash2 aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

export default function Partenaires() {
  const request = useAdminApi();
  const referentiels = useReferentiels();
  const list = useContenus('partenaires');
  const editor = useEditor(toForm);
  const { form, errors, set } = editor;

  const save = (values) =>
    request(values.id ? `/admin/partenaires/${values.id}` : '/admin/partenaires', { method: values.id ? 'PUT' : 'POST', body: toPayload(values) }).then(
      (data) => data.item
    );

  const togglePublie = async (item) => {
    const { item: updated } = await request(`/admin/partenaires/${item.id}`, { method: 'PUT', body: { ...pick(item, FIELDS), publie: !item.publie } });
    list.upsert(updated);
  };

  const remove = async (item) => {
    if (!window.confirm(`Supprimer ${item.nom} de la liste des partenaires ?`)) return;
    await request(`/admin/partenaires/${item.id}`, { method: 'DELETE' });
    list.removeItem(item.id);
  };

  // Échange avec le voisin dans la même catégorie, puis enregistre l'ordre complet.
  const move = async (item, direction) => {
    const siblings = list.items.filter((row) => row.categorie === item.categorie).sort(byOrder);
    const index = siblings.findIndex((row) => row.id === item.id);
    const target = siblings[index + direction];
    if (!target) return;
    const ordered = [...list.items].sort(byOrder);
    const a = ordered.findIndex((row) => row.id === item.id);
    const b = ordered.findIndex((row) => row.id === target.id);
    [ordered[a], ordered[b]] = [ordered[b], ordered[a]];
    const renumbered = ordered.map((row, position) => ({ ...row, ordre: position + 1 }));
    list.setItems(() => renumbered);
    try {
      await request('/admin/partenaires/ordre', { method: 'PUT', body: { ids: renumbered.map((row) => row.id) } });
    } catch {
      list.reload();
    }
  };

  const affiches = list.items.filter((item) => item.publie).length;

  return (
    <>
      <PageHead
        eyebrow="Contenu du site"
        title={
          <>
            Les <em>partenaires</em>
          </>
        }
        subtitle={`${affiches} partenaire(s) affiché(s) sur ${list.items.length}. N’affichez que les partenariats confirmés, avec un logo dont l’utilisation est autorisée.`}
      >
        <Button icon={Plus} size="sm" onClick={() => editor.open(null)}>
          Ajouter un partenaire
        </Button>
      </PageHead>

      {form && referentiels && (
        <EditorPanel editor={editor} title={form.id ? `Modifier ${form.nom || 'le partenaire'}` : 'Nouveau partenaire'} onSubmit={editor.submit(save, list.upsert)}>
          <div className="form-grid">
            <Field label="Nom" error={errors.nom} wide>
              <TextInput value={form.nom} onChange={set('nom')} maxLength={200} required />
            </Field>
            <Field label="Catégorie" error={errors.categorie}>
              <Select value={form.categorie} onChange={set('categorie')} items={options(referentiels.CATEGORIES_PARTENAIRE)} />
            </Field>
            <Field label="Site web" error={errors.lien} optional hint="Adresse complète, avec https://">
              <TextInput value={form.lien} onChange={set('lien')} maxLength={300} placeholder="https://" inputMode="url" />
            </Field>
            <ImageField
              value={form.logo}
              onChange={set('logo')}
              label="Logo"
              error={errors.logo}
              maxSide={800}
              logo
              hint="PNG ou WebP sur fond transparent de préférence. Le logo n’est pas modifié, seulement réduit."
            />
          </div>
          <PublishCheck value={form.publie} onChange={set('publie')}>
            Partenariat confirmé : afficher sur le site
          </PublishCheck>
        </EditorPanel>
      )}

      <ListState loading={list.loading || !referentiels} error={list.error} count={list.items.length} empty="Aucun partenaire pour l’instant." />
      {referentiels &&
        Object.entries(referentiels.CATEGORIES_PARTENAIRE).map(([categorie, categorieLabel]) => {
          const items = list.items.filter((item) => item.categorie === categorie).sort(byOrder);
          if (!items.length) return null;
          return (
            <section key={categorie} className="contenu-group">
              <h2 className="contenu-group__title">{categorieLabel}</h2>
              <ul className="contenu-list">
                {items.map((item, index) => (
                  <Ligne
                    key={item.id}
                    item={item}
                    first={index === 0}
                    last={index === items.length - 1}
                    onMove={(direction) => move(item, direction)}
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
