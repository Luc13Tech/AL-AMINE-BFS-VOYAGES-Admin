/* Espace de gestion AL AMINE BFS VOYAGES : connexion, navigation, routes. */
import { api, ensureApi, get, post, setToken } from './api.js';
import { h, icon, clear, LABELS, errorToast, toast } from './ui.js';

const ROLES_CONTENT = ['admin'];
const ROLES_TEAM = ['admin', 'conseiller'];

/** Menu : [chemin, libellé, icône, rôles autorisés (le super-administrateur voit tout)] */
const NAV = [
  ['Suivi', [
    ['/', 'Tableau de bord', 'dashboard', ROLES_TEAM],
    ['/reservations', 'Réservations', 'booking', ROLES_TEAM],
    ['/devis', 'Demandes de devis', 'quote', ROLES_TEAM],
  ]],
  ['Contenus du site', [
    ['/offres', 'Offres Oumra & Hajj', 'offer', ROLES_CONTENT],
    ['/services', 'Services', 'service', ROLES_CONTENT],
    ['/evenements', 'Événements', 'event', ROLES_CONTENT],
    ['/medias', 'Photos & vidéos', 'media', ROLES_CONTENT],
    ['/pages', 'Textes des pages', 'page', ROLES_CONTENT],
    ['/temoignages', 'Témoignages', 'testimonial', ROLES_CONTENT],
    ['/faq', 'Questions fréquentes', 'faq', ROLES_CONTENT],
    ['/equipe', 'Équipe', 'team', ROLES_CONTENT],
  ]],
  ['Administration', [
    ['/reglages', 'Réglages & WhatsApp', 'settings', ROLES_CONTENT],
    ['/site', 'Mise à jour du site', 'site', ROLES_CONTENT],
    ['/comptes', "Comptes de l'équipe", 'users', []],
    ['/journal', 'Journal des actions', 'audit', ROLES_CONTENT],
  ]],
];

/** Routes : motif → [module, rôles] */
const ROUTES = [
  [/^\/$/, () => import('./views/dashboard.js'), ROLES_TEAM],
  [/^\/reservations\/?$/, () => import('./views/reservations.js'), ROLES_TEAM],
  [/^\/reservations\/(?<id>[a-f0-9]{24})$/, () => import('./views/reservation.js'), ROLES_TEAM],
  [/^\/devis\/?$/, () => import('./views/quotes.js'), ROLES_TEAM],
  [/^\/(?<kind>offres|services|evenements|temoignages|faq|equipe)\/?$/, () => import('./views/content.js'), ROLES_CONTENT],
  [/^\/(?<kind>offres|services|evenements|temoignages|faq|equipe)\/(?<id>nouveau|[a-f0-9]{24})$/, () => import('./views/content.js'), ROLES_CONTENT],
  [/^\/medias\/?$/, () => import('./views/medias.js'), ROLES_CONTENT],
  [/^\/pages\/?$/, () => import('./views/pages.js'), ROLES_CONTENT],
  [/^\/pages\/(?<slug>[a-z0-9-]+)$/, () => import('./views/pages.js'), ROLES_CONTENT],
  [/^\/reglages\/?$/, () => import('./views/settings.js'), ROLES_CONTENT],
  [/^\/site\/?$/, () => import('./views/system.js'), ROLES_CONTENT],
  [/^\/comptes\/?$/, () => import('./views/users.js'), []],
  [/^\/journal\/?$/, () => import('./views/audit.js'), ROLES_CONTENT],
  [/^\/compte\/?$/, () => import('./views/account.js'), ROLES_TEAM],
];

export const state = { me: null, dirty: false };

export const can = (roles) => state.me && (state.me.role === 'superadmin' || roles.includes(state.me.role));
export const isSuper = () => state.me?.role === 'superadmin';
export const go = (path) => {
  if (location.hash.slice(1) === path) render();
  else location.hash = path;
};
/** Signale des modifications non enregistrées (alerte avant de quitter la page). */
export const setDirty = (v) => {
  state.dirty = v;
};

const app = document.getElementById('app');
let main;
let navEl;

/* ---------- Connexion ---------- */
function loginView(message) {
  setToken('');
  state.me = null;
  const email = h('input', { type: 'email', id: 'email', autocomplete: 'username', required: true });
  const password = h('input', { type: 'password', id: 'password', autocomplete: 'current-password', required: true });
  const err = h('p.login-err', { role: 'alert' }, message || '');
  const btn = h('button.btn.btn-gold.btn-block', { type: 'submit' }, 'Se connecter');
  const show = h('button.link-btn', { type: 'button', onclick: () => (password.type = password.type === 'password' ? 'text' : 'password') }, 'Afficher');
  const form = h(
    'form.login-card',
    {
      onsubmit: async (e) => {
        e.preventDefault();
        err.textContent = '';
        btn.disabled = true;
        btn.textContent = 'Connexion…';
        try {
          const res = await post('/auth/login', { email: email.value.trim(), password: password.value });
          setToken(res.data.token);
          state.me = res.data.admin;
          shell();
          render();
        } catch (e2) {
          err.textContent = e2.message;
          btn.disabled = false;
          btn.textContent = 'Se connecter';
        }
      },
    },
    h('img.login-logo', { src: '/img/logo.jpg', alt: '', width: 84, height: 84 }),
    h('p.kicker', 'Espace de gestion'),
    h('h1', 'AL AMINE BFS VOYAGES'),
    h('div.field', h('label', { for: 'email' }, 'Adresse e-mail'), email),
    h('div.field', h('div.label-row', h('label', { for: 'password' }, 'Mot de passe'), show), password),
    err,
    btn,
    h('p.login-foot', 'Accès réservé à l’équipe de l’agence.')
  );
  clear(app).className = 'login';
  app.append(h('div.login-bg'), form);
  email.focus();
}

/* ---------- Structure : menu latéral, barre du haut ---------- */
function shell() {
  const me = state.me;
  navEl = h('nav.side-nav', { 'aria-label': 'Menu principal' });
  for (const [group, items] of NAV) {
    const visible = items.filter(([, , , roles]) => can(roles));
    if (!visible.length) continue;
    navEl.append(
      h('p.nav-group', group),
      h(
        'ul',
        visible.map(([path, label, ic]) => h('li', h('a', { href: `#${path}`, dataset: { path } }, icon(ic), h('span', label))))
      )
    );
  }
  const closeNav = () => document.body.classList.remove('nav-open');
  navEl.addEventListener('click', (e) => e.target.closest('a') && closeNav());
  const side = h(
    'aside.side',
    h('a.side-brand', { href: '#/' }, h('img', { src: '/img/logo.jpg', alt: '', width: 42, height: 42 }), h('span', h('b', 'AL AMINE BFS'), h('small', 'Gestion'))),
    navEl,
    h(
      'div.side-foot',
      h('a.side-site', { href: 'https://www.alaminebfsservices.com', target: '_blank', rel: 'noopener' }, icon('external'), 'Voir le site')
    )
  );
  const top = h(
    'header.topbar',
    h('button.icon-btn.burger', { type: 'button', 'aria-label': 'Menu', onclick: () => document.body.classList.toggle('nav-open') }, icon('menu')),
    h('div.top-title'),
    h(
      'div.top-user',
      h('a.user-chip', { href: '#/compte', title: 'Mon compte' }, h('span.avatar', (me.name || '?').trim().charAt(0).toUpperCase()), h('span.user-txt', h('b', me.name), h('small', LABELS.role[me.role] || me.role))),
      h('button.icon-btn', { type: 'button', title: 'Se déconnecter', 'aria-label': 'Se déconnecter', onclick: logout }, icon('logout'))
    )
  );
  main = h('main.main', { id: 'main', tabIndex: -1 });
  clear(app).className = 'shell';
  app.append(side, h('div.side-back', { onclick: closeNav }), h('div.content', top, main));
}

async function logout() {
  try {
    await post('/auth/logout');
  } catch {
    /* déjà déconnecté */
  }
  setToken('');
  location.hash = '/';
  loginView();
}

/* ---------- Routeur ---------- */
let seq = 0;
async function render() {
  if (!state.me) return;
  const [rawPath, qstr = ''] = (location.hash.slice(1) || '/').split('?');
  const path = rawPath || '/';
  const n = (seq += 1);
  navEl.querySelectorAll('a').forEach((a) => {
    const p = a.dataset.path;
    const active = p === '/' ? path === '/' : path === p || path.startsWith(`${p}/`);
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const route = ROUTES.find(([rx]) => rx.test(path));
  if (!route) {
    clear(main).append(h('div.empty', h('p', 'Page introuvable.'), h('a.btn.btn-dark', { href: '#/' }, 'Retour au tableau de bord')));
    return;
  }
  const [rx, load, roles] = route;
  if (!can(roles)) {
    clear(main).append(h('div.empty', h('p', 'Votre rôle ne donne pas accès à cette partie.'), h('a.btn.btn-dark', { href: '#/' }, 'Retour')));
    return;
  }
  const params = { ...(path.match(rx).groups || {}), query: new URLSearchParams(qstr) };
  clear(main).append(h('div.loader', h('span.spin'), h('span', 'Chargement…')));
  try {
    const mod = await load();
    if (n !== seq) return;
    const view = h('div.view');
    await mod.default(view, params);
    if (n !== seq) return;
    clear(main).append(view);
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    const title = view.querySelector('h1');
    document.title = `${title ? title.textContent : 'Gestion'} · AL AMINE BFS VOYAGES`;
    document.querySelector('.top-title').textContent = title ? title.textContent : '';
  } catch (err) {
    if (n !== seq) return;
    console.error(err);
    clear(main).append(h('div.empty', h('p', err.message || 'Erreur de chargement.'), h('button.btn.btn-dark', { type: 'button', onclick: render }, 'Réessayer')));
  }
}

let lastHash = location.hash;
let reverting = false;
window.addEventListener('hashchange', () => {
  if (reverting) {
    reverting = false;
    return;
  }
  if (state.dirty && !window.confirm('Des modifications ne sont pas enregistrées. Quitter quand même ?')) {
    reverting = true;
    location.hash = lastHash;
    return;
  }
  state.dirty = false;
  lastHash = location.hash;
  render();
});
window.addEventListener('beforeunload', (e) => {
  if (state.dirty) {
    e.preventDefault();
    e.returnValue = '';
  }
});

api.onUnauthorized = (message) => {
  if (state.me) {
    toast(message || 'Session expirée, veuillez vous reconnecter.', 'err');
    state.dirty = false;
    loginView(message);
  }
};

export { render };

/* ---------- Démarrage ---------- */
(async function start() {
  const slow = setTimeout(() => {
    const p = app.querySelector('.boot p');
    if (p) p.textContent = 'Réveil du serveur… (jusqu’à une minute)';
  }, 2500);
  const ok = await ensureApi();
  clearTimeout(slow);
  if (!ok) {
    clear(app).className = 'boot';
    app.append(
      h(
        'div.boot-in',
        h('img', { src: '/img/logo.jpg', alt: '', width: 72, height: 72 }),
        h('p', 'Le serveur ne répond pas pour le moment.'),
        h('button.btn.btn-dark', { type: 'button', onclick: () => location.reload() }, 'Réessayer')
      )
    );
    return;
  }
  try {
    const res = await get('/auth/me');
    state.me = res.data;
    shell();
    render();
  } catch (err) {
    if (err.status && err.status !== 401) errorToast(err);
    loginView();
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
