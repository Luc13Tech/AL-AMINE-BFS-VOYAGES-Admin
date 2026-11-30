import { get, patch, post, del } from '../api.js';
import { fill, h, icon, money, date, dateTime, badge, modal, toast, errorToast, confirmBox, busy, LABELS, isoDate, waLink } from '../ui.js';
import { go, isSuper } from '../app.js';

export default async function reservation(view, { id }) {
  let r = (await get(`/reservations/${id}`)).data;
  const box = h('div');
  view.append(box);

  const cur = () => r.snapshot.currency || 'FCFA';
  const apply = (data, msg) => {
    r = data;
    draw();
    if (msg) toast(msg);
  };
  const act = (fn, msg) => async (...a) => {
    try {
      const res = await fn(...a);
      if (res?.data) apply(res.data, msg || res.message);
    } catch (err) {
      errorToast(err);
    }
  };

  /* --- Paiement --- */
  const addPayment = () => {
    const amount = h('input', { id: 'p-amount', type: 'number', min: 1, value: r.balance || '' });
    const method = h('select', { id: 'p-method' }, Object.entries(LABELS.method).map(([v, l]) => h('option', { value: v }, l)));
    const paidAt = h('input', { id: 'p-date', type: 'date', value: isoDate(new Date()) });
    const ref = h('input', { id: 'p-ref', placeholder: 'ex. identifiant Wave' });
    const note = h('input', { id: 'p-note' });
    const f = (l, c) => h('div.field', h('label', { for: c.id }, l), c);
    const save = h('button.btn.btn-dark', { type: 'button' }, 'Enregistrer le paiement');
    const m = modal({
      title: 'Paiement reçu',
      size: 'sm',
      body: h('div.form-grid', f('Montant (FCFA)', amount), f('Moyen', method), f('Date', paidAt), f('Référence de transaction', ref), h('div.field.wide', h('label', { for: 'p-note' }, 'Remarque'), note)),
      actions: [h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), save],
    });
    save.onclick = busy(save, async () => {
      const n = Number(amount.value);
      if (!n || n < 1) throw new Error('Montant invalide.');
      const res = await post(`/reservations/${r._id}/payments`, { amount: Math.round(n), method: method.value, paidAt: paidAt.value || undefined, transactionRef: ref.value.trim(), note: note.value.trim() });
      m.close();
      apply(res.data, `Paiement de ${money(n, cur())} enregistré.`);
    });
  };

  /* --- Étape du dossier --- */
  const stepRow = (s) => {
    const sel = h('select', Object.entries(LABELS.step).map(([v, l]) => h('option', { value: v, selected: s.status === v }, l)));
    const d = h('input.inline-input', { type: 'date', value: isoDate(s.date), title: 'Date' });
    const note = h('input.inline-input', { value: s.note || '', placeholder: 'Message visible par le pèlerin (facultatif)', maxLength: 500 });
    const saveStep = act(() => patch(`/reservations/${r._id}/steps/${s.key}`, { status: sel.value, date: d.value || null, note: note.value.trim() }), 'Étape mise à jour.');
    sel.onchange = saveStep;
    d.onchange = saveStep;
    note.onchange = saveStep;
    const editor = h('div.step-edit', { hidden: true }, d, note);
    return h(
      'li',
      h(`span.step-dot.${s.status}`, s.status === 'done' ? icon('check') : s.status === 'blocked' ? '!' : ''),
      h(
        'div.step-main',
        h('b', s.label?.fr || s.key),
        h('small', [s.date ? date(s.date) : '', s.note].filter(Boolean).join(' · ')),
        h('button.link-btn', { type: 'button', onclick: () => (editor.hidden = !editor.hidden) }, 'Date et message'),
        editor
      ),
      sel
    );
  };

  const editContact = () => {
    const fields = {
      fullName: h('input', { value: r.contact.fullName }),
      phone: h('input', { type: 'tel', value: r.contact.phone }),
      email: h('input', { type: 'email', value: r.contact.email || '' }),
      city: h('input', { value: r.contact.city || '' }),
    };
    const count = h('input', { type: 'number', min: 1, max: 60, value: r.travelersCount });
    const discount = h('input', { type: 'number', min: 0, value: r.discount || 0 });
    const f = (l, c) => h('div.field', h('label', l), c);
    const save = h('button.btn.btn-dark', { type: 'button' }, 'Enregistrer');
    const m = modal({
      title: 'Client et montant',
      body: h(
        'div.form-grid',
        f('Nom complet', fields.fullName),
        f('Téléphone', fields.phone),
        f('E-mail', fields.email),
        f('Ville', fields.city),
        f('Nombre de pèlerins', count),
        f('Remise (FCFA)', discount),
        h('p.help.wide', `Prix unitaire au moment de la réservation : ${money(r.snapshot.unitPrice, cur())}. Le total est recalculé automatiquement.`)
      ),
      actions: [h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), save],
    });
    save.onclick = busy(save, async () => {
      const body = { contact: Object.fromEntries(Object.entries(fields).map(([k, el]) => [k, el.value.trim()])) };
      const c = Number(count.value);
      if (Number.isInteger(c) && c !== r.travelersCount) body.travelersCount = c;
      const disc = Number(discount.value) || 0;
      if (disc !== (r.discount || 0)) body.discount = disc;
      const res = await patch(`/reservations/${r._id}`, body);
      m.close();
      apply(res.data, 'Dossier mis à jour.');
    });
  };

  const editTravelers = () => {
    const rows = h('div.rep-list');
    const addRow = (t = {}) => {
      const n = h('input', { value: t.fullName || '', placeholder: 'Nom complet' });
      const p = h('input', { value: t.passportNumber || '', placeholder: 'N° de passeport' });
      const row = h('div.rep-item.compact', h('div.rep-body', h('div.form-grid', h('div.field', n), h('div.field', p))), h('div.rep-tools', h('button.icon-btn.danger', { type: 'button', onclick: () => row.remove() }, icon('trash'))));
      row.get = () => ({ fullName: n.value.trim(), passportNumber: p.value.trim() });
      rows.append(row);
    };
    (r.travelers.length ? r.travelers : Array.from({ length: r.travelersCount }, () => ({}))).forEach(addRow);
    const save = h('button.btn.btn-dark', { type: 'button' }, 'Enregistrer');
    const m = modal({
      title: 'Pèlerins du dossier',
      body: h('div', h('p.help', { style: { marginBottom: '12px' } }, 'Nom tel que sur le passeport. Ces informations restent internes à l’agence.'), rows, h('div.rep-add', { style: { marginTop: '10px' } }, h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => addRow() }, icon('plus'), 'Ajouter un pèlerin'))),
      actions: [h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), save],
    });
    save.onclick = busy(save, async () => {
      const travelers = [...rows.children].map((x) => x.get()).filter((t) => t.fullName || t.passportNumber);
      const res = await patch(`/reservations/${r._id}`, { travelers });
      m.close();
      apply(res.data, 'Pèlerins enregistrés.');
    });
  };

  const addStep = () => {
    const label = h('input', { placeholder: 'ex. Vaccin méningite', maxLength: 120 });
    const save = h('button.btn.btn-dark', { type: 'button' }, 'Ajouter');
    const m = modal({ title: 'Nouvelle étape', size: 'sm', body: h('div.field', h('label', 'Libellé (en français)'), label), actions: [h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Annuler'), save] });
    save.onclick = busy(save, async () => {
      if (!label.value.trim()) throw new Error('Libellé requis.');
      const res = await post(`/reservations/${r._id}/steps`, { label: label.value.trim() });
      m.close();
      apply(res.data, 'Étape ajoutée.');
    });
  };

  const cancel = async () => {
    const reason = h('textarea', { rows: 3, placeholder: 'Motif (facultatif)' });
    const ok = h('button.btn.btn-danger', { type: 'button' }, 'Annuler la réservation');
    const m = modal({
      title: 'Annuler la réservation',
      size: 'sm',
      body: h('div', h('p', { style: { marginBottom: '12px' } }, 'Le dossier reste consultable. Les places sont libérées.'), reason),
      actions: [h('button.btn.btn-ghost', { type: 'button', onclick: () => m.close() }, 'Retour'), ok],
    });
    ok.onclick = busy(ok, async () => {
      const res = await patch(`/reservations/${r._id}`, { status: 'cancelled', cancelReason: reason.value.trim() });
      m.close();
      apply(res.data, 'Réservation annulée.');
    });
  };

  const whatsapp = async (kind) => {
    try {
      const { data } = await get(`/reservations/${r._id}/whatsapp`);
      const url = kind === 'client' ? data.toClient : data.paymentLink;
      if (!url) throw new Error('Numéro manquant.');
      window.open(url, '_blank', 'noopener');
    } catch (err) {
      errorToast(err);
    }
  };

  function draw() {
    const net = Math.max(0, r.total - (r.discount || 0));
    const pct = net ? Math.min(100, Math.round((r.amountPaid / net) * 100)) : 0;
    const cancelled = r.status === 'cancelled';
    const notesPublic = h('textarea', { rows: 3, maxLength: 1000, placeholder: 'ex. Merci de déposer votre passeport à l’agence avant le 15.' }, r.publicNote || '');
    notesPublic.value = r.publicNote || '';
    const notesInternal = h('textarea', { rows: 4, maxLength: 5000, placeholder: 'Visible uniquement par l’équipe.' });
    notesInternal.value = r.internalNotes || '';
    const saveNotes = h('button.btn.btn-ghost.btn-sm', { type: 'button' }, 'Enregistrer les notes');
    saveNotes.onclick = busy(saveNotes, async () => {
      const res = await patch(`/reservations/${r._id}`, { publicNote: notesPublic.value.trim(), internalNotes: notesInternal.value.trim() });
      apply(res.data, 'Notes enregistrées.');
    });

    fill(box, 
      h('a.back-link', { href: '#/reservations' }, icon('up'), 'Réservations'),
      h(
        'header.page-head',
        h('div', h('div.dossier-head', h('h1.ref-big', r.reference), badge(r.status, 'reservation')), h('p.sub', `${r.snapshot.offerTitle} · ${r.snapshot.packageName} · créée le ${dateTime(r.createdAt)} (${LABELS.source[r.source] || r.source})`)),
        h(
          'div.head-actions',
          h('button.btn.btn-wa', { type: 'button', onclick: () => whatsapp('client') }, icon('whatsapp'), 'Écrire au client'),
          cancelled ? null : h('button.btn.btn-gold', { type: 'button', onclick: addPayment }, icon('money'), 'Paiement reçu')
        )
      ),
      cancelled ? h('p.warn-box', { style: { marginBottom: '18px' } }, `Réservation annulée le ${date(r.cancelledAt)}${r.cancelReason ? ` — ${r.cancelReason}` : ''}.`) : null,
      h(
        'div.grid-2',
        h(
          'div.stack',
          h(
            'section.card',
            h('div.card-title', h('h2', 'Montants')),
            h(
              'div.money-row',
              h('div', h('span', 'Total'), h('b', money(net, cur()))),
              h('div', h('span', 'Acompte demandé'), h('b', money(r.depositDue, cur()))),
              h('div', h('span', 'Payé'), h('b', money(r.amountPaid, cur()))),
              h('div.due', h('span', 'Reste à payer'), h('b', money(r.balance, cur())))
            ),
            h('div.progress', h('span', { style: { width: `${pct}%` } })),
            r.discount ? h('p.help', { style: { marginTop: '8px' } }, `Remise accordée : ${money(r.discount, cur())} (total avant remise ${money(r.total, cur())}).`) : null
          ),
          h(
            'section.card',
            h('div.card-title', h('h2', 'Paiements'), cancelled ? null : h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: addPayment }, icon('plus'), 'Ajouter')),
            r.payments.length
              ? h(
                  'ul.pay-list',
                  r.payments.map((p) =>
                    h(
                      'li',
                      h('div', h('b.num', money(p.amount, cur())), h('small', [LABELS.method[p.method] || p.method, date(p.paidAt), p.transactionRef, p.recordedByName ? `par ${p.recordedByName}` : '', p.note].filter(Boolean).join(' · '))),
                      h(
                        'button.icon-btn.danger',
                        {
                          type: 'button',
                          title: 'Supprimer ce paiement',
                          onclick: async () => {
                            if (await confirmBox(`Supprimer le paiement de ${money(p.amount, cur())} ?`, { danger: true, ok: 'Supprimer' })) act(() => del(`/reservations/${r._id}/payments/${p._id}`), 'Paiement supprimé.')();
                          },
                        },
                        icon('trash')
                      )
                    )
                  )
                )
              : h('p.muted', 'Aucun paiement enregistré. Quand le client paie (Wave, Orange Money, espèces…), cliquez sur « Paiement reçu ».'),
            r.balance > 0 && !cancelled ? h('div', { style: { marginTop: '14px' } }, h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: () => whatsapp('payment') }, icon('whatsapp'), 'Message de rappel du solde')) : null
          ),
          h(
            'section.card',
            h('div.card-title', h('h2', 'Étapes du dossier'), h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: addStep }, icon('plus'), 'Étape')),
            h('p.help', { style: { marginBottom: '6px' } }, 'Le pèlerin voit ces étapes sur la page « Suivi » du site avec sa référence et son téléphone.'),
            h('ul.steps-list', r.steps.map(stepRow))
          )
        ),
        h(
          'div.stack',
          h(
            'section.card',
            h('div.card-title', h('h2', 'Client'), h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: editContact }, icon('edit'), 'Modifier')),
            h(
              'dl.kv',
              h('dt', 'Nom'),
              h('dd', r.contact.fullName),
              h('dt', 'Téléphone'),
              h('dd', h('a', { href: `tel:${r.contact.phone}` }, r.contact.phone), ' · ', h('a', { href: waLink(r.contact.phone), target: '_blank', rel: 'noopener' }, 'WhatsApp')),
              r.contact.email ? [h('dt', 'E-mail'), h('dd', h('a', { href: `mailto:${r.contact.email}` }, r.contact.email))] : null,
              r.contact.city ? [h('dt', 'Ville'), h('dd', r.contact.city)] : null,
              h('dt', 'Pèlerins'),
              h('dd', String(r.travelersCount)),
              h('dt', 'Langue'),
              h('dd', { fr: 'Français', en: 'Anglais', ar: 'Arabe' }[r.lang] || r.lang),
              r.snapshot.departureDate ? [h('dt', 'Départ'), h('dd', date(r.snapshot.departureDate, { month: 'long' }))] : null
            ),
            r.message ? h('p.note-box', { style: { marginTop: '14px' } }, h('b', 'Message du client : '), r.message) : null
          ),
          h(
            'section.card',
            h('div.card-title', h('h2', 'Pèlerins'), h('button.btn.btn-ghost.btn-sm', { type: 'button', onclick: editTravelers }, icon('edit'), 'Saisir')),
            r.travelers.length
              ? h('ul.list-rows', r.travelers.map((t, i) => h('li', h('div', h('b', `${i + 1}. ${t.fullName || '—'}`), h('small', t.passportNumber ? `Passeport ${t.passportNumber}` : 'Passeport non saisi')))))
              : h('p.muted', 'Noms et passeports non encore saisis.')
          ),
          h(
            'section.card',
            h('div.card-title', h('h2', 'Notes')),
            h('div.form-grid', h('div.field.wide', h('label', 'Message affiché au pèlerin (suivi)'), notesPublic), h('div.field.wide', h('label', 'Notes internes'), notesInternal)),
            h('div', { style: { marginTop: '12px' } }, saveNotes)
          ),
          h(
            'section.card',
            h('div.card-title', h('h2', 'Actions')),
            h(
              'div.head-actions',
              cancelled
                ? h('button.btn.btn-ghost', { type: 'button', onclick: act(() => patch(`/reservations/${r._id}`, { status: 'reopen' }), 'Réservation réouverte.') }, 'Rouvrir le dossier')
                : h('button.btn.btn-danger-ghost', { type: 'button', onclick: cancel }, 'Annuler la réservation'),
              isSuper()
                ? h(
                    'button.btn.btn-danger-ghost',
                    {
                      type: 'button',
                      onclick: async () => {
                        if (!(await confirmBox(`Supprimer définitivement le dossier ${r.reference} ? Cette action est irréversible.`, { danger: true, ok: 'Supprimer' }))) return;
                        try {
                          await del(`/reservations/${r._id}`);
                          toast('Dossier supprimé.');
                          go('/reservations');
                        } catch (err) {
                          errorToast(err);
                        }
                      },
                    },
                    icon('trash'),
                    'Supprimer'
                  )
                : null
            )
          )
        )
      )
    );
  }
  draw();
}
