import { get, post, publicGet, query, download } from '../api.js';
import { fill, h, icon, money, num, date, badge, pageHead, pager, empty, loader, debounce, modal, toast, errorToast, LABELS, isoDate } from '../ui.js';
import { go } from '../app.js';

let offersCache = null;
async function publicOffers() {
  if (!offersCache) offersCache = (await publicGet('/offers?lang=fr&limit=100')).data;
  return offersCache;
}

/** Saisie d'une réservation reçue par téléphone, WhatsApp ou à l'agence. */
export async function newReservation() {
  let offers = [];
  try {
    offers = await publicOffers();
  } catch (err) {
    errorToast(err);
    return;
  }
  if (!offers.length) {
    toast('Aucune offre publiée : publiez d’abord une offre.', 'err');
    return;
  }
  const offerSel = h('select', { id: 'nr-offer' }, offers.map((o) => h('option', { value: o._id }, `${o.title}${o.status === 'full' ? ' (complet)' : ''}`)));
  const pkgSel = h('select', { id: 'nr-pkg' });
  const count = h('input', { id: 'nr-count', type: 'number', min: 1, max: 60, value: 1 });
  const name = h('input', { id: 'nr-name', required: true, autocomplete: 'off' });
  const phone = h('input', { id: 'nr-phone', type: 'tel', required: true, placeholder: '+221 77 000 00 00' });
  const email = h('input', { id: 'nr-email', type: 'email' });
  const source = h('select', { id: 'nr-src' }, ['agence', 'telephone', 'whatsapp'].map((s) => h('option', { value: s }, LABELS.source[s])));
  const discount = h('input', { id: 'nr-disc', type: 'number', min: 0, value: 0 });
  const message = h('textarea', { id: 'nr-msg', rows: 2 });
  const ignore = h('input', { type: 'checkbox', id: 'nr-ignore' });
  const total = h('b.num', '—');
  const fillPkgs = () => {
    const o = offers.find((x) => x._id === offerSel.value);
    fill(pkgSel, 
      ...(o?.packages || [])
        .filter((p) => p.active !== false)
        .map((p) => h('option', { value: p._id }, `${p.name} — ${money(p.price, o.currency || 'FCFA')}${p.seatsLeft != null ? ` · ${p.soldOut ? 'complet' : `${p.seatsLeft} place(s)`}` : ''}`))
    );
    calc();
  };
  const calc = () => {
    const o = offers.find((x) => x._id === offerSel.value);
    const p = o?.packages?.find((x) => x._id === pkgSel.value);
    const t = p ? p.price * Math.max(1, Number(count.value) || 1) - (Number(discount.value) || 0) : 0;
    total.textContent = p ? money(Math.max(0, t)) : '—';
  };
  offerSel.onchange = fillPkgs;
  pkgSel.onchange = calc;
  count.oninput = calc;
  discount.oninput = calc;
  fillPkgs();
  const f = (label, ctrl, wide) => h(`div.field${wide ? '.wide' : ''}`, h('label', { for: ctrl.id }, label), ctrl);
  const save = h('button.btn.btn-dark', { type: 'button' }, 'Créer la réservation');
  const m = modal({
    title: 'Nouvelle réservation',
    body: h(
      'div.form-grid',
      f('Offre', offerSel, true),
      f('Package', pkgSel),
      f('Nombre de pèlerins', count),
      f('Nom complet *', name),
      f('Téléphone *', phone),
      f('E-mail', email),
      f('Reçue par', source),
      f('Remise (FCFA)', discount),
      h('div.field', h('label', 'Total'), total),
      f('Message / remarques', message, true),
      h('div.field.wide', h('label.switch', { for: 'nr-ignore' }, ignore, h('span.slider'), h('span', 'Accepter même si les places affichées sont épuisées')))
    ),
    actions: [h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), save],
  });
  save.onclick = async () => {
    if (!name.value.trim() || !phone.value.trim()) {
      (name.value.trim() ? phone : name).focus();
      toast('Nom et téléphone obligatoires.', 'err');
      return;
    }
    save.disabled = true;
    try {
      const res = await post('/reservations', {
        offerId: offerSel.value,
        packageId: pkgSel.value,
        travelersCount: Number(count.value) || 1,
        fullName: name.value.trim(),
        phone: phone.value.trim(),
        email: email.value.trim(),
        message: message.value.trim(),
        source: source.value,
        discount: Number(discount.value) || 0,
        ignoreSeats: ignore.checked,
        lang: 'fr',
      });
      offersCache = null;
      m.close();
      toast(`Réservation ${res.data.reference} créée.`);
      go(`/reservations/${res.data._id}`);
    } catch (err) {
      errorToast(err);
      save.disabled = false;
    }
  };
}

export default async function reservations(view, { query: qp }) {
  const st = { status: qp.get('status') || '', q: qp.get('q') || '', offer: '', from: '', to: '', page: 1 };
  const tableBox = h('div');
  const totalsBox = h('div.totals');
  const search = h('input', { type: 'search', placeholder: 'Référence, nom, téléphone…', value: st.q });
  const status = h('select', h('option', { value: '' }, 'Tous les statuts'), Object.entries(LABELS.reservation).map(([v, l]) => h('option', { value: v, selected: st.status === v }, l)));
  const offer = h('select', h('option', { value: '' }, 'Toutes les offres'));
  const from = h('input', { type: 'date', title: 'Du' });
  const to = h('input', { type: 'date', title: 'Au' });
  publicOffers()
    .then((list) => list.forEach((o) => offer.append(h('option', { value: o._id }, o.title))))
    .catch(() => {});

  const load = async () => {
    fill(tableBox, loader());
    const params = { status: st.status, q: st.q, offer: st.offer, from: st.from, to: st.to, page: st.page, limit: 30 };
    try {
      const res = await get(`/reservations${query(params)}`);
      const t = res.totals;
      fill(totalsBox, 
        h('span', h('b', num(res.total)), ' dossier(s)'),
        t ? h('span', 'Montant : ', h('b', money(t.total))) : null,
        t ? h('span', 'Encaissé : ', h('b', money(t.paid))) : null,
        t ? h('span', 'Reste : ', h('b', money(t.balance))) : null,
        t ? h('span', h('b', num(t.travelers)), ' pèlerin(s)') : null
      );
      if (!res.data.length) {
        fill(tableBox, empty(st.q || st.status || st.offer ? 'Aucun dossier ne correspond à ces filtres.' : 'Aucune réservation pour le moment.'));
        return;
      }
      fill(tableBox, 
        h(
          'div.table-wrap.cards-sm',
          h(
            'table',
            h('thead', h('tr', ['Référence', 'Client', 'Offre', 'Pèlerins', 'Total', 'Payé', 'Statut', 'Date'].map((c) => h('th', c)))),
            h(
              'tbody',
              res.data.map((r) =>
                h(
                  'tr.clickable',
                  { onclick: () => go(`/reservations/${r._id}`) },
                  h('td.first', h('a.cell-main', { href: `#/reservations/${r._id}` }, r.reference), h('span.cell-sub', LABELS.source[r.source] || '')),
                  h('td', h('span.cell-main', r.contact.fullName), h('span.cell-sub', r.contact.phone)),
                  h('td.hide-sm', h('span.cell-main', r.snapshot.offerTitle), h('span.cell-sub', r.snapshot.packageName)),
                  h('td.num', { dataset: { label: 'Pèlerins' } }, r.travelersCount),
                  h('td.num', { dataset: { label: 'Total' } }, money(r.total - (r.discount || 0), r.snapshot.currency)),
                  h('td.num', { dataset: { label: 'Payé' } }, money(r.amountPaid, r.snapshot.currency)),
                  h('td.side-cell', badge(r.status, 'reservation')),
                  h('td.hide-sm.nowrap', date(r.createdAt))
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
  };
  const reload = () => ((st.page = 1), load());
  search.addEventListener('input', debounce(() => ((st.q = search.value.trim()), reload()), 350));
  status.onchange = () => ((st.status = status.value), reload());
  offer.onchange = () => ((st.offer = offer.value), reload());
  from.onchange = () => ((st.from = from.value), reload());
  to.onchange = () => ((st.to = to.value), reload());

  const exportBtn = h(
    'button.btn.btn-ghost',
    {
      type: 'button',
      onclick: async () => {
        try {
          await download(`/reservations/export.csv${query({ status: st.status, q: st.q, offer: st.offer, from: st.from, to: st.to })}`, `reservations-${isoDate(new Date())}.csv`);
        } catch (err) {
          errorToast(err);
        }
      },
    },
    icon('download'),
    'Export Excel'
  );
  view.append(
    pageHead('Réservations', 'Les réservations du site arrivent ici automatiquement. Enregistrez les paiements reçus et suivez chaque dossier.', [
      exportBtn,
      h('button.btn.btn-gold', { type: 'button', onclick: newReservation }, icon('plus'), 'Nouvelle réservation'),
    ]),
    h('div.toolbar', h('div.search', icon('search'), search), status, offer, from, to),
    totalsBox,
    tableBox
  );
  await load();
  if (qp.get('nouveau')) {
    history.replaceState(null, '', '#/reservations');
    newReservation();
  }
}
