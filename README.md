# AL AMINE BFS VOYAGES — espace de gestion

Application d'administration de l'agence (gestion.alaminebfsservices.com), séparée
du site public. Elle utilise l'API `https://api.alaminebfsservices.com`
(dépôt `AL-AMINE-BFS-VOYAGES-Backend`).

Aucune dépendance, aucune étape de construction : des fichiers HTML, CSS et
JavaScript (modules) servis tels quels par Vercel.

## Ce qu'on y fait

| Partie | Rôles |
| --- | --- |
| Tableau de bord (chiffres réels, 12 derniers mois, prochains départs) | tous |
| Réservations : liste, filtres, export Excel, saisie manuelle, paiements reçus (Wave, Orange Money, espèces…), étapes du dossier visibles par le pèlerin, pèlerins et passeports, annulation, WhatsApp | tous |
| Demandes de devis : statut, notes, réponse WhatsApp, export Excel | tous |
| Offres Oumra & Hajj (packages, prix, places, programme, inclus, photos et vidéos), services, événements, témoignages, FAQ, équipe | administrateur |
| Photos & vidéos : envoi direct vers Cloudinary (jusqu'à 100 Mo par fichier), galeries des pages Photos et Vidéos | administrateur |
| Textes des pages, en français, anglais et arabe | administrateur |
| Réglages : **numéro WhatsApp**, messages préremplis, coordonnées, acompte, chiffres clés, mentions légales | administrateur |
| Mise à jour du site, journal des actions | administrateur |
| Comptes de l'équipe, reprise de l'ancien site | super-administrateur |

Chaque formulaire accepte une ou plusieurs photos, ou une ou plusieurs vidéos
(envoi depuis l'appareil, choix dans la médiathèque ou lien).

Chaque enregistrement d'un contenu met le site public à jour automatiquement
environ une minute plus tard (voir `VERCEL_DEPLOY_HOOK` dans le backend).

## Mise en ligne (Vercel)

1. Vercel → Add New → Project → importer ce dépôt. Framework : « Other »,
   aucune commande de construction (tout est déjà dans `vercel.json`).
2. Settings → Domains → ajouter `gestion.alaminebfsservices.com`, puis chez LWS
   un enregistrement CNAME `gestion` → `cname.vercel-dns.com`.
3. Sur Render, la variable `CORS_ORIGINS` du backend doit contenir
   `https://gestion.alaminebfsservices.com`.

## Essai en local

```bash
python3 -m http.server 8090
# l'API est alors cherchée sur http://localhost:10000
# ou : http://localhost:8090/?api=https://api.alaminebfsservices.com
```

## Sécurité

- Connexion par e-mail et mot de passe ; compte bloqué 15 minutes après 5 échecs.
- Session de 12 heures (cookie sécurisé + jeton gardé le temps de l'onglet).
- Pages non indexées par les moteurs de recherche, politique de sécurité du
  contenu stricte (`vercel.json`).
- Chaque action est enregistrée dans le journal.
