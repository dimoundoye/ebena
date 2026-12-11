import { useCallback, useEffect, useState } from 'react';
import { Download, Eraser, Search, Trash2 } from 'lucide-react';
import Button from '../../components/Button.jsx';
import { apiUrl } from '../../lib/api.js';
import { PACKS, SUJETS } from '../../data/site.js';
import { formatDate, label, PageHead, SearchInput, useAdminApi } from './shared.jsx';

const SECTIONS = [
  { key: 'reservations', label: 'Demandes de stand', describe: (r) => `${r.entreprise} · Pack ${PACKS.find((pack) => pack.id === r.pack)?.name || r.pack} · ${r.reference}` },
  { key: 'inscriptions', label: 'Inscriptions visiteurs', describe: (r) => `${r.prenom} ${r.nom} · ${r.reference}` },
  { key: 'demandes', label: 'Demandes (contact)', describe: (r) => `${r.nom} · ${label(SUJETS, r.sujet)}` },
  { key: 'newsletter', label: 'Newsletter', describe: (r) => `Abonné (${r.source === 'inscription' ? 'inscription visiteur' : 'site'})` },
];

const ACTIONS = { acces: 'Export des données', suppression: 'Suppression', purge: 'Purge (durée de conservation)' };

// Téléchargement d'un fichier renvoyé par une requête POST (l'adresse ne passe pas dans l'URL).
async function downloadPost(path, body) {
  const response = await fetch(apiUrl(path), {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Export impossible. Réessayez.');
  const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') || '')?.[1] || 'donnees.json';
  const url = URL.createObjectURL(await response.blob());
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  URL.revokeObjectURL(url);
}

// Droit d'accès et droit à l'effacement : retrouver tout ce qui concerne une adresse e-mail.
function DemandeDeDroits({ onDone }) {
  const request = useAdminApi();
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const total = result ? SECTIONS.reduce((sum, section) => sum + result.resultats[section.key].length, 0) : 0;

  const search = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      setResult(await request('/admin/donnees/recherche', { method: 'POST', body: { email } }));
    } catch (err) {
      setResult(null);
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const exporter = async () => {
    try {
      await downloadPost('/admin/donnees/export', { email: result.email });
      onDone();
    } catch (err) {
      setError(err.message);
    }
  };

  const supprimer = async () => {
    const ok = window.confirm(`Supprimer définitivement les ${total} élément(s) liés à ${result.email} (demandes, inscription, abonnement) ? Cette action est irréversible.`);
    if (!ok) return;
    await request('/admin/donnees/suppression', { method: 'POST', body: { email: result.email } });
    setResult({ ...result, resultats: Object.fromEntries(SECTIONS.map((section) => [section.key, []])), supprime: true });
    onDone();
  };

  return (
    <section className="admin-panel">
      <div>
        <h2 className="admin-panel__title">Demande d’une personne</h2>
        <p className="admin-panel__intro">
          Quelqu’un demande à consulter ou à effacer ses données : recherchez son adresse e-mail dans tous les formulaires, puis exportez-les (fichier à lui transmettre) ou
          supprimez-les. Chaque action est inscrite au journal.
        </p>
      </div>
      <form className="admin-toolbar" onSubmit={search}>
        <SearchInput type="email" value={email} onChange={setEmail} placeholder="adresse@exemple.com" />
        <Button type="submit" size="sm" icon={Search} disabled={busy || !email}>
          Rechercher
        </Button>
      </form>
      {error && <p className="field__error">{error}</p>}
      {result && (
        <div className="droits">
          {result.supprime && (
            <p className="form-success" role="status">
              Toutes les données de {result.email} ont été supprimées.
            </p>
          )}
          {!result.supprime && !total && <p className="admin-empty">Aucune donnée enregistrée pour {result.email}.</p>}
          {total > 0 && (
            <>
              <ul className="droits__list">
                {SECTIONS.filter((section) => result.resultats[section.key].length).map((section) => (
                  <li key={section.key}>
                    <span className="droits__section">{section.label}</span>
                    {result.resultats[section.key].map((row) => (
                      <span key={row.id} className="droits__row">
                        {section.describe(row)} <span className="muted">· {formatDate(row.created_at)}</span>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
              <div className="message__actions">
                <Button size="sm" icon={Download} onClick={exporter}>
                  Exporter ses données
                </Button>
                <Button variant="ghost" size="sm" icon={Trash2} onClick={supprimer}>
                  Tout supprimer
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Conservation({ onDone }) {
  const request = useAdminApi();
  const [state, setState] = useState(null);
  const load = useCallback(() => {
    request('/admin/donnees/conservation')
      .then(setState)
      .catch(() => {});
  }, [request]);
  useEffect(load, [load]);

  if (!state) return null;
  const total = state.tables.reduce((sum, table) => sum + table.aPurger, 0);

  const purger = async () => {
    if (!window.confirm(`Supprimer définitivement les ${total} élément(s) reçus il y a plus de ${state.mois} mois ?`)) return;
    await request('/admin/donnees/purge', { method: 'POST' });
    load();
    onDone();
  };

  return (
    <section className="admin-panel">
      <div>
        <h2 className="admin-panel__title">Durée de conservation</h2>
        <p className="admin-panel__intro">
          Les formulaires sont conservés {state.mois} mois. Au-delà, ils doivent être supprimés. Les abonnés à la newsletter restent inscrits jusqu’à leur désinscription.
        </p>
      </div>
      <ul className="recent">
        {state.tables.map((table) => (
          <li key={table.key}>
            <div>
              <strong>{table.label}</strong>
              <span>reçus il y a plus de {state.mois} mois</span>
            </div>
            <span className={`status ${table.aPurger ? 'status--en_cours' : 'status--confirme'}`}>{table.aPurger ? `${table.aPurger} à supprimer` : 'À jour'}</span>
          </li>
        ))}
      </ul>
      <div>
        <Button variant="ghost" size="sm" icon={Eraser} onClick={purger} disabled={!total}>
          Supprimer les données trop anciennes
        </Button>
      </div>
    </section>
  );
}

function Journal({ version }) {
  const request = useAdminApi();
  const [items, setItems] = useState(null);
  useEffect(() => {
    request('/admin/donnees/journal')
      .then((data) => setItems(data.items))
      .catch(() => setItems([]));
  }, [request, version]);

  return (
    <section className="admin-panel">
      <div>
        <h2 className="admin-panel__title">Journal</h2>
        <p className="admin-panel__intro">Trace des exports, suppressions et purges (adresses masquées), pour justifier le traitement des demandes.</p>
      </div>
      {items && !items.length && <p className="admin-empty">Aucune action pour le moment.</p>}
      {items && items.length > 0 && (
        <ul className="recent">
          {items.map((item) => (
            <li key={item.id}>
              <div>
                <strong>
                  {ACTIONS[item.action] || item.action} · {item.cible}
                </strong>
                <span>
                  {item.detail} · par {item.admin_email} · {formatDate(item.created_at)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Donnees() {
  const [version, setVersion] = useState(0);
  const refresh = () => setVersion((value) => value + 1);
  return (
    <>
      <PageHead
        eyebrow="Protection des données"
        title={
          <>
            Données <em>personnelles</em>
          </>
        }
        subtitle="Demandes d’accès ou d’effacement, durée de conservation et journal des actions."
      />
      <DemandeDeDroits onDone={refresh} />
      <div className="admin-panels admin-panels--two">
        <Conservation onDone={refresh} />
        <Journal version={version} />
      </div>
    </>
  );
}
