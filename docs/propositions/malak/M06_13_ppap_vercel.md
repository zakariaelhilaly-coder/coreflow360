# M06.13 · Candidat Vercel et responsable PPAP

Base métier `d86acf4fc5eba62faef4f64ddc5479e04a9f64ba`, branche `integration/mission-013`. Aya indique que Vercel et l’authentification réelle sont opérationnels sur l’origine de recette. M06.13 a été préparée et vérifiée localement.

## Hébergement

`vercel.json` correspond au blob `52a93b42504a497a4c9133c1b8b08fee438fdadc` de `test/mission-013-1` au commit `2158af939c7b9778f326c167e69e8e6459faace5`. Ce fichier seul est repris. Il sélectionne Vite, `npm run build`, `dist/` et la réécriture SPA sur `/index.html`. La recette locale modélise la priorité documentée des fichiers existants. Avec le fallback global, une ressource absente peut recevoir du HTML. Après publication autorisée, contrôler `/espace/plan`, `/espace/ppap`, `/reinitialiser`, le type JavaScript de `/qnexus-sw.js` et un asset réellement référencé. Garder les trois fichiers locaux M06.11 dans le worktree, hors du candidat Vercel. [Vite sur Vercel](https://vercel.com/docs/frameworks/frontend/vite) · [Priorité des fichiers](https://vercel.com/docs/project-configuration/vercel-json)

## PPAP et migration

**Nouvelle migration unique** `20261213001000_ppap_responsable_habilite.sql`, après `20261213000900_ppap_codes_decision_client.sql`. Le candidat contient **41 migrations**, soit **12 à comparer** au relevé de 29 d’Aya si celui-ci est toujours identique. Aya doit confirmer l’historique exact avant toute application.

- La RPC `ppap_responsable_modifier` valide une session active, `ppap:R`, une affectation directe de chef au projet et une habilitation privée nominative pour ce dossier. Le titulaire doit avoir `ppap:U` dans le projet. Le chef ne peut pas s’auto-désigner. Le motif, l’acteur et les changements effectifs sont journalisés. La révocation retire immédiatement le mandat Plan actif sans toucher aux preuves figées. Le profil client, le type Plan et le processus proviennent du contexte approuvé enregistré pour le dossier. La désignation ne réécrit pas le contexte d’un mandat existant.
- Le registre part vide et son provisionnement est fermé aux rôles applicatifs. Aya doit confirmer l’autorité qui enregistre ou retire une habilitation, son canal et les preuves de gouvernance. Le parcours livré est serveur. Il n’y a pas d’écran d’administration du registre.
- **PSW et élément 18.** Les approbations internes restent séparées de la signature. Le stockage privé versionné existe, mais il manque le contrat de mandat du représentant fournisseur et la preuve vérifiable associant la pièce signée à l’instantané exact du PSW. Aya doit confirmer l’autorité, le format accepté, qui vérifie la pièce et comment l’identifiant de version, son empreinte et le résultat de vérification sont figés avant l’envoi. La publication officielle et la satisfaction de l’élément 18 par signature requise restent fermées.
- **Décision client.** Les codes Approved, Interim Approval et Rejected ainsi que le motif de rejet sont conservés. L’insertion officielle reste fermée jusqu’à validation de l’émetteur du mandat, de la liaison entre représentant et soumission exacte, de la révocation et du canal Auth client. Les dispositions contractuelles de l’approbation intérimaire restent à préciser.

## Vérifications

- PostgreSQL 17.12 jetable avec les **41 migrations** et les données fictives. Quatre suites réussies. La première enchaîne Plan, M06.6B, M06.7 et M06.13 dans une transaction. Elle couvre Safe Launch, habilitation absente, droit `ppap:U` seul, auto-attribution, projet et dossier, révocation, audit et conservation de la version historique. Les trois autres suites vérifient le PSW interne et les refus de publication et d’élément 18, le partage et le refus de décision officielle, puis les codes de décision.
- TypeScript et build Vite standard réussis. Contrôle HTTP local des règles Vercel sur **19 entrées directes**, le service worker et **17 ressources de précache**. Le moteur de routage Vercel en ligne, Auth/PostgREST réels et Android restent hors de cette exécution. Le frontend est inchangé depuis M06.9 et les résultats Vitest ciblés de ce lot sont réutilisés.

## R07–R10 après confirmation d’Aya

| Cas | Exécution et preuve à conserver |
| --- | --- |
| R07 | Ouvrir V1 au poste autorisé, couper, acquitter et rouvrir. Vérifier un seul rappel au premier plan, fraîcheur et isolation entre comptes, poste et projet. Relever heures et contexte. |
| R08 | Couper Wi-Fi et données avant de relancer l’application fermée. Comparer session valide, expirée, autre compte et déconnexion. Consigner le blocage actuel de la lecture privée à froid dû à la revalidation réseau. |
| R09 | Une session garde V1 hors ligne. L’autre publie V2. Interrompre puis reprendre la reconnexion. Vérifier V2 courante, V1 historique, retrait de poste, révocation et disparition de l’accès côté client. |
| R10 | Identifier APK, appareil et WebView. Rejouer en FR/EN, relever lisibilité, reprise et rappels. Consigner séparément l’application ouverte et fermée. |

### Soutenance AX-01

Avec un projet synthétique disponible sur l’unique origine Vercel de recette, partir du Command Center. Suivre la révision APQP CC-01, l’opération de tournage et le contrôle PFMEA, la publication du Plan V1 à TOUR-1, la qualification et l’étalonnage du moyen MIC-01, le sous-groupe SPC puis la preuve PPAP 7 à la date de production. Montrer que V2 devient courante et que la preuve PPAP historique conserve l’UUID V1. Présenter ensuite le statut interne du PSW et les portes d’arrêt officielles sans produire de signature ni de décision fictive.

Si l’environnement connecté manque, reprendre l’aperçu Command Center, le Plan M05.10 et la preuve SQL de la chaîne exacte. Les aperçus utilisent des fixtures séparées. La procédure de lancement et les preuves existantes sont dans [M06.7](M06_7_recette_finale_integree.md). Compter **20 à 30 min** pour la répétition locale et **60 à 90 min** pour R07–R10 après confirmation des sessions, du jeu AX-01 et de l’appareil. Les circuits PPAP officiels attendent les arbitrages d’Aya.
