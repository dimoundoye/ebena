// Agenda : date libre et type d'activité saisi librement.
import { TYPES_ACTIVITE } from '../data/site.js';

// Type affiché : les anciens types (« conference ») gardent leur libellé, les autres sont affichés tels quels.
export const typeLabel = (type) => (type === 'autre' ? '' : TYPES_ACTIVITE[type] || type || '');

// Suggestions proposées dans le back-office (libellés de départ + types déjà utilisés)
export const typeSuggestions = (items = []) =>
  [...new Set([...Object.entries(TYPES_ACTIVITE).filter(([key]) => key !== 'autre').map(([, label]) => label), ...items.map((item) => typeLabel(item.type))])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, 'fr'));

// « Samedi 5 juin » (année ajoutée si elle n'est pas celle du salon : « Mardi 12 mars 2026 »)
export function jourLabel(iso, anneeSalon = '2027') {
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  const label = date.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(iso.startsWith(anneeSalon) ? {} : { year: 'numeric' }),
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
