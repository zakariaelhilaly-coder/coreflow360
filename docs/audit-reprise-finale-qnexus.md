# Audit de reprise finale Q-NEXUS

11 décembre 2026. Périmètre de cette intervention limité à la lecture, au fetch et à la publication du rapport. Worktree d’audit isolé sur D:, créé à partir de `test/mission-013-candidat@10dcc8c`. Les worktrees métier et la soutenance restent disponibles.

## Références et récupération

| Référence | SHA vérifié | Usage |
| --- | --- | --- |
| `integration/mission-013` | `c1d7bca` | Source métier intégrée de Malak. |
| `test/mission-013-candidat` | `10dcc8c` | Base de reprise. Le code, les migrations, Python et Vercel sont identiques au déploiement `83f1bc7`. |
| `test/mission-013-1` | `33bbafd` | Recettes Cloud, scripts Auth, bilan R06 et option Render. Reprendre les fichiers utiles sans intégrer cette branche entière, dont la base SQL reste à 29 migrations. |
| `test/soutenance-013` | `27f777d` | Lanceur Windows, PostgreSQL natif, AX-01 et aperçu hors connexion. Garder ce profil de soutenance séparé du déploiement de production. |
| `develop` | `54e935b` | Base Git commune. La présence de fonctionnalités dans le candidat ou sur Vercel ne constitue pas une fusion dans develop. |

Les têtes publiées Plan `2002f11`, PPAP `c24b3ac`, APQP `f6f17c6`, Intelligence `b85c7ee`, Command Center `3ed8fe1` et Mobile `3a40311` sont toutes ancêtres de la base d’audit. Les PR #3, #8, #10, #11, #12 et #13 sont toujours ouvertes. #8, #10, #11 et #12 sont en brouillon.

- Le commit de sauvegarde PPAP M06.6B `d86fef1` est déjà dans l’ascendance, via `44561c3`. Le rapport M06.7 confirme les quinze fichiers repris. Le travail inclut l’élément 7 fondé sur le Plan publié applicable. [M06.7](propositions/malak/M06_7_recette_finale_integree.md)
- Après cette composition, `f9a3972` a documenté la recette intégrée. `d86acf4` a ajouté les codes de décision client, la migration `20261213000900_ppap_codes_decision_client.sql` et le rafraîchissement des accès Plan dans `src/features/ppap/ppap-plan-evidence.tsx`, avec tests. `c1d7bca` a ajouté la migration `20261213001000_ppap_responsable_habilite.sql`, le test `docs/propositions/malak/M06_13_responsable_ppap_test.sql`, le rapport et `vercel.json`. Les quatre suites SQL sur 41 migrations et les preuves Vite, TypeScript et Vercel simulées sont réutilisables. [M06.13](propositions/malak/M06_13_ppap_vercel.md)
- Le seul ref distant sous `backup/*` est `backup/malak-msa@807d3ec`. Il contient une première implémentation MSA TypeScript, des fixtures et `supabase/functions/msa-calculer`. Il ne fait pas partie de l’ascendance. Le candidat utilise le moteur Python et `analyser-msa`. Conserver la sauvegarde comme référence de comparaison, sans réintroduire ses anciens services. [Sauvegarde MSA](https://github.com/zakariaelhilaly-coder/coreflow360/tree/807d3ec3127da3a5890679d96defa7143130eab0)
- M06.13 indique trois fichiers locaux M06.11 conservés hors candidat. Aucun commit ni fichier M06.11 n’a été identifié dans les références examinées. Il faut récupérer ces fichiers depuis le poste de Malak, avec leur diff et leurs empreintes, avant de conclure à leur contenu ou à leur utilité. Aucun travail non publié n’a été écrasé.

## Terminé

| Acquis | Preuve conservée |
| --- | --- |
| Cloud recette | 41 fichiers SQL contrôlés et identiques à `83f1bc7`. Registre Cloud confirmé par le contrôle appliqué et Aya. Sept utilisateurs Auth et six lectures Cloud vérifiées dans les rapports. |
| Plan R06 | V1 visible au premier poste avant la date d’effet, V2 au second après, retrait de V1 et projection sans doublon. |
| Web Vercel | Statut GitHub Vercel réussi pour `83f1bc7`, promotion signalée par Zakaria, route Plan et assets HTTP 200. Les en-têtes publics précédemment vérifiés ne donnent pas le SHA attaché à l’alias. |
| Soutenance | Huit écrans rendus sans trafic HTTP externe, PostgreSQL local 41 migrations, AX-01 SQL et calcul MSA Python local. Le Plan utilise la base fictive. Les autres écrans utilisent leurs propres fixtures. |
| APK de référence | Le fichier local de la branche Mobile est disponible hors Git, 5 366 924 octets, SHA-256 `4eecb29c4d53617f44847f346299da4a36dd0e9453cbaf06ac86db561755db4d`, identique au rapport M012. La correspondance avec l’APK intégré compilé par Malak reste à établir. Conserver les deux preuves séparées. |

[Activation et R01–R06](https://github.com/zakariaelhilaly-coder/coreflow360/blob/33bbafd3f7a32ccb5ee7d9ba07fb89bacc77da96/docs/mission-013-2-activation-plan.md) · [Soutenance](https://github.com/zakariaelhilaly-coder/coreflow360/blob/27f777d8d3c9be7df18d89af3a0fc2e32c894d3e/docs/mission-013-soutenance-locale.md) · [Mobile M012](mission-012-mobile-offline.md)

## Partiel et manquant

| Lot | État, blocage et fichiers concernés |
| --- | --- |
| MSA Python sur Vercel Functions | **Partiel.** Moteur et tests dans `backend/msa-python/{msa.py,server.py,requirements.txt,test_msa.py,test_server.py}`. La config Render sur la branche de recette reste en pause. Aucun point d’entrée Python `api/` ni preuve de calcul sur Vercel dans le candidat. Réutiliser la logique et ses protections, contrôler taille du paquet et démarrage à froid en aperçu. `supabase/functions/analyser-msa/index.ts` reconstruit l’URL à partir de la racine `/v1/analyze` et impose 15 s. Une simple URL vers un chemin `/api/...` ne fonctionne pas sans routage explicite ou adaptation autorisée. Vérifier la route avec le fallback SPA dans `vercel.json`, le Bearer, le refus 401 et le calcul Auth → Edge → Python suivi d’une écriture d’analyse. Les fonctions Python prennent en charge 3.12, avec limite standard de 500 MB décompressés. [Runtime Vercel](https://vercel.com/docs/functions/runtimes/python) · [Guide MSA existant](https://github.com/zakariaelhilaly-coder/coreflow360/blob/33bbafd3f7a32ccb5ee7d9ba07fb89bacc77da96/docs/mission-013-moteur-msa-permanent.md) |
| PPAP 1 · Responsable et élément 7 | **Partiel.** `20261213000800_ppap_element7_plan.sql`, `20261213001000_ppap_responsable_habilite.sql` et `ppap-plan-evidence.tsx` couvrent la preuve figée et la désignation serveur auditée. Le registre privé est livré vide. Désigner l’autorité, le canal et la preuve de provisionnement/révocation, puis vérifier la désignation réelle. Garder le refus sans mandat et l’interdiction d’auto-désignation. |
| PPAP 2 · PSW et élément 18 | **Partiel.** `20261213000500_ppap_psw.sql` et `src/features/ppap/ppap-psw-service.ts` couvrent le workflow interne. Valider le mandat fournisseur, le format accepté et la vérification de la pièce signée, liée à la version exacte et à son SHA-256. La signature requise et l’envoi officiel restent fermés. |
| PPAP 3 · Décision client | **Partiel.** `20261213000700_ppap_partage_client.sql`, `20261213000900_ppap_codes_decision_client.sql` et `src/features/ppap/ppap-delivery-service.ts` couvrent le partage et le vocabulaire. Valider mandat, représentant Auth, version de soumission, révocation et champs d’approbation intérimaire avant d’ouvrir l’écriture officielle. Le FAI existant est conservé, hors des trois clôtures demandées. [Décisions Malak–Aya](propositions/malak/M013_decisions_coordination_aya.md) |
| R01–R05 | **Partiel.** R01 provenance, rejeu, écriture périmée et PFMEA inconnue vérifiés. Restent course simultanée et variantes manquante/ambiguë/brouillon/hors projet. R02 quatre types, critères, séparation, publication, immuabilité, refus motivé et révision vérifiés. Consolider la reprise des réglages inchangés si exigée en Cloud. R03 échéance d’étalonnage prouvée. Reste une étude MSA applicable et les états négatifs datés, réétalonnage et preuve historique. R04 refus anonyme et hors projet, projection opérateur et révocation prouvés. Reste suspension pendant une session et frontières non couvertes. R05 domaines vide/incompatible refusés à l’activation, domaine conforme accepté. Reste la confirmation de mesure incompatible et le cas historique. Reprendre `scripts/check-0132-sessions.ps1` de la branche de recette et les assertions M05.2/M05.8A. |
| R07–R10 | **Partiel.** Réutiliser les preuves locales M05/M06 et la compilation APK disponible. Restent l’APK intégré identifiable par SHA et manifeste, le parcours sur appareil, les sessions d’essai, R07 cache/rappel, R08 démarrage à froid, R09 reconnexion V2 et retrait d’accès, R10 parcours FR/EN et arrière-plan. M06.13 documente la revalidation réseau qui bloque actuellement la lecture privée à froid. Attester l’écart et décider du périmètre avant toute correction. |
| AX-01 bout en bout | **Partiel.** Chaîne SQL exacte démontrée en M06.7 et reprise localement. Le relevé Atlas côté Cloud et R06 existent. Il manque une preuve connectée unique reliant révision APQP, PFMEA, Plan V1/V2, étude MSA applicable, mesure SPC et élément 7, avec conservation de V1 dans PPAP. Utiliser les références privées existantes et les sessions Atlas. [Fiche AX-01](https://github.com/zakariaelhilaly-coder/coreflow360/blob/33bbafd3f7a32ccb5ee7d9ba07fb89bacc77da96/docs/mission-013-ax01.md) |
| CDC et livraison | **Manquant pour le candidat final.** Rapprocher les exigences M/S/V2 du CDC et les séquences S01–S07 de V0.5 de preuves au SHA final. Réutiliser `docs/AUDIT_INITIAL_V05.md`, `docs/CONFORMITE_MLD_V05.md` et `docs/propositions/zakaria/M04_PPAP_matrice_elements.md`. Documenter les arbitrages, l’APK exact et les contrôles finaux. |

## Ordre d’exécution proposé

1. Verrouiller la base `10dcc8c` et récupérer les fichiers M06.11 et l’APK intégré de Malak en lecture seule. Comparer contre `c1d7bca` et n’intégrer que les écarts utiles et validés. Identifier les trois autorités PPAP pendant cette récupération.
2. Préparer l’adaptateur Python Vercel dans le worktree isolé et réutiliser les tests statistiques. Vérifier le routage et les temps d’exécution, puis demander une autorisation séparée avant l’aperçu Cloud et les éventuels secrets Edge.
3. Clore les trois circuits PPAP dans l’ordre habilitation/élément 7, PSW/élément 18, décision client. Conserver les portes d’arrêt tant que chaque décision métier ou test manque.
4. Exécuter la recette résiduelle R01–R05 avec les sept sessions, puis AX-01 connecté. Utiliser V1/V2 et l’APK exact pour R07–R10 avec l’appareil identifié. R06 et les 41 migrations ne sont pas à rejouer sans changement.
5. Mettre à jour la matrice CDC/V0.5 et vérifier une seule fois la version de livraison au SHA exact. Préparer séparément la décision de fusion et celle de déploiement. Cet audit n’effectue aucune des deux.

Contrôles de cette intervention. Références, ascendance, delta produit, 41 blobs SQL et empreinte de l’APK M012 vérifiés. Recettes produit reprises des rapports. Aucun nouveau test Cloud, changement de configuration, reset Docker, merge ou déploiement.
