/* Médiathèque : toutes les photos et vidéos, et les galeries des pages Photos et Vidéos du site. */
import { get, patch, post, del, query } from '../api.js';
import { fill, h, icon, fr, num, date, pageHead, pager, empty, loader, debounce, modal, toast, errorToast, confirmBox, busy, thumbUrl } from '../ui.js';
import { buildFields } from '../forms.js';
import { uploadMany } from '../media.js';

const GALLERY = { none: 'Hors galerie', photos: 'Page Photos', videos: 'Page Vidéos' };

export default async function medias(view) {
  const st = { type: '', gallery: '', q: '', page: 1 };
  const grid = h('div');
  let items = [];

  const edit = (m) => {
    const form = buildFields(
      [
        { key: 'title', label: 'Titre', type: 'i18n', wide: true },
        { key: 'caption', label: 'Légende', type: 'i18n', wide: true },
        { key: 'alt', label: 'Description pour Google', type: 'i18n', wide: true, help: 'Ce que montre le fichier, en quelques mots.' },
        { key: 'place', label: 'Lieu', type: 'i18n', placeholder: 'ex. La Mecque' },
        {
          key: 'gallery',
          label: 'Afficher sur le site',
          type: 'select',
          options: m.type === 'video' ? [['none', 'Non'], ['videos', 'Page Vidéos']] : [['none', 'Non'], ['photos', 'Page Photos']],
        },
        { key: 'tags', label: 'Mots-clés', type: 'tags' },
        { key: 'order', label: 'Ordre dans la galerie', type: 'number', emptyAs: 0 },
        { key: 'visible', label: 'Visible', type: 'checkbox', default: true },
        m.type === 'image' ? { key: 'tall', label: 'Photo en hauteur (portrait)', type: 'checkbox' } : null,
      ].filter(Boolean),
      m
    );
    const preview = m.type === 'video' ? h('video.edit-preview', { src: m.url, poster: m.poster || '', controls: true, preload: 'metadata' }) : h('img.edit-preview', { src: thumbUrl(m, 800), alt: '' });
    const save = h('button.btn.btn-dark', { type: 'button' }, 'Enregistrer');
    const remove = h('button.btn.btn-danger-ghost', { type: 'button' }, icon('trash'), 'Supprimer');
    const md = modal({
      title: m.type === 'video' ? 'Vidéo' : 'Photo',
      body: h(
        'div',
        preview,
        h('p.help', { style: { marginBottom: '14px' } }, [m.originalName, m.width && m.height ? `${m.width} × ${m.height}` : '', m.duration ? `${Math.round(m.duration)} s` : '', m.bytes ? `${num(Math.round(m.bytes / 1024))} Ko` : '', `ajouté le ${date(m.createdAt)}`].filter(Boolean).join(' · ')),
        form.el
      ),
      actions: [remove, h('a.btn.btn-ghost', { href: m.url, target: '_blank', rel: 'noopener' }, icon('external'), 'Ouvrir'), save],
    });
    save.onclick = busy(save, async () => {
      await patch(`/media/${m._id}`, form.get());
      md.close();
      toast('Fichier mis à jour.');
      load();
    });
    remove.onclick = async () => {
      if (!(await confirmBox('Supprimer ce fichier ? Il disparaîtra aussi des contenus qui l’utilisent encore.', { danger: true, ok: 'Supprimer' }))) return;
      try {
        await del(`/media/${m._id}`);
        md.close();
        toast('Fichier supprimé.');
        load();
      } catch (err) {
        errorToast(err);
      }
    };
  };

  const move = async (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const list = items.slice();
    [list[i], list[j]] = [list[j], list[i]];
    try {
      await post('/media/reorder', { items: list.map((x, n) => ({ id: x._id, order: (st.page - 1) * 60 + n })) });
      load();
    } catch (err) {
      errorToast(err);
    }
  };

  async function load() {
    fill(grid, loader());
    try {
      const res = await get(`/media${query({ type: st.type, gallery: st.gallery, q: st.q, page: st.page, limit: 60 })}`);
      items = res.data;
      // Dans une galerie, l'ordre d'affichage du site prime.
      if (st.gallery && st.gallery !== 'none') items.sort((a, b) => (a.order || 0) - (b.order || 0));
      if (!items.length) {
        fill(grid, empty('Aucun fichier.'));
        return;
      }
      const ordering = st.gallery === 'photos' || st.gallery === 'videos';
      fill(grid, 
        h(
          'div.gallery-grid',
          items.map((m, i) =>
            h(
              `div.gal-card${m.visible === false ? '.hidden-item' : ''}`,
              h(
                'figure.media-tile',
                { style: { cursor: 'pointer' }, onclick: (e) => !e.target.closest('button') && edit(m) },
                thumbUrl(m, 360) ? h('img', { src: thumbUrl(m, 360), alt: '', loading: 'lazy' }) : h('span.no-thumb', icon(m.type === 'video' ? 'video' : 'image')),
                m.type === 'video' ? h('span.tile-video', icon('play')) : null,
                ordering
                  ? h(
                      'figcaption.tile-tools',
                      h('button.icon-btn', { type: 'button', title: 'Avancer', disabled: i === 0, onclick: () => move(i, -1) }, icon('up', 'rot-left')),
                      h('button.icon-btn', { type: 'button', title: 'Reculer', disabled: i === items.length - 1, onclick: () => move(i, 1) }, icon('down', 'rot-left'))
                    )
                  : null
              ),
              h('div.gal-info', h('b', fr(m.title) || fr(m.caption) || m.originalName || (m.type === 'video' ? 'Vidéo' : 'Photo')), h('small', `${GALLERY[m.gallery] || ''}${m.visible === false ? ' · masqué' : ''}`))
            )
          )
        ),
        pager(res.page, res.pages, (p) => ((st.page = p), load())) || ''
      );
    } catch (err) {
      fill(grid, empty(err.message));
    }
  }

  const galleryChoice = h('select', h('option', { value: 'auto' }, 'Ajouter aux pages Photos / Vidéos du site'), h('option', { value: 'none' }, 'Médiathèque seulement'));
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*,video/*',
    multiple: true,
    hidden: true,
    onchange: async (e) => {
      const files = e.target.files;
      e.target.value = '';
      const done = await uploadMany(files, { folder: 'galerie', gallery: galleryChoice.value });
      if (done.length) load();
    },
  });
  const drop = h(
    'div.drop',
    fileInput,
    h('p', h('b', 'Glissez ici vos photos et vidéos'), ' ou '),
    h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '10px' } }, h('button.btn.btn-gold', { type: 'button', onclick: () => fileInput.click() }, icon('upload'), 'Choisir des fichiers'), galleryChoice),
    h('p.help', { style: { marginTop: '10px' } }, 'Photos et vidéos jusqu’à 100 Mo chacune. Les vidéos sont compressées automatiquement pour le site.')
  );
  drop.addEventListener('dragover', (e) => (e.preventDefault(), drop.classList.add('over')));
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', async (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    const done = await uploadMany(e.dataTransfer.files, { folder: 'galerie', gallery: galleryChoice.value });
    if (done.length) load();
  });

  const search = h('input', { type: 'search', placeholder: 'Rechercher…' });
  search.addEventListener('input', debounce(() => ((st.q = search.value.trim()), (st.page = 1), load()), 350));
  const type = h('select', h('option', { value: '' }, 'Photos et vidéos'), h('option', { value: 'image' }, 'Photos'), h('option', { value: 'video' }, 'Vidéos'));
  type.onchange = () => ((st.type = type.value), (st.page = 1), load());
  const gallery = h('select', h('option', { value: '' }, 'Tous les fichiers'), Object.entries(GALLERY).map(([v, l]) => h('option', { value: v }, l)));
  gallery.onchange = () => ((st.gallery = gallery.value), (st.page = 1), load());

  view.append(
    pageHead('Photos & vidéos', 'Tous les fichiers du site. Ceux marqués « Page Photos » ou « Page Vidéos » apparaissent dans les galeries du site ; choisissez ces filtres pour changer leur ordre.'),
    drop,
    h('div.toolbar', h('div.search', icon('search'), search), type, gallery),
    grid
  );
  await load();
}
