/* Réglages : agence, contacts, numéro WhatsApp, modèles de messages, acompte, chiffres clés, mentions légales. */
import { get, put } from '../api.js';
import { h, icon, pageHead, toast, errorToast, busy } from '../ui.js';
import { buildFields, checkRequired, tabs } from '../forms.js';
import { setDirty } from '../app.js';

const VARS = '{agence} {reference} {offre} {package} {pelerins} {total} {acompte} {solde} {devise} {nom} {telephone} {service} {periode} {message} {lien}';

export default async function settings(view) {
  const res = await get('/settings');
  const s = res.data;
  const defaults = res.defaults?.whatsappTemplates || {};
  const tpl = (kind, label, help) => ({
    key: `whatsappTemplates.${kind}`,
    label,
    type: 'i18n',
    multiline: true,
    rows: 8,
    help,
    placeholder: defaults[kind]?.fr || '',
  });

  const sections = [
    [
      'whatsapp',
      'WhatsApp',
      [
        {
          key: 'whatsappNumber',
          label: 'Numéro WhatsApp de l’agence',
          type: 'tel',
          required: true,
          placeholder: '+221 77 463 72 12',
          help: 'Toutes les réservations, paiements et demandes de devis du site ouvrent une conversation avec ce numéro.',
        },
        { type: 'heading', label: 'Messages préremplis', help: `Laissez vide pour utiliser le message par défaut (affiché en gris). Variables : ${VARS}` },
        tpl('reservation', 'Après une réservation'),
        tpl('payment', 'Paiement du solde (page Suivi)'),
        tpl('quote', 'Demande de devis'),
        tpl('general', 'Bouton WhatsApp du site'),
      ],
    ],
    [
      'agence',
      'Agence',
      [
        { key: 'agencyName', label: "Nom de l'agence", type: 'text', required: true },
        { key: 'shortName', label: 'Nom court (en-tête)', type: 'text' },
        { key: 'slogan', label: 'Slogan', type: 'i18n', wide: true },
        { key: 'logo', label: 'Logo', type: 'mediaOne', folder: 'agence', help: 'Image carrée, fond blanc de préférence.' },
        { key: 'address', label: 'Adresse', type: 'i18n', wide: true },
        { key: 'city', label: 'Ville', type: 'text' },
        { key: 'country', label: 'Pays', type: 'text' },
        { key: 'hours', label: "Horaires d'ouverture", type: 'i18n', multiline: true, rows: 3 },
        { key: 'map.lat', label: 'Carte : latitude', type: 'number', step: 'any' },
        { key: 'map.lng', label: 'Carte : longitude', type: 'number', step: 'any' },
      ],
    ],
    [
      'contacts',
      'Téléphones & réseaux',
      [
        {
          key: 'phones',
          label: 'Numéros de téléphone',
          type: 'repeater',
          addLabel: 'Ajouter un numéro',
          itemName: 'Numéro',
          itemLabel: (p) => [p.number, (p.label && p.label.fr) || ''].filter(Boolean).join(' — '),
          fields: [
            { key: 'number', label: 'Numéro', type: 'tel', required: true },
            { key: 'label', label: 'Libellé', type: 'i18n', placeholder: 'ex. Service client' },
            { key: 'whatsapp', label: 'Joignable sur WhatsApp', type: 'checkbox' },
          ],
        },
        { key: 'email', label: 'E-mail', type: 'email' },
        { key: 'socials.facebook', label: 'Facebook', type: 'url', placeholder: 'https://facebook.com/…' },
        { key: 'socials.instagram', label: 'Instagram', type: 'url', placeholder: 'https://instagram.com/…' },
        { key: 'socials.tiktok', label: 'TikTok', type: 'url', placeholder: 'https://tiktok.com/@…' },
        { key: 'socials.youtube', label: 'YouTube', type: 'url', placeholder: 'https://youtube.com/@…' },
      ],
    ],
    [
      'reservations',
      'Réservations',
      [
        { key: 'depositPercent', label: 'Acompte demandé (%)', type: 'number', min: 0, max: 100, emptyAs: 30, help: 'Pourcentage du total à verser pour confirmer une place. Chaque offre peut avoir sa propre valeur.' },
        { key: 'currency', label: 'Monnaie', type: 'text', maxLength: 10 },
      ],
    ],
    [
      'chiffres',
      'Chiffres clés',
      [
        {
          key: 'stats',
          label: "Chiffres affichés sur l'accueil",
          type: 'repeater',
          addLabel: 'Ajouter un chiffre',
          itemName: 'Chiffre',
          itemLabel: (x) => `${x.display || `${x.value ?? ''}${x.suffix || ''}`} ${(x.label && x.label.fr) || ''}`.trim(),
          fields: [
            { key: 'value', label: 'Nombre', type: 'number', emptyAs: 0 },
            { key: 'suffix', label: 'Après le nombre', type: 'text', placeholder: 'ex. + ou %' },
            { key: 'display', label: 'Ou texte libre', type: 'text', placeholder: 'ex. 24/7', help: 'Remplace le nombre s’il est rempli.' },
            { key: 'label', label: 'Libellé', type: 'i18n', required: true },
          ],
        },
      ],
    ],
    [
      'legal',
      'Mentions légales',
      [
        { key: 'legal.legalForm', label: 'Forme juridique', type: 'text', placeholder: 'ex. SARL' },
        { key: 'legal.ninea', label: 'NINEA', type: 'text' },
        { key: 'legal.rccm', label: 'RCCM', type: 'text' },
        { key: 'legal.publicationDirector', label: 'Directeur de la publication', type: 'text' },
        { key: 'legal.host', label: 'Hébergeur du site', type: 'i18n', multiline: true, rows: 2, placeholder: 'ex. Vercel Inc., San Francisco (États-Unis)' },
      ],
    ],
    [
      'seo',
      'Google',
      [
        { key: 'seo.title', label: 'Titre du site pour Google', type: 'i18n', wide: true },
        { key: 'seo.description', label: 'Description du site', type: 'i18n', multiline: true, rows: 3 },
      ],
    ],
  ];

  const forms = sections.map(([k, l, fields]) => [k, l, buildFields(fields, s)]);
  const testBtn = h('button.btn.btn-wa.btn-sm', { type: 'button' }, icon('whatsapp'), 'Tester le message de réservation');
  testBtn.onclick = busy(testBtn, async () => {
    const { data } = await get('/settings/whatsapp-test');
    if (!data.link) throw new Error('Enregistrez d’abord un numéro WhatsApp.');
    window.open(data.link, '_blank', 'noopener');
  });
  const content = tabs(forms.map(([k, l, f]) => [k, l, h('div.card', f.el, k === 'whatsapp' ? h('div', { style: { marginTop: '16px' } }, testBtn, h('p.help', { style: { marginTop: '6px' } }, 'Ouvre WhatsApp avec un exemple, tel que le recevra l’agence (enregistrez avant de tester).')) : null)]));
  const save = h('button.btn.btn-dark', { type: 'submit' }, 'Enregistrer les réglages');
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
    h('div.form-actions', h('span.grow', 'Les modifications apparaissent sur le site après sa mise à jour (environ une minute).'), save)
  );
  const submit = busy(save, async () => {
    if (!checkRequired(form)) {
      toast('Complétez les champs obligatoires.', 'err');
      return;
    }
    const body = Object.assign({}, ...forms.map(([, , f]) => f.get()));
    // Fusion des sous-objets pour ne rien perdre de ce que le formulaire n'affiche pas.
    body.socials = { ...(s.socials || {}), ...(body.socials || {}) };
    body.legal = { ...(s.legal || {}), ...(body.legal || {}) };
    body.map = { ...(s.map || {}), ...(body.map || {}) };
    try {
      await put('/settings', body);
      setDirty(false);
      toast('Réglages enregistrés.');
    } catch (err) {
      errorToast(err);
    }
  });
  view.append(pageHead('Réglages & WhatsApp', "Numéro WhatsApp, messages préremplis, coordonnées de l'agence et informations affichées sur tout le site."), form);
}
