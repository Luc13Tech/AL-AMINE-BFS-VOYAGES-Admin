/* Comptes de l'équipe (super-administrateur). */
import { get, post, patch, del } from '../api.js';
import { h, icon, ago, badge, pageHead, modal, toast, errorToast, confirmBox, busy, LABELS } from '../ui.js';
import { state, render } from '../app.js';

const ROLE_HELP = {
  conseiller: 'Tableau de bord, réservations et demandes de devis.',
  admin: 'En plus : tous les contenus du site, photos et vidéos, réglages, journal.',
  superadmin: 'Tout, y compris les comptes de l’équipe et la suppression définitive des dossiers.',
};

function showPassword(name, password) {
  modal({
    title: 'Mot de passe provisoire',
    size: 'sm',
    body: h(
      'div',
      h('p', { style: { marginBottom: '12px' } }, `Transmettez ce mot de passe à ${name}. Il ne sera plus affiché. La personne pourra le changer dans « Mon compte ».`),
      h('p.secret', password)
    ),
    actions: [h('button.btn.btn-dark', { type: 'button', onclick: () => navigator.clipboard?.writeText(password).then(() => toast('Copié.')) }, icon('copy'), 'Copier')],
  });
}

function userForm(u, onDone) {
  const isNew = !u;
  const self = u && u._id === state.me._id;
  const name = h('input', { value: u?.name || '', required: true });
  const email = h('input', { type: 'email', value: u?.email || '', required: true, readOnly: !isNew });
  const role = h('select', { disabled: self }, Object.entries(LABELS.role).map(([v, l]) => h('option', { value: v, selected: (u?.role || 'conseiller') === v }, l)));
  const help = h('p.help', ROLE_HELP[role.value]);
  role.onchange = () => (help.textContent = ROLE_HELP[role.value]);
  const active = h('input', { type: 'checkbox', id: 'u-active', checked: u ? u.active !== false : true, disabled: self });
  const save = h('button.btn.btn-dark', { type: 'button' }, isNew ? 'Créer le compte' : 'Enregistrer');
  const f = (l, c, extra) => h('div.field.wide', h('label', l), c, extra || null);
  const m = modal({
    title: isNew ? 'Nouveau compte' : u.name,
    size: 'sm',
    body: h(
      'div.form-grid',
      f('Nom', name),
      f('E-mail', email),
      f('Rôle', role, help),
      h('div.field.wide', h('label.switch', { for: 'u-active' }, active, h('span.slider'), h('span', 'Compte actif'))),
      self ? h('p.help.wide', 'Vous ne pouvez pas changer votre propre rôle ni désactiver votre compte.') : null
    ),
    actions: [
      !isNew && !self
        ? h(
            'button.btn.btn-ghost',
            {
              type: 'button',
              onclick: async () => {
                if (!(await confirmBox(`Créer un nouveau mot de passe provisoire pour ${u.name} ?`, { ok: 'Réinitialiser' }))) return;
                try {
                  const res = await patch(`/users/${u._id}`, { resetPassword: true });
                  m.close();
                  showPassword(u.name, res.temporaryPassword);
                } catch (err) {
                  errorToast(err);
                }
              },
            },
            'Nouveau mot de passe'
          )
        : null,
      save,
    ],
  });
  save.onclick = busy(save, async () => {
    if (!name.value.trim() || !email.value.trim()) throw new Error('Nom et e-mail obligatoires.');
    if (isNew) {
      const res = await post('/users', { name: name.value.trim(), email: email.value.trim(), role: role.value, active: active.checked });
      m.close();
      showPassword(res.data.name, res.temporaryPassword);
    } else {
      await patch(`/users/${u._id}`, { name: name.value.trim(), ...(self ? {} : { role: role.value, active: active.checked }) });
      m.close();
      toast('Compte mis à jour.');
    }
    onDone();
  });
}

export default async function users(view) {
  const { data } = await get('/users');
  const reload = () => render();
  view.append(
    pageHead("Comptes de l'équipe", 'Chaque membre a son propre accès. Toutes les actions sont enregistrées dans le journal.', [
      h('button.btn.btn-gold', { type: 'button', onclick: () => userForm(null, reload) }, icon('plus'), 'Nouveau compte'),
    ]),
    h(
      'div.table-wrap.cards-sm',
      h(
        'table',
        h('thead', h('tr', ['Nom', 'Rôle', 'Dernière connexion', 'État', ''].map((c) => h('th', c)))),
        h(
          'tbody',
          data.map((u) =>
            h(
              'tr.clickable',
              { onclick: (e) => !e.target.closest('button') && userForm(u, reload) },
              h('td.first', h('span.cell-main', u.name, u._id === state.me._id ? ' (vous)' : ''), h('span.cell-sub', u.email)),
              h('td', { dataset: { label: 'Rôle' } }, LABELS.role[u.role] || u.role),
              h('td.hide-sm', u.lastLoginAt ? ago(u.lastLoginAt) : 'jamais'),
              h('td.side-cell', u.active === false ? badge('archived') : h('span.badge.tone-ok', 'Actif')),
              h(
                'td.actions',
                u._id === state.me._id
                  ? null
                  : h(
                      'button.icon-btn.danger',
                      {
                        type: 'button',
                        title: 'Supprimer',
                        onclick: async () => {
                          if (!(await confirmBox(`Supprimer le compte de ${u.name} ? Préférez la désactivation pour garder l’historique.`, { danger: true, ok: 'Supprimer' }))) return;
                          try {
                            await del(`/users/${u._id}`);
                            toast('Compte supprimé.');
                            reload();
                          } catch (err) {
                            errorToast(err);
                          }
                        },
                      },
                      icon('trash')
                    )
              )
            )
          )
        )
      )
    )
  );
}
