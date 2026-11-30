/* Moteur de formulaires : chaque contenu est décrit par une liste de champs. */
import { h, icon, isoDate, fr } from './ui.js';
import { mediaField, mediaOneField } from './media.js';

const LANGS = [
  ['fr', 'FR', 'Français'],
  ['en', 'EN', 'Anglais'],
  ['ar', 'AR', 'Arabe'],
];

let uid = 0;
const nextId = () => `f${(uid += 1)}`;

const getPath = (obj, key) => key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
function setPath(obj, key, value) {
  const parts = key.split('.');
  let o = obj;
  parts.slice(0, -1).forEach((k) => {
    if (o[k] == null || typeof o[k] !== 'object') o[k] = {};
    o = o[k];
  });
  o[parts[parts.length - 1]] = value;
}

function wrap(def, control, id) {
  return h(
    `div.field${def.wide ? '.wide' : ''}${def.type === 'checkbox' ? '.check' : ''}`,
    def.type === 'checkbox' ? null : h('label', { for: id }, def.label, def.required ? h('span.req', ' *') : null),
    control,
    def.help ? h('p.help', def.help) : null
  );
}

/* ---------- Champs simples ---------- */
function inputField(def, value) {
  const id = nextId();
  const type = { number: 'number', date: 'date', email: 'email', url: 'url', tel: 'tel', password: 'password', datetime: 'datetime-local' }[def.type] || 'text';
  let v = value;
  if (def.type === 'date') v = isoDate(value);
  if (def.type === 'datetime') v = value ? new Date(value).toISOString().slice(0, 16) : '';
  const input = h('input', {
    id,
    type,
    value: v ?? '',
    placeholder: def.placeholder || '',
    required: def.required || false,
    readOnly: def.readonly || false,
    min: def.min,
    max: def.max,
    step: def.step,
    maxLength: def.maxLength,
    dir: def.dir,
    autocomplete: def.autocomplete || 'off',
  });
  return {
    el: wrap(def, input, id),
    input,
    get() {
      const raw = input.value.trim();
      if (def.type === 'number') return raw === '' ? (def.emptyAs !== undefined ? def.emptyAs : null) : Number(raw);
      if (def.type === 'date' || def.type === 'datetime') return raw ? new Date(raw).toISOString() : null;
      return raw;
    },
  };
}

function textareaField(def, value) {
  const id = nextId();
  const ta = h('textarea', { id, rows: def.rows || 4, placeholder: def.placeholder || '', required: def.required || false, dir: def.dir }, value ?? '');
  ta.value = value ?? '';
  return { el: wrap(def, ta, id), get: () => ta.value.trim() };
}

function selectField(def, value) {
  const id = nextId();
  const opts = typeof def.options === 'function' ? def.options() : def.options || [];
  const sel = h(
    'select',
    { id, required: def.required || false },
    def.empty !== undefined ? h('option', { value: '' }, def.empty) : null,
    opts.map(([v, l]) => h('option', { value: v, selected: String(value ?? def.default ?? '') === String(v) }, l))
  );
  return { el: wrap(def, sel, id), input: sel, get: () => (sel.value === '' && def.emptyAs !== undefined ? def.emptyAs : sel.value) };
}

function checkboxField(def, value) {
  const id = nextId();
  const cb = h('input', { id, type: 'checkbox', checked: value === undefined ? Boolean(def.default) : Boolean(value) });
  const el = wrap(def, h('label.switch', { for: id }, cb, h('span.slider'), h('span.switch-label', def.label)), id);
  return { el, get: () => cb.checked };
}

function tagsField(def, value) {
  const f = inputField({ ...def, type: 'text', placeholder: def.placeholder || 'mots séparés par des virgules' }, (value || []).join(', '));
  return {
    el: f.el,
    get: () =>
      f
        .get()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
  };
}

/* ---------- Texte en trois langues ---------- */
function i18nField(def, value) {
  const v = value && typeof value === 'object' ? value : { fr: value || '' };
  const id = nextId();
  const inputs = {};
  const tabs = h('div.lang-tabs', { role: 'tablist' });
  const panes = h('div.lang-panes');
  const mark = () => {
    for (const [code] of LANGS) {
      const tab = tabs.querySelector(`[data-l="${code}"]`);
      tab.classList.toggle('missing', code !== 'fr' && !inputs[code].value.trim() && inputs.fr.value.trim() !== '');
    }
  };
  const show = (code) => {
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.l === code)));
    panes.querySelectorAll('.lang-pane').forEach((p) => (p.hidden = p.dataset.l !== code));
  };
  for (const [code, short, name] of LANGS) {
    const attrs = {
      id: code === 'fr' ? id : `${id}-${code}`,
      dir: code === 'ar' ? 'rtl' : 'ltr',
      lang: code,
      class: code === 'ar' ? 'ar' : '',
      placeholder: code === 'fr' ? def.placeholder || '' : `${name}${v.fr ? ' — laisser vide pour reprendre le français' : ''}`,
      required: code === 'fr' && def.required ? true : false,
      oninput: mark,
    };
    const ctrl = def.multiline ? h('textarea', { ...attrs, rows: def.rows || 4 }) : h('input', { ...attrs, type: 'text' });
    ctrl.value = v[code] || '';
    inputs[code] = ctrl;
    tabs.append(h('button', { type: 'button', role: 'tab', dataset: { l: code }, title: name, onclick: () => show(code) }, short));
    panes.append(h('div.lang-pane', { dataset: { l: code } }, ctrl));
  }
  show('fr');
  mark();
  const el = h(
    `div.field.i18n${def.wide || def.multiline ? '.wide' : ''}`,
    h('div.i18n-head', h('label', { for: id }, def.label, def.required ? h('span.req', ' *') : null), tabs),
    panes,
    def.help ? h('p.help', def.help) : null
  );
  return { el, get: () => ({ fr: inputs.fr.value.trim(), en: inputs.en.value.trim(), ar: inputs.ar.value.trim() }) };
}

/* ---------- Groupes et listes ---------- */
function groupField(def, value) {
  const form = buildFields(def.fields, value || {});
  const el = def.label ? h('fieldset.group.wide', h('legend', def.label), def.help ? h('p.help', def.help) : null, form.el) : h('div.group-plain.wide', form.el);
  return { el, get: () => form.get() };
}

/**
 * Liste d'éléments répétés (packages, jours du programme, téléphones, chiffres…).
 * Chaque élément garde son identifiant pour ne pas perdre les liens existants.
 */
function repeaterField(def, value) {
  const list = h('div.rep-list');
  const rows = [];
  const count = h('span.rep-count');
  const refresh = () => {
    rows.forEach((r, i) => {
      r.num.textContent = String(i + 1);
      r.up.disabled = i === 0;
      r.down.disabled = i === rows.length - 1;
      r.updateTitle();
    });
    count.textContent = rows.length ? `(${rows.length})` : '';
    emptyNote.hidden = rows.length > 0;
  };
  const add = (item, open = false) => {
    const original = item && typeof item === 'object' ? item : {};
    const form = def.single ? null : buildFields(def.fields, original);
    const single = def.single ? FIELD_TYPES[def.single.type || 'i18n']({ ...def.single, label: def.single.label || '' }, item) : null;
    const title = h('span.rep-title');
    const num = h('span.rep-num');
    const row = { original, form, single };
    row.updateTitle = () => {
      const cur = row.get();
      const t = def.itemLabel ? def.itemLabel(cur) : fr(cur?.title) || fr(cur?.name) || fr(cur?.label) || (typeof cur === 'object' && cur && 'fr' in cur ? cur.fr : '');
      title.textContent = t || def.itemName || 'Élément';
    };
    row.get = () => {
      if (single) return single.get();
      const v = form.get();
      return original._id ? { _id: original._id, ...v } : v;
    };
    row.up = h('button.icon-btn', { type: 'button', title: 'Monter', onclick: () => move(row, -1) }, icon('up'));
    row.down = h('button.icon-btn', { type: 'button', title: 'Descendre', onclick: () => move(row, 1) }, icon('down'));
    row.num = num;
    const body = h('div.rep-body', (single || form).el);
    const details = h(
      `div.rep-item${def.single ? '.compact' : ''}`,
      def.single
        ? null
        : h(
            'div.rep-head',
            h('button.rep-toggle', { type: 'button', 'aria-expanded': String(open), onclick: (e) => toggle(e.currentTarget) }, num, title),
            h('div.rep-tools', row.up, row.down, h('button.icon-btn.danger', { type: 'button', title: 'Retirer', onclick: () => remove(row) }, icon('trash')))
          ),
      body,
      def.single ? h('div.rep-tools', row.up, row.down, h('button.icon-btn.danger', { type: 'button', title: 'Retirer', onclick: () => remove(row) }, icon('trash'))) : null
    );
    if (!def.single) {
      body.hidden = !open;
      body.addEventListener('input', () => row.updateTitle());
    }
    row.el = details;
    rows.push(row);
    list.append(details);
    refresh();
    return row;
  };
  const toggle = (btn) => {
    const body = btn.closest('.rep-item').querySelector('.rep-body');
    body.hidden = !body.hidden;
    btn.setAttribute('aria-expanded', String(!body.hidden));
  };
  const move = (row, d) => {
    const i = rows.indexOf(row);
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    rows.splice(i, 1);
    rows.splice(j, 0, row);
    rows.forEach((r) => list.append(r.el));
    refresh();
  };
  const remove = (row) => {
    rows.splice(rows.indexOf(row), 1);
    row.el.remove();
    refresh();
  };
  const emptyNote = h('p.rep-empty', def.emptyText || 'Aucun élément pour le moment.');
  (Array.isArray(value) ? value : []).forEach((item) => add(item, false));
  const addBtn = h(
    'button.btn.btn-ghost.btn-sm',
    {
      type: 'button',
      onclick: () => {
        const r = add(def.newItem ? def.newItem() : {}, true);
        const f = r.el.querySelector('input,textarea,select');
        if (f) f.focus();
      },
    },
    icon('plus'),
    def.addLabel || 'Ajouter'
  );
  refresh();
  const el = h(
    'fieldset.group.repeater.wide',
    h('legend', def.label, ' ', count),
    def.help ? h('p.help', def.help) : null,
    emptyNote,
    list,
    h('div.rep-add', addBtn)
  );
  return { el, get: () => rows.map((r) => r.get()) };
}

function headingField(def) {
  return { el: h('div.form-heading.wide', h('h3', def.label), def.help ? h('p.help', def.help) : null), get: () => undefined, skip: true };
}

function rowField(def, value, root) {
  const form = buildFields(def.fields, root);
  return { el: h('div.form-row.wide', form.el), get: () => undefined, merge: () => form.get(), skip: true };
}

export const FIELD_TYPES = {
  text: inputField,
  email: inputField,
  url: inputField,
  tel: inputField,
  number: inputField,
  date: inputField,
  datetime: inputField,
  password: inputField,
  textarea: textareaField,
  select: selectField,
  checkbox: checkboxField,
  tags: tagsField,
  i18n: i18nField,
  group: groupField,
  repeater: repeaterField,
  heading: headingField,
  media: (def, v) => mediaField(def, v),
  mediaOne: (def, v) => mediaOneField(def, v),
  i18nList: (def, v) => repeaterField({ ...def, single: { type: 'i18n', multiline: def.multiline }, addLabel: def.addLabel || 'Ajouter une ligne' }, v),
  row: rowField,
};

/**
 * Construit un formulaire.
 * @param {Array} fields définitions { key, label, type, … }
 * @param {object} value valeurs initiales
 * @returns {{ el: HTMLElement, get: () => object }}
 */
export function buildFields(fields, value = {}) {
  const el = h('div.form-grid');
  const parts = [];
  for (const def of fields) {
    if (def.when && !def.when(value)) continue;
    const make = FIELD_TYPES[def.type || 'text'];
    if (!make) throw new Error(`Type de champ inconnu : ${def.type}`);
    const part = make(def, def.key ? getPath(value, def.key) : undefined, value);
    parts.push({ def, part });
    el.append(part.el);
  }
  return {
    el,
    get() {
      const out = {};
      for (const { def, part } of parts) {
        if (part.merge) Object.assign(out, part.merge());
        if (part.skip || !def.key || def.readonly) continue;
        setPath(out, def.key, part.get());
      }
      return out;
    },
  };
}

/** Vérifie les champs obligatoires visibles ; ouvre l'onglet et l'élément fautifs. */
export function checkRequired(root) {
  const bad = [...root.querySelectorAll('[required]')].find((el) => !String(el.value || '').trim());
  if (!bad) return true;
  const pane = bad.closest('.lang-pane');
  if (pane) pane.hidden = false;
  const body = bad.closest('.rep-body');
  if (body) body.hidden = false;
  const tab = bad.closest('.tab-pane');
  if (tab && tab.hidden) document.querySelector(`[data-tab="${tab.dataset.pane}"]`)?.click();
  bad.focus();
  bad.classList.add('invalid');
  bad.addEventListener('input', () => bad.classList.remove('invalid'), { once: true });
  return false;
}

/** Onglets d'un grand formulaire (Général, Packages, Programme…). */
export function tabs(list) {
  const nav = h('div.tabs', { role: 'tablist' });
  const panes = h('div.tab-panes');
  list.forEach(([key, label, content], i) => {
    nav.append(
      h(
        'button.tab',
        {
          type: 'button',
          role: 'tab',
          dataset: { tab: key },
          'aria-selected': String(i === 0),
          onclick: () => {
            nav.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === key)));
            panes.querySelectorAll('.tab-pane').forEach((p) => (p.hidden = p.dataset.pane !== key));
          },
        },
        label
      )
    );
    panes.append(h('div.tab-pane', { dataset: { pane: key }, hidden: i !== 0 }, content));
  });
  return h('div.tabbed', nav, panes);
}
