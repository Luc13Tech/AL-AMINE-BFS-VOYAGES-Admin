/* Mise à jour du site public et reprise du contenu de l'ancien site. */
import { get, post } from '../api.js';
import { fill, h, icon, dateTime, ago, pageHead, toast, busy } from '../ui.js';
import { isSuper } from '../app.js';

export default async function system(view) {
  const siteBox = h('div');
  const importBox = h('div');
  let timer = null;

  async function drawSite() {
    const { data } = await get('/system/site');
    const btn = h('button.btn.btn-gold', { type: 'button', disabled: !data.configured }, icon('refresh'), 'Mettre le site à jour maintenant');
    btn.onclick = busy(btn, async () => {
      const res = await post('/system/site/rebuild');
      toast(res.message);
      drawSite();
    });
    fill(siteBox, 
      data.configured
        ? h(
            'div',
            h('p.ok-box', 'La mise à jour automatique est active : chaque modification d’un contenu met le site à jour environ une minute après la dernière modification.'),
            h(
              'dl.kv',
              { style: { marginTop: '16px' } },
              h('dt', 'Dernière mise à jour'),
              h('dd', data.lastTriggeredAt ? `${dateTime(data.lastTriggeredAt)} (${ago(data.lastTriggeredAt)})` : 'aucune depuis le dernier redémarrage du serveur'),
              data.pending ? [h('dt', 'Prochaine'), h('dd', `${dateTime(data.scheduledFor)} — ${data.reasons.join(', ')}`)] : null,
              data.lastError ? [h('dt', 'Erreur'), h('dd', { style: { color: 'var(--bad)' } }, data.lastError)] : null
            )
          )
        : h(
            'p.warn-box',
            'Mise à jour automatique non configurée. Dans Vercel (projet du site) : Settings → Git → Deploy Hooks → créez un hook sur la branche main, puis ajoutez son adresse sur Render dans la variable VERCEL_DEPLOY_HOOK.'
          ),
      h('div', { style: { marginTop: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap' } }, btn, h('a.btn.btn-ghost', { href: data.site || 'https://www.alaminebfsservices.com', target: '_blank', rel: 'noopener' }, icon('external'), 'Ouvrir le site')),
      h('p.help', { style: { marginTop: '10px' } }, 'Une mise à jour prend 1 à 2 minutes. Pensez à actualiser la page du site ensuite.')
    );
  }

  async function drawImport() {
    clearTimeout(timer);
    const { data } = await get('/system/import-legacy');
    const btn = h('button.btn.btn-dark', { type: 'button', disabled: data.running }, icon('download'), data.running ? 'Import en cours…' : 'Importer le contenu du site actuel');
    btn.onclick = busy(btn, async () => {
      const res = await post('/system/import-legacy');
      toast(res.message);
      drawImport();
    });
    const r = data.report;
    fill(importBox, 
      h('p.help', 'Reprend les textes (en français, anglais et arabe), offres, services, FAQ, photos et vidéos de l’ancien site. Rien n’est effacé ni remplacé : relancer l’import ne crée pas de doublon.'),
      !data.cloudinary ? h('p.warn-box', { style: { marginTop: '12px' } }, 'Cloudinary n’est pas configuré sur Render : les photos et vidéos resteront liées aux fichiers du site au lieu d’être copiées sur Cloudinary.') : null,
      data.running ? h('p.note-box', { style: { marginTop: '12px' } }, h('span.spin', { style: { display: 'inline-block', verticalAlign: 'middle', marginInlineEnd: '10px', width: '16px', height: '16px' } }), data.step || 'En cours…') : null,
      data.error ? h('p.warn-box', { style: { marginTop: '12px' } }, `Échec : ${data.error}`) : null,
      r
        ? h(
            'div.ok-box',
            { style: { marginTop: '12px' } },
            `Dernier import le ${dateTime(data.finishedAt)} (${r.mode}) : ${r.created.length} élément(s) créé(s), ${r.skipped.length} déjà présent(s)${r.missing.length ? `, ${r.missing.length} fichier(s) introuvable(s)` : ''}.`
          )
        : null,
      h('div', { style: { marginTop: '16px' } }, btn)
    );
    if (data.running) timer = setTimeout(() => document.body.contains(importBox) && drawImport().catch(() => {}), 4000);
  }

  view.append(
    pageHead('Mise à jour du site', 'Le site public est reconstruit à partir de ce que vous enregistrez ici.'),
    h('section.card', h('div.card-title', h('h2', 'Site public')), siteBox),
    isSuper() ? h('section.card', h('div.card-title', h('h2', 'Reprise de l’ancien site')), importBox) : null
  );
  await drawSite();
  if (isSuper()) await drawImport();
}
