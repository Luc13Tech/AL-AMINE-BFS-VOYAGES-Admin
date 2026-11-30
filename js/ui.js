/* Outils d'interface : création d'éléments, notifications, fenêtres, formats. */

/**
 * Crée un élément : h('button.btn.btn-gold', { onclick }, 'Texte', enfant…)
 * Les attributs commençant par "on" deviennent des écouteurs ; class/className, dataset, style (objet) acceptés.
 */
export function h(tag, attrs, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) {
    children.unshift(attrs);
    attrs = null;
  }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class' || k === 'className') el.className = [el.className, v].filter(Boolean).join(' ');
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Remplace le contenu d'un élément (les valeurs vides sont ignorées). */
export const fill = (el, ...children) => {
  el.replaceChildren();
  return append(el, children);
};

export const clear = (el) => {
  el.replaceChildren();
  return el;
};

/* ---------- Icônes (traits fins) ---------- */
const P = {
  dashboard: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z',
  booking: 'M4 5h16v14H4zM4 9h16M8 3v4M16 3v4M8 13h3M8 16h6',
  quote: 'M5 4h14v12H8l-3 3zM8 8h8M8 11h5',
  offer: 'M7 3h10l2 4v14H5V7zM5 7h14M9 11h6M9 15h4',
  service: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  event: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2',
  media: 'M4 5h16v14H4zM4 15l4.5-4.5 3.5 3.5 2.5-2.5L20 17M15.5 9.5h.01',
  page: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7',
  testimonial: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  faq: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01',
  team: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M17 11a3 3 0 1 0 0-6M18.5 20h3a5.5 5.5 0 0 0-4-5.3',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M22 11h-6',
  audit: 'M12 8v4l3 2M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
  site: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  copy: 'M8 8h12v12H8zM4 16V4h12',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5 10 17l9-10',
  whatsapp: 'M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z',
  download: 'M12 4v11M7 10l5 5 5-5M4 20h16',
  upload: 'M12 20V9M7 14l5-5 5 5M4 4h16',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  image: 'M4 5h16v14H4zM4 15l4.5-4.5 3.5 3.5 2.5-2.5L20 17',
  video: 'M3 6h13v12H3zM16 10l5-3v10l-5-3z',
  play: 'M8 5v14l11-7z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.4 5.2A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.1 6.1C3.6 7.8 2 12 2 12s3.5 7 10 7a10 10 0 0 0 4.5-1',
  menu: 'M4 6h16M4 12h16M4 18h16',
  refresh: 'M20 11a8 8 0 0 0-14.9-4M4 5v4h4M4 13a8 8 0 0 0 14.9 4M20 19v-4h-4',
  money: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  drag: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  calendar: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
};

export function icon(name, cls = '') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `ic ${cls}`.trim());
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', P[name] || P.page);
  svg.append(path);
  return svg;
}

/* ---------- Formats ---------- */
const nf = new Intl.NumberFormat('fr-FR');
export const num = (n) => (n === null || n === undefined || n === '' ? '—' : nf.format(Number(n)).replace(/ | /g, ' '));
export const money = (n, cur = 'FCFA') => (n === null || n === undefined || n === '' ? '—' : `${num(Math.round(n))} ${cur}`);
export const date = (d, opts = {}) =>
  d ? new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', ...opts }).format(new Date(d)) : '—';
export const dateTime = (d) => (d ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d)) : '—');
export const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
export const fr = (v) => (v && typeof v === 'object' ? v.fr || v.en || v.ar || '' : v || '');
export const ago = (d) => {
  if (!d) return '';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  if (s < 86400 * 7) return `il y a ${Math.round(s / 86400)} j`;
  return date(d);
};
export const debounce = (fn, ms = 300) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

/* ---------- Libellés ---------- */
export const LABELS = {
  status: { draft: 'Brouillon', published: 'Publié', archived: 'Archivé', full: 'Complet' },
  reservation: { pending_payment: 'En attente de paiement', deposit_paid: 'Acompte reçu', paid: 'Soldée', cancelled: 'Annulée' },
  quote: { new: 'Nouvelle', in_progress: 'En cours', done: 'Traitée', archived: 'Archivée' },
  step: { todo: 'À faire', in_progress: 'En cours', done: 'Terminé', blocked: 'Bloqué' },
  method: { wave: 'Wave', orange_money: 'Orange Money', free_money: 'Free Money', especes: 'Espèces', virement: 'Virement', cheque: 'Chèque', carte: 'Carte bancaire', autre: 'Autre' },
  source: { site: 'Site', agence: 'Agence', telephone: 'Téléphone', whatsapp: 'WhatsApp' },
  role: { superadmin: 'Super-administrateur', admin: 'Administrateur', conseiller: 'Conseiller' },
  category: { oumra: 'Oumra', hajj: 'Hajj', ziarra: 'Ziarra', circuit: 'Circuit', autre: 'Autre' },
  eventType: { pelerinage: 'Pèlerinage', evenement: 'Événement', actualite: 'Actualité', seminaire: 'Séminaire', depart: 'Départ', retour: 'Retour', autre: 'Autre' },
};

const TONE = {
  published: 'ok', paid: 'ok', done: 'ok',
  draft: 'muted', archived: 'muted', new: 'gold', todo: 'muted',
  full: 'warn', pending_payment: 'warn', in_progress: 'gold', deposit_paid: 'gold',
  cancelled: 'bad', blocked: 'bad',
};
export const badge = (value, group = 'status') => h(`span.badge.tone-${TONE[value] || 'muted'}`, (LABELS[group] && LABELS[group][value]) || value || '—');

/* ---------- Notifications ---------- */
export function toast(message, kind = 'ok', ms = 4200) {
  const box = document.getElementById('toasts');
  const t = h(`div.toast.toast-${kind}`, icon(kind === 'err' ? 'close' : 'check'), h('span', message));
  box.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => {
    t.classList.remove('in');
    setTimeout(() => t.remove(), 400);
  }, ms);
}

export const errorToast = (err) => toast(err?.message || 'Une erreur est survenue.', 'err', 6500);

/* ---------- Fenêtres ---------- */
export function modal({ title, body, actions = [], size = '', onClose } = {}) {
  const prev = document.activeElement;
  const close = () => {
    back.classList.remove('in');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => back.remove(), 250);
    document.body.classList.remove('modal-open');
    if (prev && prev.focus) prev.focus();
    if (onClose) onClose();
  };
  const onKey = (e) => e.key === 'Escape' && close();
  const foot = actions.length ? h('footer.modal-foot', actions) : null;
  const box = h(
    `div.modal.${size || 'md'}`,
    { role: 'dialog', 'aria-modal': 'true', 'aria-label': title || '' },
    h('header.modal-head', h('h2', title || ''), h('button.icon-btn', { type: 'button', 'aria-label': 'Fermer', onclick: close }, icon('close'))),
    h('div.modal-body', body),
    foot
  );
  const back = h('div.modal-back', { onmousedown: (e) => e.target === back && close() }, box);
  document.body.append(back);
  document.body.classList.add('modal-open');
  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => {
    back.classList.add('in');
    const f = box.querySelector('input:not([type=hidden]),select,textarea,button.btn');
    if (f) f.focus();
  });
  return { close, box, foot };
}

export function confirmBox(message, { title = 'Confirmer', ok = 'Confirmer', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      m.close();
      resolve(v);
    };
    const m = modal({
      title,
      size: 'sm',
      body: h('p.confirm-text', message),
      actions: [
        h('button.btn.btn-ghost', { type: 'button', onclick: () => finish(false) }, 'Annuler'),
        h(`button.btn.${danger ? 'btn-danger' : 'btn-dark'}`, { type: 'button', onclick: () => finish(true) }, ok),
      ],
      onClose: () => finish(false),
    });
  });
}

/* ---------- Blocs réutilisables ---------- */
export const loader = (text = 'Chargement…') => h('div.loader', h('span.spin'), h('span', text));
export const empty = (text, action) => h('div.empty', h('p', text), action || null);

export function pageHead(title, subtitle, actions = []) {
  return h('header.page-head', h('div', h('h1', title), subtitle ? h('p.sub', subtitle) : null), actions.length ? h('div.head-actions', actions) : null);
}

export function pager(page, pages, onGo) {
  if (!pages || pages <= 1) return null;
  return h(
    'nav.pager',
    { 'aria-label': 'Pages' },
    h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: page <= 1, onclick: () => onGo(page - 1) }, '‹ Précédente'),
    h('span', `Page ${page} sur ${pages}`),
    h('button.btn.btn-ghost.btn-sm', { type: 'button', disabled: page >= pages, onclick: () => onGo(page + 1) }, 'Suivante ›')
  );
}

/** Bouton qui se désactive pendant une action asynchrone. */
export function busy(btn, fn) {
  return async (...args) => {
    if (btn.disabled) return;
    btn.disabled = true;
    btn.classList.add('is-busy');
    try {
      return await fn(...args);
    } catch (err) {
      errorToast(err);
      return undefined;
    } finally {
      btn.disabled = false;
      btn.classList.remove('is-busy');
    }
  };
}

/** Miniature d'un média (photo ou vidéo) avec transformation Cloudinary si possible. */
export function thumbUrl(item, w = 320) {
  const src = item?.type === 'video' ? item.poster || '' : item?.url || '';
  if (!src) return '';
  if (src.includes('res.cloudinary.com') && src.includes('/upload/')) return src.replace('/upload/', `/upload/f_auto,q_auto,c_fill,w_${w},h_${Math.round(w * 0.75)}/`);
  return src;
}

export function waLink(phone, text = '') {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9) d = `221${d}`;
  return d ? `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}` : null;
}
