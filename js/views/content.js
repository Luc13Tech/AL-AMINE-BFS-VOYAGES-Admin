/* Contenus du site : offres, services, événements, témoignages, FAQ, équipe (liste + formulaire). */
import { get, post, put, del, query } from '../api.js';
import { fill, h, icon, money, date, fr, badge, pageHead, pager, empty, loader, debounce, toast, errorToast, confirmBox, busy, thumbUrl, LABELS } from '../ui.js';
import { buildFields, checkRequired, tabs } from '../forms.js';
import { go, setDirty } from '../app.js';

const opts = (obj) => Object.entries(obj);
const STATUS_OPTS = opts({ draft: 'Brouillon (non visible)', published: 'Publié', archived: 'Archivé' });
const ICON_OPTS = opts({ mosque: 'Mosquée', kaaba: 'Kaaba', plane: 'Avion', passport: 'Passeport / visa', hotel: 'Hôtel', users: 'Groupe', globe: 'Monde', shield: 'Assurance', calendar: 'Calendrier', star: 'Étoile', heart: 'Cœur' });
const FAQ_PAGES = opts({ oumra: 'Page Oumra', hajj: 'Page Hajj', services: 'Page Services', contact: 'Page Contact' });

const seoFields = [
  { type: 'heading', label: 'Référencement Google', help: 'Facultatif : si vide, le titre et le résumé sont utilisés.' },
  { key: 'seo.title', label: 'Titre pour Google', type: 'i18n', wide: true },
  { key: 'seo.description', label: 'Description pour Google', type: 'i18n', multiline: true, rows: 2, help: '150 caractères environ.' },
];
const slugField = { key: 'slug', label: 'Adresse de la page', type: 'text', help: 'Créée automatiquement à partir du titre. À modifier avec prudence : l’ancienne adresse ne fonctionnera plus.' };

/* ---------- Description de chaque type de contenu ---------- */
export const KINDS = {
  offres: {
    endpoint: '/offers',
    title: 'Offres Oumra & Hajj',
    one: 'offre',
    sub: 'Chaque offre a sa page sur le site, avec ses packages, son programme, ses photos et vidéos, et la réservation en ligne.',
    filters: [
      ['status', 'Tous les statuts', { ...LABELS.status }],
      ['category', 'Toutes les catégories', LABELS.category],
    ],
    columns: (o) => [
      h('td.first', h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, thumbOf(o.media), h('div', h('span.cell-main', fr(o.title)), h('span.cell-sub', `${LABELS.category[o.category] || ''}${o.season ? ` · ${o.season}` : ''}`)))),
      h('td.nowrap', { dataset: { label: 'Départ' } }, o.departureDate ? date(o.departureDate) : fr(o.dateLabel) || '—'),
      h('td.num', { dataset: { label: 'À partir de' } }, o.priceFrom != null ? money(o.priceFrom) : '—'),
      h('td.side-cell', badge(o.status), o.featured ? h('span.cell-sub', '★ En avant') : null),
    ],
    heads: ['Offre', 'Départ', 'À partir de', 'Statut'],
    newItem: () => ({ category: 'oumra', status: 'draft', bookingOpen: true, departureCity: 'Dakar', packages: [{ name: { fr: 'Confort' }, price: 0, active: true }] }),
    form: () => [
      [
        'general',
        'Général',
        [
          { key: 'title', label: 'Titre', type: 'i18n', required: true, wide: true, placeholder: 'ex. Oumra Ramadan 1448' },
          { key: 'category', label: 'Catégorie', type: 'select', options: opts(LABELS.category) },
          { key: 'season', label: 'Saison (année hégirienne)', type: 'text', placeholder: '1448' },
          { key: 'kicker', label: 'Accroche', type: 'i18n', placeholder: 'ex. Le voyage du cœur' },
          { key: 'badge', label: 'Badge sur la photo', type: 'i18n', placeholder: 'ex. Places limitées' },
          { key: 'summary', label: 'Résumé (cartes et Google)', type: 'i18n', multiline: true, rows: 3 },
          { key: 'description', label: 'Présentation complète', type: 'i18n', multiline: true, rows: 7 },
          { key: 'status', label: 'Statut', type: 'select', options: [...STATUS_OPTS, ['full', 'Complet (visible, réservation fermée)']] },
          { key: 'order', label: "Ordre d'affichage", type: 'number', emptyAs: 0, help: 'Les plus petits nombres apparaissent en premier.' },
          { key: 'featured', label: "Mettre en avant sur l'accueil", type: 'checkbox' },
          { key: 'bookingOpen', label: 'Réservation en ligne ouverte', type: 'checkbox', default: true },
          slugField,
        ],
      ],
      [
        'dates',
        'Dates & voyage',
        [
          { key: 'departureDate', label: 'Date de départ', type: 'date' },
          { key: 'returnDate', label: 'Date de retour', type: 'date' },
          { key: 'dateLabel', label: 'Texte des dates (si non fixées)', type: 'i18n', placeholder: 'ex. Départs en Chaabane 1448' },
          { key: 'durationLabel', label: 'Durée', type: 'i18n', placeholder: 'ex. 15 jours' },
          { key: 'destinations', label: 'Destinations', type: 'i18n', placeholder: 'ex. La Mecque & Médine' },
          { key: 'departureCity', label: 'Ville de départ', type: 'text' },
        ],
      ],
      [
        'packages',
        'Packages & prix',
        [
          {
            key: 'packages',
            label: 'Packages',
            type: 'repeater',
            addLabel: 'Ajouter un package',
            itemName: 'Package',
            help: 'Chaque package a son prix et ses places. Le client choisit son package en réservant.',
            itemLabel: (p) => `${fr(p.name) || 'Package'}${p.price ? ` — ${money(p.price)}` : ''}`,
            newItem: () => ({ active: true, price: 0 }),
            fields: [
              { key: 'name', label: 'Nom', type: 'i18n', required: true, placeholder: 'ex. Confort, VIP' },
              { key: 'price', label: 'Prix par personne (FCFA)', type: 'number', required: true, min: 0, emptyAs: 0 },
              { key: 'oldPrice', label: 'Ancien prix (barré, facultatif)', type: 'number', min: 0 },
              { key: 'priceLabel', label: 'Mention du prix', type: 'i18n', placeholder: 'ex. par personne' },
              { key: 'description', label: 'Description', type: 'i18n', multiline: true, rows: 2 },
              { key: 'board', label: 'Repas', type: 'i18n', placeholder: 'ex. demi-pension' },
              { key: 'hotelMakkah', label: 'Hôtel à La Mecque', type: 'i18n' },
              { key: 'hotelMadinah', label: 'Hôtel à Médine', type: 'i18n' },
              { key: 'features', label: 'Points forts du package', type: 'i18nList' },
              { key: 'seatsTotal', label: 'Nombre de places', type: 'number', min: 0, emptyAs: 0, help: '0 = places non comptées.' },
              { key: 'seatsAdjust', label: 'Places déjà vendues hors site', type: 'number', emptyAs: 0, help: 'Déduites des places restantes.' },
              { key: 'order', label: 'Ordre', type: 'number', emptyAs: 0 },
              { key: 'highlighted', label: 'Package recommandé', type: 'checkbox' },
              { key: 'active', label: 'Proposé à la réservation', type: 'checkbox', default: true },
            ],
          },
          { key: 'pricingNote', label: 'Remarque sur les prix', type: 'i18n', multiline: true, rows: 2 },
          { key: 'depositPercent', label: 'Acompte demandé (%)', type: 'number', min: 0, max: 100, help: 'Vide = valeur des réglages.' },
        ],
      ],
      [
        'programme',
        'Programme',
        [
          {
            key: 'program',
            label: 'Programme jour par jour',
            type: 'repeater',
            addLabel: 'Ajouter une étape',
            itemName: 'Étape',
            itemLabel: (d) => [fr(d.label), fr(d.title)].filter(Boolean).join(' — '),
            fields: [
              { key: 'label', label: 'Jour(s)', type: 'i18n', placeholder: 'ex. Jour 1, Jours 2 à 5' },
              { key: 'title', label: 'Titre', type: 'i18n', required: true },
              { key: 'text', label: 'Détails', type: 'i18n', multiline: true, rows: 3 },
              { key: 'media', label: 'Photos ou vidéos de cette étape', type: 'media', folder: 'offres' },
            ],
          },
          { key: 'programNote', label: 'Remarque sous le programme', type: 'i18n', multiline: true, rows: 2 },
        ],
      ],
      [
        'inclus',
        'Inclus / non inclus',
        [
          { key: 'included', label: 'Ce qui est inclus', type: 'i18nList' },
          { key: 'excluded', label: "Ce qui n'est pas inclus", type: 'i18nList' },
          { key: 'highlights', label: 'Points forts de l’offre', type: 'i18nList' },
        ],
      ],
      ['medias', 'Photos & vidéos', [{ key: 'media', label: 'Photos et vidéos de l’offre', type: 'media', folder: 'offres', help: 'La première est la photo principale (cartes, haut de page, partage).' }]],
      ['seo', 'Google', seoFields],
    ],
  },

  services: {
    endpoint: '/services',
    title: 'Services',
    one: 'service',
    sub: "Billets d'avion, visas, ziarra… Chaque service a sa page avec un formulaire de devis.",
    filters: [['status', 'Tous les statuts', LABELS.status]],
    heads: ['Service', 'Prix', 'Statut'],
    columns: (s) => [
      h('td.first', h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, thumbOf(s.media), h('div', h('span.cell-main', fr(s.title)), h('span.cell-sub', fr(s.delayValue))))),
      h('td.num', { dataset: { label: 'Prix' } }, s.price != null ? money(s.price) : 'Sur devis'),
      h('td.side-cell', badge(s.status)),
    ],
    newItem: () => ({ status: 'draft', quoteEnabled: true }),
    form: () => [
      [
        'general',
        'Général',
        [
          { key: 'title', label: 'Titre', type: 'i18n', required: true, wide: true },
          { key: 'icon', label: 'Icône', type: 'select', options: ICON_OPTS, empty: 'Par défaut' },
          { key: 'status', label: 'Statut', type: 'select', options: STATUS_OPTS },
          { key: 'summary', label: 'Résumé', type: 'i18n', multiline: true, rows: 3 },
          { key: 'description', label: 'Présentation complète', type: 'i18n', multiline: true, rows: 6 },
          { key: 'price', label: 'Prix (FCFA)', type: 'number', min: 0, help: 'Vide = « sur devis ».' },
          { key: 'priceLabel', label: 'Mention du prix', type: 'i18n', placeholder: 'ex. À partir de' },
          { key: 'delayLabel', label: 'Intitulé du délai', type: 'i18n', placeholder: 'ex. Délai' },
          { key: 'delayValue', label: 'Délai', type: 'i18n', placeholder: 'ex. 5 à 10 jours ouvrés' },
          { key: 'note', label: 'Remarque', type: 'i18n', multiline: true, rows: 2 },
          { key: 'order', label: "Ordre d'affichage", type: 'number', emptyAs: 0 },
          { key: 'quoteEnabled', label: 'Formulaire de devis sur la page', type: 'checkbox', default: true },
          { key: 'featured', label: "Mettre en avant sur l'accueil", type: 'checkbox' },
          slugField,
        ],
      ],
      [
        'details',
        'Détails',
        [
          { key: 'features', label: 'Ce que comprend le service', type: 'i18nList' },
          { key: 'requiredDocuments', label: 'Documents à fournir', type: 'i18nList' },
        ],
      ],
      ['medias', 'Photos & vidéos', [{ key: 'media', label: 'Photos et vidéos', type: 'media', folder: 'services' }]],
      ['seo', 'Google', seoFields],
    ],
  },

  evenements: {
    endpoint: '/events',
    title: 'Événements',
    one: 'événement',
    sub: 'Pèlerinages passés, départs, retours, séminaires, actualités : chacun avec ses photos et vidéos.',
    filters: [
      ['status', 'Tous les statuts', LABELS.status],
      ['type', 'Tous les types', LABELS.eventType],
    ],
    heads: ['Événement', 'Date', 'Médias', 'Statut'],
    columns: (e) => [
      h('td.first', h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, thumbOf(e.media), h('div', h('span.cell-main', fr(e.title)), h('span.cell-sub', LABELS.eventType[e.type] || e.type)))),
      h('td.nowrap', { dataset: { label: 'Date' } }, date(e.date)),
      h('td.hide-sm', mediaCount(e.media)),
      h('td.side-cell', badge(e.status)),
    ],
    newItem: () => ({ type: 'pelerinage', status: 'draft' }),
    form: () => [
      [
        'general',
        'Général',
        [
          { key: 'title', label: 'Titre', type: 'i18n', required: true, wide: true },
          { key: 'type', label: 'Type', type: 'select', options: opts(LABELS.eventType) },
          { key: 'status', label: 'Statut', type: 'select', options: STATUS_OPTS },
          { key: 'date', label: 'Date', type: 'date' },
          { key: 'endDate', label: 'Date de fin', type: 'date' },
          { key: 'location', label: 'Lieu', type: 'i18n' },
          { key: 'offer', label: 'Offre liée', type: 'select', options: () => offerOptions, empty: 'Aucune', emptyAs: null },
          { key: 'excerpt', label: 'Résumé', type: 'i18n', multiline: true, rows: 3 },
          { key: 'body', label: 'Récit complet', type: 'i18n', multiline: true, rows: 8 },
          { key: 'order', label: "Ordre d'affichage", type: 'number', emptyAs: 0 },
          { key: 'featured', label: 'Mettre en avant', type: 'checkbox' },
          slugField,
        ],
      ],
      ['medias', 'Photos & vidéos', [{ key: 'media', label: 'Photos et vidéos', type: 'media', folder: 'evenements', help: 'Ajoutez une ou plusieurs photos, et/ou une ou plusieurs vidéos.' }]],
      ['seo', 'Google', seoFields],
    ],
  },

  temoignages: {
    endpoint: '/testimonials',
    title: 'Témoignages',
    one: 'témoignage',
    sub: 'Avis de pèlerins affichés sur le site.',
    filters: [['visible', 'Tous', { true: 'Visibles', false: 'Masqués' }]],
    heads: ['Pèlerin', 'Voyage', 'Note', 'Visible'],
    columns: (t) => [
      h('td.first', h('span.cell-main', t.name), h('span.cell-sub', fr(t.city))),
      h('td', { dataset: { label: 'Voyage' } }, fr(t.trip) || '—'),
      h('td.hide-sm', t.rating ? '★'.repeat(t.rating) : '—'),
      h('td.side-cell', t.visible === false ? badge('archived') : h('span.badge.tone-ok', 'Visible')),
    ],
    newItem: () => ({ visible: true, rating: 5 }),
    form: () => [
      [
        'general',
        'Témoignage',
        [
          { key: 'name', label: 'Nom du pèlerin', type: 'text', required: true },
          { key: 'rating', label: 'Note', type: 'select', options: [5, 4, 3, 2, 1].map((n) => [n, '★'.repeat(n)]), empty: 'Aucune', emptyAs: null },
          { key: 'city', label: 'Ville', type: 'i18n' },
          { key: 'trip', label: 'Voyage', type: 'i18n', placeholder: 'ex. Hajj 1446' },
          { key: 'text', label: 'Témoignage', type: 'i18n', multiline: true, rows: 5, required: true },
          { key: 'media', label: 'Photo ou vidéo du pèlerin (facultatif)', type: 'media', folder: 'temoignages' },
          { key: 'order', label: "Ordre d'affichage", type: 'number', emptyAs: 0 },
          { key: 'visible', label: 'Visible sur le site', type: 'checkbox', default: true },
        ],
      ],
    ],
  },

  faq: {
    endpoint: '/faqs',
    title: 'Questions fréquentes',
    one: 'question',
    sub: 'Les réponses apparaissent sur la page choisie et aident aussi le référencement Google.',
    filters: [['pageKey', 'Toutes les pages', Object.fromEntries(FAQ_PAGES)]],
    heads: ['Question', 'Page', 'Visible'],
    columns: (f) => [
      h('td.first', h('span.cell-main', fr(f.question))),
      h('td', { dataset: { label: 'Page' } }, Object.fromEntries(FAQ_PAGES)[f.page] || f.page),
      h('td.side-cell', f.visible === false ? badge('archived') : h('span.badge.tone-ok', 'Visible')),
    ],
    newItem: () => ({ visible: true, page: 'oumra' }),
    form: () => [
      [
        'general',
        'Question',
        [
          { key: 'page', label: 'Page', type: 'select', options: FAQ_PAGES },
          { key: 'order', label: "Ordre d'affichage", type: 'number', emptyAs: 0 },
          { key: 'question', label: 'Question', type: 'i18n', required: true, wide: true },
          { key: 'answer', label: 'Réponse', type: 'i18n', multiline: true, rows: 5, required: true },
          { key: 'visible', label: 'Visible sur le site', type: 'checkbox', default: true },
        ],
      ],
    ],
  },

  equipe: {
    endpoint: '/team',
    title: 'Équipe',
    one: 'membre',
    sub: "Membres ou pôles de l'équipe présentés sur la page « L'agence ».",
    filters: [],
    heads: ['Nom', 'Rôle', 'Visible'],
    columns: (m) => [
      h('td.first', h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } }, thumbOf(m.photo ? [m.photo] : []), h('span.cell-main', fr(m.name)))),
      h('td', { dataset: { label: 'Rôle' } }, fr(m.role) || '—'),
      h('td.side-cell', m.visible === false ? badge('archived') : h('span.badge.tone-ok', 'Visible')),
    ],
    newItem: () => ({ visible: true }),
    form: () => [
      [
        'general',
        'Membre',
        [
          { key: 'name', label: 'Nom', type: 'i18n', required: true },
          { key: 'role', label: 'Rôle', type: 'i18n' },
          { key: 'bio', label: 'Présentation', type: 'i18n', multiline: true, rows: 4 },
          { key: 'photo', label: 'Photo', type: 'mediaOne', folder: 'equipe' },
          { key: 'order', label: "Ordre d'affichage", type: 'number', emptyAs: 0 },
          { key: 'visible', label: 'Visible sur le site', type: 'checkbox', default: true },
        ],
      ],
    ],
  },
};

let offerOptions = [];

function thumbOf(media) {
  const m = (media || []).find((x) => x.type === 'image') || (media || [])[0];
  const src = m ? thumbUrl(m, 160) : '';
  return src ? h('img.thumb', { src, alt: '', loading: 'lazy' }) : h('span.thumb.ph', icon('image'));
}
function mediaCount(media = []) {
  const p = media.filter((m) => m.type === 'image').length;
  const v = media.filter((m) => m.type === 'video').length;
  return [p ? `${p} photo${p > 1 ? 's' : ''}` : '', v ? `${v} vidéo${v > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ') || '—';
}

/* ---------- Liste ---------- */
async function listView(view, kind, cfg) {
  const st = { q: '', page: 1 };
  cfg.filters.forEach(([k]) => (st[k] = ''));
  const box = h('div');
  const search = h('input', { type: 'search', placeholder: 'Rechercher…' });
  const selects = cfg.filters.map(([k, all, values]) => {
    const s = h('select', h('option', { value: '' }, all), opts(values).map(([v, l]) => h('option', { value: v }, l)));
    s.onchange = () => ((st[k] = s.value), (st.page = 1), load());
    return s;
  });
  let items = [];

  const move = async (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const list = items.slice();
    [list[i], list[j]] = [list[j], list[i]];
    const base = (st.page - 1) * 50;
    try {
      await post(`${cfg.endpoint}/reorder`, { items: list.map((x, n) => ({ id: x._id, order: base + n })) });
      load();
    } catch (err) {
      errorToast(err);
    }
  };

  async function load() {
    fill(box, loader());
    try {
      const params = { q: st.q, page: st.page, limit: 50 };
      cfg.filters.forEach(([k]) => (params[k] = st[k]));
      const res = await get(`${cfg.endpoint}${query(params)}`);
      items = res.data;
      if (!items.length) {
        fill(box, empty(st.q ? 'Aucun résultat.' : `Aucun(e) ${cfg.one} pour le moment.`, h('a.btn.btn-gold', { href: `#/${kind}/nouveau` }, icon('plus'), 'Ajouter')));
        return;
      }
      const filtered = Boolean(st.q || cfg.filters.some(([k]) => st[k]));
      fill(box, 
        h(
          'div.table-wrap.cards-sm',
          h(
            'table',
            h('thead', h('tr', cfg.heads.map((c) => h('th', c)), h('th', ''))),
            h(
              'tbody',
              items.map((it, i) =>
                h(
                  'tr.clickable',
                  { onclick: (e) => !e.target.closest('button') && go(`/${kind}/${it._id}`) },
                  cfg.columns(it),
                  h(
                    'td.actions',
                    filtered ? null : h('button.icon-btn', { type: 'button', title: 'Monter', disabled: i === 0, onclick: () => move(i, -1) }, icon('up')),
                    filtered ? null : h('button.icon-btn', { type: 'button', title: 'Descendre', disabled: i === items.length - 1, onclick: () => move(i, 1) }, icon('down')),
                    h(
                      'button.icon-btn',
                      {
                        type: 'button',
                        title: 'Dupliquer',
                        onclick: async () => {
                          try {
                            const res = await post(`${cfg.endpoint}/${it._id}/duplicate`);
                            toast(res.message || 'Copie créée.');
                            go(`/${kind}/${res.data._id}`);
                          } catch (err) {
                            errorToast(err);
                          }
                        },
                      },
                      icon('copy')
                    ),
                    h(
                      'button.icon-btn.danger',
                      {
                        type: 'button',
                        title: 'Supprimer',
                        onclick: async () => {
                          const label = fr(it.title) || fr(it.name) || fr(it.question) || it.name || '';
                          if (!(await confirmBox(`Supprimer « ${label} » ? Cette action est définitive.`, { danger: true, ok: 'Supprimer' }))) return;
                          try {
                            await del(`${cfg.endpoint}/${it._id}`);
                            toast('Supprimé. Le site sera mis à jour dans un instant.');
                            load();
                          } catch (err) {
                            errorToast(err);
                          }
                        },
                      },
                      icon('trash')
                    )
                  )
                )
              )
            )
          )
        ),
        pager(res.page, res.pages, (p) => ((st.page = p), load())) || ''
      );
    } catch (err) {
      fill(box, empty(err.message));
    }
  }
  search.addEventListener('input', debounce(() => ((st.q = search.value.trim()), (st.page = 1), load()), 350));
  view.append(pageHead(cfg.title, cfg.sub, [h('a.btn.btn-gold', { href: `#/${kind}/nouveau` }, icon('plus'), `Ajouter`)]), h('div.toolbar', h('div.search', icon('search'), search), selects), box);
  await load();
}

/* ---------- Formulaire ---------- */
async function editView(view, kind, cfg, id) {
  const isNew = id === 'nouveau';
  let doc = isNew ? cfg.newItem() : (await get(`${cfg.endpoint}/${id}`)).data;
  if (kind === 'evenements') {
    try {
      const res = await get('/offers?limit=200');
      offerOptions = res.data.map((o) => [o._id, fr(o.title)]);
    } catch {
      offerOptions = [];
    }
  }
  const forms = cfg.form().map(([key, label, fields]) => [key, label, buildFields(fields, doc)]);
  const content = forms.length > 1 ? tabs(forms.map(([k, l, f]) => [k, l, h('div.card', f.el)])) : h('div.card', forms[0][2].el);
  const read = () => Object.assign({}, ...forms.map(([, , f]) => f.get()));

  const save = h('button.btn.btn-dark', { type: 'submit' }, isNew ? 'Créer' : 'Enregistrer');
  const status = h('span.grow', isNew ? '' : `Modifié le ${date(doc.updatedAt, { hour: '2-digit', minute: '2-digit' })}`);
  const form = h(
    'form',
    {
      novalidate: true,
      oninput: () => setDirty(true),
      onchange: () => setDirty(true),
      onsubmit: (e) => {
        e.preventDefault();
        submit();
      },
    },
    content,
    h('div.form-actions', status, h('a.btn.btn-ghost', { href: `#/${kind}` }, 'Retour à la liste'), save)
  );
  const submit = busy(save, async () => {
    if (!checkRequired(form)) {
      toast('Complétez les champs obligatoires (en français).', 'err');
      return;
    }
    const body = read();
    if (!isNew && body.slug === doc.slug) delete body.slug;
    if (isNew && !body.slug) delete body.slug;
    const res = isNew ? await post(cfg.endpoint, body) : await put(`${cfg.endpoint}/${doc._id}`, body);
    setDirty(false);
    toast(`${res.message || 'Enregistré.'} Le site sera mis à jour dans environ une minute.`);
    if (isNew) go(`/${kind}/${res.data._id}`);
    else {
      doc = res.data;
      status.textContent = `Enregistré à ${new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
    }
  });
  view.append(
    h('a.back-link', { href: `#/${kind}` }, icon('up'), cfg.title),
    pageHead(
      isNew ? `Nouveau / nouvelle ${cfg.one}` : fr(doc.title) || fr(doc.name) || fr(doc.question) || doc.name || cfg.one,
      isNew ? 'Le français est obligatoire ; l’anglais et l’arabe reprennent le français s’ils restent vides.' : null,
      !isNew && doc.slug && (doc.status === 'published' || doc.status === 'full')
        ? [h('a.btn.btn-ghost', { href: siteUrl(kind, doc.slug), target: '_blank', rel: 'noopener' }, icon('external'), 'Voir sur le site')]
        : []
    ),
    form
  );
}

function siteUrl(kind, slug) {
  const base = 'https://www.alaminebfsservices.com/fr';
  return { offres: `${base}/offres/${slug}/`, services: `${base}/services/${slug}/`, evenements: `${base}/evenements/${slug}/` }[kind] || `${base}/`;
}

export default async function content(view, { kind, id }) {
  const cfg = KINDS[kind];
  if (id) await editView(view, kind, cfg, id);
  else await listView(view, kind, cfg);
}
