import { get, patch, del, query, download } from '../api.js';
import { fill, h, icon, date, dateTime, badge, pageHead, pager, empty, loader, debounce, modal, toast, errorToast, confirmBox, busy, LABELS, isoDate, waLink } from '../ui.js';
import { isSuper, can } from '../app.js';

const TYPES = { oumra: 'Oumra', hajj: 'Hajj', billet: "Billet d'avion", visa: 'Visa', ziarra: 'Ziarra', hotel: 'Hôtel', groupe: 'Groupe', autre: 'Autre' };

export default async function quotes(view) {
  const st = { status: '', q: '', page: 1 };
  const tableBox = h('div');
  const search = h('input', { type: 'search', placeholder: 'Nom, téléphone, référence…' });
  const status = h('select', h('option', { value: '' }, 'Tous les statuts'), Object.entries(LABELS.quote).map(([v, l]) => h('option', { value: v }, l)));

  const open = (q) => {
    const sel = h('select', Object.entries(LABELS.quote).map(([v, l]) => h('option', { value: v, selected: q.status === v }, l)));
    const notes = h('textarea', { rows: 4, placeholder: 'Notes internes (prix proposé, suite donnée…)' });
    notes.value = q.internalNotes || '';
    const save = h('button.btn.btn-dark', { type: 'button' }, 'Enregistrer');
    const text = `Assalamou alaykoum ${q.fullName},\nMerci pour votre demande ${q.reference || ''} (${q.subjectLabel || TYPES[q.type] || q.type}).`;
    const m = modal({
      title: `Demande ${q.reference || ''}`,
      body: h(
        'div',
        h(
          'dl.kv',
          h('dt', 'Reçue le'),
          h('dd', dateTime(q.createdAt)),
          h('dt', 'Objet'),
          h('dd', q.subjectLabel || TYPES[q.type] || q.type),
          h('dt', 'Client'),
          h('dd', q.fullName),
          h('dt', 'Téléphone'),
          h('dd', h('a', { href: `tel:${q.phone}` }, q.phone)),
          q.email ? [h('dt', 'E-mail'), h('dd', h('a', { href: `mailto:${q.email}` }, q.email))] : null,
          h('dt', 'Personnes'),
          h('dd', String(q.travelers || 1)),
          q.period ? [h('dt', 'Période'), h('dd', q.period)] : null,
          h('dt', 'Langue'),
          h('dd', { fr: 'Français', en: 'Anglais', ar: 'Arabe' }[q.lang] || q.lang)
        ),
        q.message ? h('p.note-box', { style: { margin: '14px 0' } }, q.message) : null,
        h('div.form-grid', { style: { marginTop: '14px' } }, h('div.field', h('label', 'Statut'), sel), h('div.field.wide', h('label', 'Notes internes'), notes))
      ),
      actions: [
        isSuper()
          ? h(
              'button.btn.btn-danger-ghost',
              {
                type: 'button',
                onclick: async () => {
                  if (!(await confirmBox('Supprimer définitivement cette demande ?', { danger: true, ok: 'Supprimer' }))) return;
                  try {
                    await del(`/quotes/${q._id}`);
                    m.close();
                    toast('Demande supprimée.');
                    load();
                  } catch (err) {
                    errorToast(err);
                  }
                },
              },
              icon('trash')
            )
          : null,
        h('a.btn.btn-wa', { href: waLink(q.phone, text), target: '_blank', rel: 'noopener' }, icon('whatsapp'), 'Répondre'),
        save,
      ],
    });
    save.onclick = busy(save, async () => {
      await patch(`/quotes/${q._id}`, { status: sel.value, internalNotes: notes.value.trim() });
      m.close();
      toast('Demande mise à jour.');
      load();
    });
  };

  async function load() {
    fill(tableBox, loader());
    try {
      const res = await get(`/quotes${query({ status: st.status, q: st.q, page: st.page, limit: 30 })}`);
      if (!res.data.length) {
        fill(tableBox, empty('Aucune demande de devis.'));
        return;
      }
      fill(tableBox, 
        h(
          'div.table-wrap.cards-sm',
          h(
            'table',
            h('thead', h('tr', ['Référence', 'Client', 'Objet', 'Personnes', 'Statut', 'Reçue'].map((c) => h('th', c)))),
            h(
              'tbody',
              res.data.map((q) =>
                h(
                  'tr.clickable',
                  { onclick: () => open(q) },
                  h('td.first', h('span.cell-main', q.reference || '—')),
                  h('td', h('span.cell-main', q.fullName), h('span.cell-sub', q.phone)),
                  h('td', { dataset: { label: 'Objet' } }, q.subjectLabel || TYPES[q.type] || q.type),
                  h('td.num.hide-sm', q.travelers || 1),
                  h('td.side-cell', badge(q.status, 'quote')),
                  h('td.nowrap', { dataset: { label: 'Reçue' } }, date(q.createdAt))
                )
              )
            )
          )
        ),
        pager(res.page, res.pages, (p) => ((st.page = p), load())) || ''
      );
    } catch (err) {
      fill(tableBox, empty(err.message));
    }
  }
  search.addEventListener('input', debounce(() => ((st.q = search.value.trim()), (st.page = 1), load()), 350));
  status.onchange = () => ((st.status = status.value), (st.page = 1), load());
  view.append(
    pageHead('Demandes de devis', 'Demandes envoyées depuis le site (contact, services). Répondez sur WhatsApp puis changez le statut.', [
      can(['admin', 'conseiller'])
        ? h(
            'button.btn.btn-ghost',
            {
              type: 'button',
              onclick: () => download(`/quotes/export.csv${query({ status: st.status, q: st.q })}`, `devis-${isoDate(new Date())}.csv`).catch(errorToast),
            },
            icon('download'),
            'Export Excel'
          )
        : null,
    ].filter(Boolean)),
    h('div.toolbar', h('div.search', icon('search'), search), status),
    tableBox
  );
  await load();
}
