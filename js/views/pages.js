/* Textes et images des pages du site (accueil, Oumra, Hajj, agence…). */
import { get, put } from '../api.js';
import { h, icon, fr, date, pageHead, empty, toast, busy } from '../ui.js';
import { buildFields, checkRequired } from '../forms.js';
import { setDirty } from '../app.js';

const SITE = 'https://www.alaminebfsservices.com/fr';
const ROUTE = { accueil: '', omra: 'oumra', hajj: 'hajj', services: 'services', agence: 'agence', contact: 'contact', photos: 'photos', videos: 'videos', evenements: 'evenements', 'mentions-legales': 'mentions-legales' };
const ORDER = Object.keys(ROUTE);

/** Nom lisible d'une section à partir de sa clé. */
const SECTION_NAMES = {
  hero: 'Haut de page',
  cta: "Bandeau d'appel (bas de page)",
  faq: 'Titre des questions fréquentes',
  formules: 'Titre des offres',
  offres: 'Titre des offres',
  services: 'Titre des services',
  galerie: 'Titre de la galerie',
  videos: 'Titre des vidéos',
  temoignages: 'Titre des témoignages',
  etapes: 'Étapes',
  valeurs: 'Valeurs',
  equipe: "Titre de l'équipe",
};

const ITEM_FIELDS = [
  { key: 'title', label: 'Titre', type: 'i18n' },
  { key: 'text', label: 'Texte', type: 'i18n', multiline: true, rows: 3 },
  { key: 'value', label: 'Valeur (chiffre)', type: 'text', placeholder: 'ex. 15' },
  { key: 'link', label: 'Lien', type: 'text', placeholder: 'ex. /fr/oumra/' },
  { key: 'media', label: 'Photo ou vidéo', type: 'media', folder: 'pages' },
  { key: 'visible', label: 'Visible', type: 'checkbox', default: true },
];

function sectionFields(s) {
  return [
    { key: 'kicker', label: 'Surtitre', type: 'i18n' },
    { key: 'title', label: 'Titre', type: 'i18n' },
    { key: 'subtitle', label: 'Sous-titre', type: 'i18n', multiline: true, rows: 2 },
    { key: 'body', label: 'Texte', type: 'i18n', multiline: true, rows: 5 },
    s.items?.length || ['cards', 'steps', 'list', 'stats'].includes(s.type)
      ? { key: 'items', label: 'Éléments', type: 'repeater', fields: ITEM_FIELDS, addLabel: 'Ajouter un élément', itemName: 'Élément', newItem: () => ({ visible: true }) }
      : null,
    { key: 'media', label: 'Photos et vidéos', type: 'media', folder: 'pages', help: s.key === 'hero' ? 'La première photo sert de grand fond en haut de la page.' : '' },
    {
      key: 'ctas',
      label: 'Boutons',
      type: 'repeater',
      addLabel: 'Ajouter un bouton',
      itemName: 'Bouton',
      fields: [
        { key: 'label', label: 'Texte du bouton', type: 'i18n' },
        { key: 'url', label: 'Lien', type: 'text', help: 'ex. /oumra, /contact#devis, ou « whatsapp » pour ouvrir WhatsApp.' },
        { key: 'style', label: 'Style', type: 'select', options: [['primary', 'Doré'], ['outline', 'Contour clair (sur photo)'], ['dark', 'Vert foncé'], ['ghost', 'Contour'], ['link', 'Lien simple']] },
      ],
    },
    { key: 'note', label: 'Remarque', type: 'i18n', multiline: true, rows: 2 },
    { key: 'visible', label: 'Section visible sur le site', type: 'checkbox', default: true },
  ].filter(Boolean);
}

async function list(view) {
  const { data } = await get('/pages');
  data.sort((a, b) => (ORDER.indexOf(a.slug) + 99) % 99 - ((ORDER.indexOf(b.slug) + 99) % 99));
  view.append(
    pageHead('Textes des pages', 'Modifiez les titres, textes, photos et boutons de chaque page du site, en français, anglais et arabe.'),
    data.length
      ? h(
          'div.table-wrap.cards-sm',
          h(
            'table',
            h('thead', h('tr', h('th', 'Page'), h('th', 'Sections'), h('th', 'Modifiée'), h('th', ''))),
            h(
              'tbody',
              data.map((p) =>
                h(
                  'tr.clickable',
                  { onclick: (e) => !e.target.closest('a') && (location.hash = `/pages/${p.slug}`) },
                  h('td.first', h('a.cell-main', { href: `#/pages/${p.slug}` }, fr(p.name) || p.slug)),
                  h('td', { dataset: { label: 'Sections' } }, String((p.sections || []).length)),
                  h('td.hide-sm', date(p.updatedAt)),
                  h('td.actions', ROUTE[p.slug] !== undefined ? h('a.icon-btn', { href: `${SITE}/${ROUTE[p.slug]}${ROUTE[p.slug] ? '/' : ''}`, target: '_blank', rel: 'noopener', title: 'Voir sur le site' }, icon('external')) : null)
                )
              )
            )
          )
        )
      : empty("Aucune page : lancez l'import du contenu du site actuel (Mise à jour du site).", h('a.btn.btn-dark', { href: '#/site' }, 'Ouvrir'))
  );
}

async function edit(view, slug) {
  const page = (await get(`/pages/${slug}`)).data;
  const sections = [...(page.sections || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
  const seo = buildFields(
    [
      { key: 'seo.title', label: 'Titre pour Google', type: 'i18n', wide: true },
      { key: 'seo.description', label: 'Description pour Google', type: 'i18n', multiline: true, rows: 2 },
    ],
    page
  );
  const parts = sections.map((s, i) => {
    const form = buildFields(sectionFields(s), s);
    const body = h('div.rep-body', form.el);
    body.hidden = i !== 0;
    const label = SECTION_NAMES[s.key] || fr(s.title) || s.key;
    const btn = h(
      'button.rep-toggle',
      { type: 'button', 'aria-expanded': String(i === 0), onclick: () => ((body.hidden = !body.hidden), btn.setAttribute('aria-expanded', String(!body.hidden))) },
      h('span.rep-num', String(i + 1)),
      h('span.rep-title', label),
      s.visible === false ? h('span.badge.tone-muted', 'masquée') : null
    );
    return { s, form, el: h('div.rep-item', h('div.rep-head', btn), body) };
  });
  const save = h('button.btn.btn-dark', { type: 'submit' }, 'Enregistrer la page');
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
    h('section.card', h('div.card-title', h('h2', 'Sections de la page')), parts.length ? h('div.rep-list', parts.map((p) => p.el)) : h('p.muted', 'Aucune section.')),
    h('section.card', h('div.card-title', h('h2', 'Google')), seo.el),
    h('div.form-actions', h('span.grow', `Modifiée le ${date(page.updatedAt)}`), h('a.btn.btn-ghost', { href: '#/pages' }, 'Retour'), save)
  );
  const submit = busy(save, async () => {
    if (!checkRequired(form)) return;
    const body = {
      seo: seo.get().seo,
      sections: parts.map(({ s, form: f }) => ({ _id: s._id, key: s.key, type: s.type, order: s.order, ...f.get() })),
    };
    await put(`/pages/${slug}`, body);
    setDirty(false);
    toast('Page enregistrée. Le site sera mis à jour dans environ une minute.');
  });
  const route = ROUTE[slug];
  view.append(
    h('a.back-link', { href: '#/pages' }, icon('up'), 'Textes des pages'),
    pageHead(fr(page.name) || slug, 'Laissez l’anglais ou l’arabe vide pour reprendre le texte français.', route !== undefined ? [h('a.btn.btn-ghost', { href: `${SITE}/${route}${route ? '/' : ''}`, target: '_blank', rel: 'noopener' }, icon('external'), 'Voir la page')] : []),
    form
  );
}

export default async function pages(view, { slug }) {
  if (slug) await edit(view, slug);
  else await list(view);
}
