/* Photos et vidéos : envoi, médiathèque, champ « médias » des formulaires. */
import { fill, h, icon, modal, toast, errorToast, thumbUrl, fr, num, loader, pager } from './ui.js';
import { get, post, uploadFile, query } from './api.js';

const ACCEPT = { image: 'image/*', video: 'video/*', both: 'image/*,video/*' };

/** Transforme une fiche de la médiathèque en élément attachable à un contenu. */
export const toItem = (m) => ({
  media: m._id,
  type: m.type,
  url: m.url,
  publicId: m.publicId || '',
  poster: m.poster || '',
  width: m.width,
  height: m.height,
  duration: m.duration,
  alt: m.alt || { fr: '', en: '', ar: '' },
  caption: m.caption || { fr: '', en: '', ar: '' },
});

/**
 * Envoie plusieurs fichiers l'un après l'autre en affichant la progression.
 * @returns {Promise<object[]>} éléments prêts à attacher
 */
export async function uploadMany(files, { folder = 'divers', gallery = 'none', accept = 'both' } = {}) {
  const list = [...files].filter((f) => accept === 'both' || f.type.startsWith(`${accept}/`));
  if (!list.length) {
    toast(accept === 'video' ? 'Choisissez une ou plusieurs vidéos.' : accept === 'image' ? 'Choisissez une ou plusieurs photos.' : 'Aucun fichier reconnu.', 'err');
    return [];
  }
  const rows = list.map((f) => {
    const bar = h('span.bar-fill');
    const state = h('small', 'En attente');
    return { f, bar, state, el: h('li.up-row', icon(f.type.startsWith('video/') ? 'video' : 'image'), h('div.up-info', h('b', f.name), h('span.bar', bar), state)) };
  });
  const m = modal({ title: `Envoi de ${list.length} fichier${list.length > 1 ? 's' : ''}`, body: h('ul.up-list', rows.map((r) => r.el)), size: 'sm' });
  const done = [];
  for (const r of rows) {
    r.state.textContent = 'Envoi…';
    try {
      const sizeMb = r.f.size / 1048576;
      if (sizeMb > 100) throw new Error(`Fichier trop lourd (${num(Math.round(sizeMb))} Mo, 100 Mo au maximum).`);
      const res = await uploadFile(r.f, {
        folder,
        gallery: gallery === 'auto' ? (r.f.type.startsWith('video/') ? 'videos' : 'photos') : gallery,
        onProgress: (p) => {
          r.bar.style.width = `${Math.round(p * 100)}%`;
          r.state.textContent = p < 1 ? `${Math.round(p * 100)} %` : 'Traitement…';
        },
      });
      r.bar.style.width = '100%';
      r.state.textContent = 'Envoyé';
      r.el.classList.add('ok');
      done.push(res.item || toItem(res.data));
    } catch (err) {
      r.state.textContent = err.message;
      r.el.classList.add('err');
    }
  }
  if (done.length === list.length) setTimeout(m.close, 600);
  if (done.length) toast(`${done.length} fichier${done.length > 1 ? 's' : ''} ajouté${done.length > 1 ? 's' : ''}.`);
  return done;
}

/** Fenêtre de la médiathèque : choisir un ou plusieurs fichiers déjà envoyés. */
export function pickFromLibrary({ accept = 'both', multiple = true } = {}) {
  return new Promise((resolve) => {
    const chosen = new Map();
    let page = 1;
    let q = '';
    const grid = h('div.lib-grid');
    const foot = h('div.lib-pager');
    const count = h('span.muted', '');
    const load = async () => {
      fill(grid, loader());
      try {
        const res = await get(`/media${query({ type: accept === 'both' ? '' : accept, q, page, limit: 48 })}`);
        fill(grid);
        if (!res.data.length) grid.append(h('p.empty', 'Aucun fichier.'));
        for (const m of res.data) {
          const tile = h(
            'button.lib-tile',
            {
              type: 'button',
              'aria-pressed': String(chosen.has(m._id)),
              onclick: () => {
                if (!multiple) {
                  chosen.clear();
                  grid.querySelectorAll('.lib-tile').forEach((t) => t.setAttribute('aria-pressed', 'false'));
                }
                if (chosen.has(m._id)) chosen.delete(m._id);
                else chosen.set(m._id, m);
                tile.setAttribute('aria-pressed', String(chosen.has(m._id)));
                count.textContent = chosen.size ? `${chosen.size} sélectionné(s)` : '';
              },
            },
            thumbUrl(m, 240) ? h('img', { src: thumbUrl(m, 240), alt: '', loading: 'lazy' }) : h('span.no-thumb', icon(m.type === 'video' ? 'video' : 'image')),
            m.type === 'video' ? h('span.tile-video', icon('play')) : null,
            h('span.tile-check', icon('check')),
            h('span.tile-name', fr(m.title) || m.originalName || '')
          );
          grid.append(tile);
        }
        fill(foot, pager(res.page, res.pages, (p) => ((page = p), load())) || '');
      } catch (err) {
        fill(grid, h('p.empty', err.message));
      }
    };
    const search = h('input', { type: 'search', placeholder: 'Rechercher…', oninput: (e) => ((q = e.target.value), (page = 1), clearTimeout(search.t), (search.t = setTimeout(load, 350))) });
    let finished = false;
    const m = modal({
      title: 'Médiathèque',
      size: 'lg',
      body: h('div', h('div.lib-bar', search, count), grid, foot),
      actions: [
        h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'),
        h('button.btn.btn-dark', { type: 'button', onclick: () => ((finished = true), m.close(), resolve([...chosen.values()].map(toItem))) }, 'Ajouter la sélection'),
      ],
      onClose: () => !finished && resolve([]),
    });
    load();
  });
}

/** Ajout d'une photo ou vidéo déjà en ligne, par son lien. */
function addByLink(accept) {
  return new Promise((resolve) => {
    const url = h('input', { type: 'url', placeholder: 'https://…', required: true });
    const type = h('select', h('option', { value: 'image' }, 'Photo'), h('option', { value: 'video', selected: accept === 'video' }, 'Vidéo'));
    let finished = false;
    const m = modal({
      title: 'Ajouter par lien',
      size: 'sm',
      body: h('div.form-grid', h('div.field.wide', h('label', 'Lien du fichier'), url), accept === 'both' ? h('div.field.wide', h('label', 'Type'), type) : null),
      actions: [
        h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'),
        h(
          'button.btn.btn-dark',
          {
            type: 'button',
            onclick: async () => {
              try {
                const res = await post('/media/link', { url: url.value.trim(), type: accept === 'both' ? type.value : accept });
                finished = true;
                m.close();
                resolve([res.item || toItem(res.data)]);
              } catch (err) {
                errorToast(err);
              }
            },
          },
          'Ajouter'
        ),
      ],
      onClose: () => !finished && resolve([]),
    });
  });
}

/** Légende et texte alternatif d'un élément (en trois langues). */
async function editItem(item, onSave) {
  const { buildFields } = await import('./forms.js');
  const form = buildFields(
    [
      { key: 'caption', label: 'Légende', type: 'i18n' },
      { key: 'alt', label: 'Description pour Google et les malvoyants', type: 'i18n', help: 'Ce que montre la photo, en quelques mots.' },
    ],
    item
  );
  const preview = item.type === 'video' ? h('video.edit-preview', { src: item.url, poster: item.poster || '', controls: true, preload: 'metadata' }) : h('img.edit-preview', { src: thumbUrl(item, 640), alt: '' });
  const m = modal({
    title: item.type === 'video' ? 'Vidéo' : 'Photo',
    body: h('div', preview, form.el),
    actions: [
      h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'),
      h('button.btn.btn-dark', { type: 'button', onclick: () => (onSave({ ...item, ...form.get() }), m.close()) }, 'Valider'),
    ],
  });
}

function sourceButtons(accept, onAdd, opts) {
  const fileInput = h('input', {
    type: 'file',
    accept: ACCEPT[accept],
    multiple: opts.multiple !== false,
    hidden: true,
    onchange: async (e) => {
      const files = e.target.files;
      e.target.value = '';
      onAdd(await uploadMany(files, { folder: opts.folder, gallery: opts.gallery || 'none', accept }));
    },
  });
  const what = accept === 'image' ? 'des photos' : accept === 'video' ? 'des vidéos' : 'des photos ou vidéos';
  return h(
    'div.media-actions',
    fileInput,
    h('button.btn.btn-gold.btn-sm', { type: 'button', onclick: () => fileInput.click() }, icon('upload'), opts.multiple === false ? 'Envoyer un fichier' : `Envoyer ${what}`),
    h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => onAdd(await pickFromLibrary({ accept, multiple: opts.multiple !== false })) }, icon('media'), 'Médiathèque'),
    h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: async () => onAdd(await addByLink(accept)) }, icon('link'), 'Par lien')
  );
}

/**
 * Champ « photos et vidéos » d'un contenu : une ou plusieurs photos, ou une ou plusieurs vidéos.
 * def.accept : image | video | both · def.folder : dossier Cloudinary.
 */
export function mediaField(def, value) {
  let items = Array.isArray(value) ? value.map((v) => ({ ...v })) : [];
  const accept = def.accept || 'both';
  const grid = h('div.media-grid');
  const render = () => {
    fill(grid);
    if (!items.length) grid.append(h('p.media-empty', accept === 'video' ? 'Aucune vidéo.' : accept === 'image' ? 'Aucune photo.' : 'Aucune photo ni vidéo.'));
    items.forEach((it, i) => {
      const src = thumbUrl(it, 360);
      grid.append(
        h(
          'figure.media-tile',
          src ? h('img', { src, alt: '', loading: 'lazy' }) : h('span.no-thumb', icon(it.type === 'video' ? 'video' : 'image')),
          it.type === 'video' ? h('span.tile-video', icon('play')) : null,
          i === 0 && def.coverLabel !== false ? h('span.tile-cover', def.coverLabel || 'Principale') : null,
          h(
            'figcaption.tile-tools',
            h('button.icon-btn', { type: 'button', title: 'Avancer', disabled: i === 0, onclick: () => ((items = swap(items, i, i - 1)), render()) }, icon('up', 'rot-left')),
            h('button.icon-btn', { type: 'button', title: 'Légende', onclick: () => editItem(it, (n) => ((items[i] = n), render())) }, icon('edit')),
            h('button.icon-btn', { type: 'button', title: 'Reculer', disabled: i === items.length - 1, onclick: () => ((items = swap(items, i, i + 1)), render()) }, icon('down', 'rot-left')),
            h('button.icon-btn.danger', { type: 'button', title: 'Retirer', onclick: () => (items.splice(i, 1), render()) }, icon('trash'))
          ),
          fr(it.caption) ? h('span.tile-name', fr(it.caption)) : null
        )
      );
    });
  };
  render();
  const el = h(
    'div.field.wide.media-field',
    h('label', def.label || 'Photos et vidéos'),
    def.help ? h('p.help', def.help) : null,
    grid,
    sourceButtons(accept, (added) => ((items = [...items, ...added]), render()), { folder: def.folder, gallery: def.gallery, multiple: true })
  );
  return { el, get: () => items };
}

const swap = (arr, i, j) => {
  const a = arr.slice();
  [a[i], a[j]] = [a[j], a[i]];
  return a;
};

/** Une seule photo (logo, photo d'un membre de l'équipe). */
export function mediaOneField(def, value) {
  let item = value && value.url ? { ...value } : null;
  const box = h('div.media-one');
  const render = () => {
    fill(box, 
      item
        ? h(
            'figure.media-tile.single',
            h('img', { src: thumbUrl(item, 300), alt: '' }),
            h('figcaption.tile-tools', h('button.icon-btn.danger', { type: 'button', title: 'Retirer', onclick: () => ((item = null), render()) }, icon('trash')))
          )
        : h('p.media-empty', 'Aucune photo.'),
      sourceButtons(def.accept || 'image', (added) => ((item = added[0] || item), render()), { folder: def.folder, multiple: false })
    );
  };
  render();
  return { el: h('div.field.wide.media-field', h('label', def.label), def.help ? h('p.help', def.help) : null, box), get: () => item };
}
