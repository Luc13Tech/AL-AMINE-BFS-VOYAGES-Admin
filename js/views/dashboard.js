import { get } from '../api.js';
import { h, icon, money, num, date, ago, fr, badge, pageHead, LABELS } from '../ui.js';
import { state, can, go } from '../app.js';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/** Graphique en barres : réservations (barres) et encaissements (ligne) sur 12 mois. */
function chart(months) {
  const W = 720;
  const H = 260;
  const pad = { l: 44, r: 54, t: 18, b: 34 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const maxR = Math.max(4, ...months.map((m) => m.reservations));
  const maxC = Math.max(1, ...months.map((m) => m.collected));
  const step = iw / months.length;
  const bw = Math.min(34, step * 0.56);
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': 'Réservations et encaissements des 12 derniers mois' });
  for (let i = 0; i <= 4; i += 1) {
    const y = pad.t + ih - (ih * i) / 4;
    svg.append(el('line', { x1: pad.l, x2: W - pad.r, y1: y, y2: y, stroke: '#efe8d9' }));
    svg.append(el('text', { x: pad.l - 8, y: y + 4, 'text-anchor': 'end' }, String(Math.round((maxR * i) / 4))));
    const c = (maxC * i) / 4;
    svg.append(el('text', { x: W - pad.r + 8, y: y + 4 }, c >= 1e6 ? `${(c / 1e6).toFixed(c >= 1e7 ? 0 : 1)} M` : c >= 1e3 ? `${Math.round(c / 1e3)} k` : String(Math.round(c))));
  }
  const pts = [];
  months.forEach((m, i) => {
    const x = pad.l + step * i + step / 2;
    const bh = (m.reservations / maxR) * ih;
    const rect = el('rect', { x: x - bw / 2, y: pad.t + ih - bh, width: bw, height: Math.max(bh, m.reservations ? 2 : 0), rx: 5, fill: '#12503e' });
    rect.append(el('title', {}, `${m.reservations} réservation(s), ${m.travelers} pèlerin(s), ${money(m.collected)} encaissés`));
    svg.append(rect);
    const [y, mo] = m.month.split('-');
    svg.append(el('text', { x, y: H - 12, 'text-anchor': 'middle' }, `${MONTHS[Number(mo) - 1]}${mo === '01' ? ` ${y.slice(2)}` : ''}`));
    pts.push([x, pad.t + ih - (m.collected / maxC) * ih]);
  });
  svg.append(el('polyline', { points: pts.map((p) => p.join(',')).join(' '), fill: 'none', stroke: '#c4a052', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  pts.forEach(([x, y]) => svg.append(el('circle', { cx: x, cy: y, r: 3.5, fill: '#fffdf8', stroke: '#c4a052', 'stroke-width': 2 })));
  return h('div', svg, h('div.legend', h('span', h('i', { style: { background: '#12503e' } }), 'Réservations'), h('span', h('i', { style: { background: '#c4a052' } }), 'Encaissements (FCFA)')));
}

export default async function dashboard(view) {
  const { data } = await get('/dashboard');
  const k = data.kpis;
  const hello = new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir';
  view.append(
    pageHead(`${hello} ${state.me.name.split(' ')[0]}`, "Vue d'ensemble de l'activité de l'agence, calculée en temps réel.", [
      h('a.btn.btn-gold', { href: '#/reservations?nouveau=1' }, icon('plus'), 'Nouvelle réservation'),
    ]),
    h(
      'div.kpis',
      h('div.kpi.dark', h('span', 'Réservations ce mois'), h('b', num(k.reservationsMonth)), h('small', `${num(k.reservationsTotal)} au total`)),
      h('div.kpi', h('span', 'Encaissé ce mois'), h('b', money(k.collectedMonth)), h('small', `${money(k.collectedTotal)} au total`)),
      h('div.kpi', h('span', 'Reste à encaisser'), h('b', money(k.outstandingBalance)), h('small', 'soldes des dossiers en cours')),
      h('div.kpi', h('span', 'Pèlerins inscrits'), h('b', num(k.travelersTotal)), h('small', 'hors annulations')),
      h('a.kpi', { href: '#/devis', style: { color: 'inherit' } }, h('span', 'Devis à traiter'), h('b', num(k.quotesNew)), h('small', 'nouvelles demandes')),
      h('div.kpi', h('span', 'Places restantes'), h('b', num(k.seatsLeft)), h('small', `${num(k.offersOpen)} offre(s) ouverte(s)`))
    ),
    h(
      'div.grid-2',
      h(
        'div.stack',
        h('section.card', h('div.card-title', h('h2', '12 derniers mois')), chart(data.months)),
        h(
          'section.card',
          h('div.card-title', h('h2', 'Dernières réservations'), h('a', { href: '#/reservations' }, 'Tout voir')),
          data.recent.length
            ? h(
                'ul.list-rows',
                data.recent.map((r) =>
                  h(
                    'li',
                    { style: { cursor: 'pointer' }, onclick: () => go(`/reservations/${r._id}`) },
                    h('div', h('b', `${r.reference} · ${r.contact?.fullName || ''}`), h('small', `${r.snapshot?.offerTitle || ''} · ${r.travelersCount} pèlerin(s) · ${ago(r.createdAt)}`)),
                    h('div', { style: { textAlign: 'end' } }, badge(r.status, 'reservation'), h('small.num', money(r.total - (r.discount || 0))))
                  )
                )
              )
            : h('p.muted', 'Aucune réservation pour le moment.')
        )
      ),
      h(
        'div.stack',
        h(
          'section.card',
          h('div.card-title', h('h2', 'Prochains départs')),
          data.upcoming.length
            ? h(
                'ul.list-rows',
                data.upcoming.map((o) =>
                  h(
                    'li',
                    h('div', h('b', fr(o.title)), h('small', o.departureDate ? `Départ le ${date(o.departureDate, { month: 'long' })}` : 'Date à préciser')),
                    o.status === 'full' ? badge('full') : h('span.badge.tone-gold', o.seatsLeft == null ? 'Places libres' : `${num(o.seatsLeft)} place(s)`)
                  )
                )
              )
            : h('p.muted', 'Aucune offre publiée.')
        ),
        h(
          'section.card',
          h('div.card-title', h('h2', 'Dossiers par statut')),
          h(
            'ul.list-rows',
            Object.entries(LABELS.reservation).map(([key, label]) =>
              h('li', { style: { cursor: 'pointer' }, onclick: () => go(`/reservations?status=${key}`) }, h('b', label), h('span.num', num(data.byStatus[key] || 0)))
            )
          )
        ),
        can(['admin'])
          ? h(
              'section.card',
              h('div.card-title', h('h2', 'Activité récente'), h('a', { href: '#/journal' }, 'Journal')),
              data.activity.length
                ? h(
                    'ul.list-rows.activity',
                    data.activity.slice(0, 8).map((a) => h('li', h('div', h('b', a.adminName || 'Système'), h('small', [a.label, a.summary].filter(Boolean).join(' · ') || a.action)), h('small.nowrap', ago(a.createdAt))))
                  )
                : h('p.muted', 'Aucune activité.')
            )
          : null
      )
    )
  );
}
