# Candidat Q-NEXUS — Livraison de recette

Candidat fonctionnel `integration/mission-013@c1d7bcafd4745cc4d1c3957fb04c8f2c81ad0d0b`. La branche de livraison reprend le code, les migrations et la configuration Vercel de Malak à l’identique. M06.13 couvre 41 migrations, quatre suites SQL, TypeScript, build et 19 entrées directes Vercel simulées. Les 43 tests PPAP ciblés de M06.9 sont réutilisés pour le frontend inchangé. [Recette M06.13](propositions/malak/M06_13_ppap_vercel.md)

## Précontrôle du delta

Les 29 fichiers SQL historiques sont identiques par chemin et empreinte Git. Les migrations suivantes sont les seules additions, toutes postérieures au Plan. La migration PPAP finale vérifie les codes client et le motif de rejet. Le déclencheur de refus du circuit client reste en vigueur tant que le mandat et le canal officiels sont à décider.

| Ordre | Migrations additionnelles |
| --- | --- |
| 1 | `20261211000100_apqp_integration.sql` |
| 2 | `20261212000100_quality_intelligence.sql` |
| 3 | `20261213000100_mobile_spc_projection.sql` |
| 4 | `20261213000200_ppap_creation.sql` |
| 5 | `20261213000300_ppap_profils_client.sql` |
| 6 | `20261213000400_ppap_preuves.sql` |
| 7 | `20261213000500_ppap_psw.sql` |
| 8 | `20261213000600_ppap_fai.sql` |
| 9 | `20261213000700_ppap_partage_client.sql` |
| 10 | `20261213000800_ppap_element7_plan.sql` |
| 11 | `20261213000900_ppap_codes_decision_client.sql` |
| 12 | `20261213001000_ppap_responsable_habilite.sql` |

Les sauvegardes 013.1 précèdent les migrations Plan et les nouvelles écritures Auth, Plan et SPC de recette. Elles restent une preuve historique. Prévoir une sauvegarde 29 versions avec un créneau exclusif `q-nexus-test`, après les dernières écritures à couvrir. Avant chaque opération, contrôler la liaison à `vhctztszenvqumicitxm` et confirmer le périmètre avec l’équipe. Le worktree de livraison local est lié à cette cible.

1. Lier le worktree uniquement à `vhctztszenvqumicitxm` après confirmation du créneau. Utiliser `precontrole-013-candidat.ps1 -Phase Backup` avec les outils PostgreSQL, le certificat CA et le Session Pooler déjà validés, dans un nouveau dossier privé vide. Le script vérifie l’identité du lot par rapport au candidat, les 29 versions et la cible, puis archive schémas, données et rôles et inventorie Storage.
2. Copier Storage via l’accès autorisé et vérifier son inventaire actuel avec `check-0131-storage.ps1`. Pour les objets dont taille et ETag n’ont pas changé, réutiliser les binaires vérifiés après rapprochement avec le nouvel inventaire. Copier séparément les objets nouveaux ou modifiés. Vérifier la restauration de la nouvelle archive sur le moteur Docker local avec `check-013-candidat-restore.ps1`. Les reçus et fichiers restent hors Git.
3. Exécuter ensuite `precontrole-013-candidat.ps1 -Phase DryRun` dans le même créneau ou après revalidation de la couverture de la sauvegarde. Le script impose `--dry-run`, valide les 29 versions exactes, les reçus, le code de sortie et les 12 fichiers attendus dans l’ordre. Arrêter si la cible, le contenu SQL, l’historique ou les additions diffèrent. Présenter le SHA, les preuves de sauvegarde et les douze fichiers du dry-run dans une seule demande d’autorisation d’application. Les fusions nécessitent leur propre autorisation.

`start-013-final-preflight.ps1` enchaîne ces trois étapes avec une seule saisie masquée. Il réutilise les copies Storage 013.1 lorsque le nouvel inventaire a la même empreinte et que les copies passent tous les contrôles. Si Storage a changé, conserver la nouvelle sauvegarde et reprendre à la vérification des objets à jour.

### Résultat du 11 décembre 2026

Les trois reçus privés du nouveau lot concordent avec `q-nexus-test`. Les empreintes de l’archive, des rôles, de l’inventaire et des neuf fichiers Storage ont été recalculées. La restauration Docker a vérifié les 29 versions historiques, 121 jeux de données, 16 rôles, 76 politiques RLS et neuf métadonnées Storage. Le dry-run local confirmé par Zakaria a réussi avec validation du code de sortie et du JSON. Le script n’accepte que les douze fichiers du tableau dans cet ordre, sans ajout de rôles ni de données de seed.

`apply-013-final.ps1` a été exécuté dans le terminal local après autorisation. Zakaria a communiqué `Target=vhctztszenvqumicitxm`, `HistoryVerified=True`, `HistoryCount=41` et `Phase=VerifyApplied`. Aya a confirmé directement dans Supabase les 41 versions et les douze derniers identifiants. La phase d’application est clôturée.

Une seule session Qualité Atlas a ensuite obtenu HTTP 200 sur les lectures APQP, AMDEC, Plan, MSA, SPC et PPAP. Le contrôle couvre la présence des points d’entrée et les droits de lecture pour cet acteur. Il reste à vérifier les parcours depuis le déploiement intégré.

## Web et moteur MSA

Préparer sur le projet existant `https://q-nexus-recette.vercel.app` un aperçu du SHA de la branche de livraison. Contrôler l’origine, la racine Vite, les variables publiques existantes de `q-nexus-test`, le fallback SPA et les routes Auth. Vérifier la connexion, l’administration, le Plan, le type JavaScript de `/qnexus-sw.js` et un asset référencé avant tout changement d’alias. Les modules dépendant des 12 migrations doivent attendre leur autorisation et leur application avant la recette Cloud complète. Garder le déploiement actuel disponible pour retour. Coordonner le SHA et la promotion avec Malak.

Point de déploiement préparé après activation des 41 versions : `83f1bc772f33ad1fa33a958e71b8f85b83f0af25` sur le projet Vercel existant. Créer un aperçu sur ce commit, vérifier les routes et les ressources statiques, puis confirmer la connexion et les six écrans depuis une session Qualité. Vérifier les redirections Auth sur l’origine de recette déjà autorisée. Conserver le déploiement précédent pour un retour par alias. Le smoke test PostgREST confirme les six lectures Cloud indépendamment de la mise en ligne de ce SHA.

Le moteur Python et les fonctions Edge sont identiques au worktree Plan vérifié. Réutiliser le contrat `/v1/analyze`, Python 3.12 et les dépendances verrouillées. Choisir avec l’équipe un hôte permanent, superviser le service local derrière un proxy HTTPS et conserver `MSA_ENGINE_URL` et `MSA_ENGINE_TOKEN` côté serveur. La validation passe par une étude fictive Auth → Edge → Python. [Moteur MSA](../backend/msa-python/README.md)

## Recette finale coordonnée

- Zakaria prépare les sept identités Atlas avec le parcours d’administration Q-NEXUS. Aya relève les résultats Auth/PostgREST R01–R06, les états et refus. Les sessions restent distinctes.
- La bascule entre deux postes de R06 exige un second poste Atlas. Le parcours `apqp_referentiel` est maintenant appliqué et vérifie `comptes:G` au niveau du site. La création ou réutilisation de `TOUR-0132-R06` attend la session administrateur Atlas. Le script R06 s’est arrêté avant toute modification en l’absence du poste.
- Avec Malak, suivre la chaîne APQP → AMDEC → Plan → MSA → SPC → PPAP du rapport M06.7. Utiliser la preuve SQL existante, puis valider en Cloud les frontières Auth, les références de révision, la qualification et le domaine, la publication et l’élément 7. Isoler les décisions métier PPAP sur mandat, signature et décision client. [Chaîne intégrée](propositions/malak/M06_7_recette_finale_integree.md)
