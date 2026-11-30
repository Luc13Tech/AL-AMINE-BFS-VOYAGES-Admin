/* Mon compte : informations et changement de mot de passe. */
import { patch, setToken } from '../api.js';
import { h, dateTime, pageHead, toast, busy, LABELS } from '../ui.js';
import { state } from '../app.js';

export default async function account(view) {
  const me = state.me;
  const current = h('input', { type: 'password', autocomplete: 'current-password', id: 'pw-cur' });
  const next = h('input', { type: 'password', autocomplete: 'new-password', id: 'pw-new', minLength: 10 });
  const again = h('input', { type: 'password', autocomplete: 'new-password', id: 'pw-again' });
  const save = h('button.btn.btn-dark', { type: 'submit' }, 'Changer le mot de passe');
  const form = h(
    'form.form-grid',
    {
      onsubmit: (e) => {
        e.preventDefault();
        submit();
      },
    },
    h('div.field.wide', h('label', { for: 'pw-cur' }, 'Mot de passe actuel'), current),
    h('div.field', h('label', { for: 'pw-new' }, 'Nouveau mot de passe'), next, h('p.help', 'Au moins 10 caractères, avec des lettres et au moins un chiffre.')),
    h('div.field', h('label', { for: 'pw-again' }, 'Confirmer'), again),
    h('div.wide', save)
  );
  const submit = busy(save, async () => {
    if (next.value !== again.value) throw new Error('Les deux mots de passe ne correspondent pas.');
    const res = await patch('/auth/password', { currentPassword: current.value, newPassword: next.value });
    if (res.data?.token) setToken(res.data.token);
    form.reset();
    toast('Mot de passe modifié.');
  });
  view.append(
    pageHead('Mon compte'),
    h(
      'div.grid-2',
      h('section.card', h('div.card-title', h('h2', 'Mot de passe')), form),
      h(
        'section.card',
        h('div.card-title', h('h2', 'Informations')),
        h('dl.kv', h('dt', 'Nom'), h('dd', me.name), h('dt', 'E-mail'), h('dd', me.email), h('dt', 'Rôle'), h('dd', LABELS.role[me.role] || me.role), h('dt', 'Connexion'), h('dd', dateTime(me.lastLoginAt)))
      )
    )
  );
}
