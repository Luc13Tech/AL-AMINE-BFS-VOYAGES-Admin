/* Journal : qui a fait quoi et quand. */
import { get, query } from '../api.js';
import { fill, h, dateTime, pageHead, pager, empty, loader } from '../ui.js';

const ACTIONS = {
  create: 'Création',
  update: 'Modification',
  delete: 'Suppression',
  duplicate: 'Duplication',
  reorder: 'Ordre',
  upload: 'Envoi de fichiers',
  payment: 'Paiement',
  payment_delete: 'Paiement supprimé',
  step: 'Étape du dossier',
  login: 'Connexion',
  login_failed: 'Connexion refusée',
  password_change: 'Mot de passe',
  import: 'Import',
  import_done: 'Import terminé',
  import_failed: 'Import échoué',
  rebuild: 'Mise à jour du site',
};
const ENTITIES = {
  offer: 'Offre',
  service: 'Service',
  event: 'Événement',
  testimonial: 'Témoignage',
  faq: 'FAQ',
  team: 'Équipe',
  media: 'Média',
  page: 'Page',
  settings: 'Réglages',
  reservation: 'Réservation',
  quote: 'Devis',
  admin: 'Compte',
  system: 'Système',
};

export default async function audit(view) {
  const st = { entity: '', action: '', page: 1 };
  const box = h('div');
  const entity = h('select', h('option', { value: '' }, 'Tous les éléments'), Object.entries(ENTITIES).map(([v, l]) => h('option', { value: v }, l)));
  const action = h('select', h('option', { value: '' }, 'Toutes les actions'), Object.entries(ACTIONS).map(([v, l]) => h('option', { value: v }, l)));
  async function load() {
    fill(box, loader());
    const res = await get(`/audit${query({ entity: st.entity, action: st.action, page: st.page, limit: 50 })}`);
    if (!res.data.length) {
      fill(box, empty('Aucune action enregistrée.'));
      return;
    }
    fill(box, 
      h(
        'div.table-wrap.cards-sm',
        h(
          'table',
          h('thead', h('tr', ['Date', 'Par', 'Action', 'Élément', 'Détail'].map((c) => h('th', c)))),
          h(
            'tbody',
            res.data.map((a) =>
              h(
                'tr',
                h('td.first.nowrap', dateTime(a.createdAt)),
                h('td', { dataset: { label: 'Par' } }, a.adminName || a.adminEmail || '—'),
                h('td.side-cell', h(`span.badge.tone-${a.action === 'delete' || a.action === 'login_failed' ? 'bad' : a.action === 'create' ? 'ok' : 'muted'}`, ACTIONS[a.action] || a.action)),
                h('td', { dataset: { label: 'Élément' } }, [ENTITIES[a.entity] || a.entity, a.label].filter(Boolean).join(' · ')),
                h('td.hide-sm', a.summary || '')
              )
            )
          )
        )
      ),
      pager(res.page, res.pages, (p) => ((st.page = p), load())) || ''
    );
  }
  entity.onchange = () => ((st.entity = entity.value), (st.page = 1), load());
  action.onchange = () => ((st.action = action.value), (st.page = 1), load());
  view.append(pageHead('Journal des actions', 'Toutes les actions de l’équipe : créations, modifications, paiements, connexions.'), h('div.toolbar', entity, action), box);
  await load();
}
