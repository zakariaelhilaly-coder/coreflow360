# M06.3B — Assemblage des preuves PPAP

10 décembre 2026 · `feature/ppap` · [PR nº 13](https://github.com/zakariaelhilaly-coder/coreflow360/pull/13). Suite de [M06.2](M06_2_creation_ppap.md) et [M06.3A](M06_3A_profils_ppap.md).

## Périmètre et parcours

Le lot traite PPAP-01 et PPAP-02 (M), CDC p. 5 et conception V0.5 pp. 16, 24 et 37, avec les références exactes et la traçabilité de S06 et TRA-04/05. Le numéro de migration `20261213000400` est libre dans les branches distantes inspectées.

- Dans **18 éléments**, les auteurs d’un brouillon associé à un profil peuvent rechercher, sélectionner et retirer des versions exactes, sans dupliquer les documents. La recherche paginée applique la session, la permission `ppap:U`, le périmètre projet et les droits de lecture du document source. Elle propose des versions recevables et exclut celles déjà liées à la catégorie. La lecture des états nécessite `ppap:R`.
- `preuve_ppap.version_document_id` conserve l’UUID sélectionné. Le serveur distingue les catégories non applicables et les preuves manquantes, invalides, obsolètes ou invisibles pour le lecteur. Le statut invisible omet les détails documentaires et n’altère pas la complétude commune. La possibilité de retirer un lien en brouillon relève de `ppap:U` et ne donne aucun droit sur le document source.
- Les RPC utilisent les contrôles PPAP de session et de périmètre et les contrôles documentaires existants. Le serveur verrouille la version PPAP pendant les écritures, enregistre l’événement d’audit sur mutation effective et recalcule la complétude avant de répondre. Un UUID de demande rejoué ne réapplique pas la modification, même après un retrait ultérieur.
- En brouillon, une version approuvée ou publiée plus récente du même document rend l’ancienne obsolète. Une simple révision source en brouillon n’a pas cet effet. La règle ne choisit pas entre plusieurs documents distincts. Le passage à la vérification fige les états des liens et refuse toute exigence obligatoire insatisfaite. Une révision ultérieure du document source n’altère pas l’évaluation conservée. La protection documentaire générique continue à interdire la mutation des liens après soumission.

## Contrat de l’élément 7

La [PR nº 3 à 9ad6ac3](https://github.com/zakariaelhilaly-coder/coreflow360/blob/9ad6ac363bfd224ff6ddcfa32336ec3e452f763c/supabase/migrations/20261210000500_plan_surveillance.sql) stocke `version_id`, `projet_id`, `date_effet` et les preuves de qualification dans `plan_publication`. Le résolveur privé `plan_publication_applicable(p_document, p_date)` choisit une version publiée effective à la date donnée, par ordre de date d’effet puis de numéro de version. La RPC de consultation par poste résout le périmètre atelier au moment de l’appel.

Le branchement PPAP est isolé dans `coreflow_private.ppap_etat_preuve_plan`. La migration Plan reste hors de cette branche. Le dossier PPAP ne contient pas de date métier d’applicabilité figée. Il faut valider la date de référence et la manière de choisir le document Plan si plusieurs publications s’appliquent au projet, puis comparer exactement l’UUID retenu au résultat du résolveur. Le lot bloque l’ajout générique de l’élément 7 et sa complétude en brouillon lorsqu’il est obligatoire. Les dossiers soumis antérieurs et leurs liens restent consultables.

## Décisions et limites

L’obsolescence documentaire en brouillon repose sur une révision approuvée ou publiée du même document. Confirmer avec l’équipe les exceptions si un contrat exige une révision plus ancienne, et la recevabilité spécialisée par catégorie. Ce lot fournit une recherche et un assemblage par sélection de preuves existantes. Les correspondances automatiques depuis les modules, l’import de fichiers, le raccordement Plan, le PSW, le FAI, le partage client et les déclencheurs V2 restent hors de cette livraison.

## Vérifications

- PostgreSQL 17.12 jetable, catalogues Auth et Storage de test. 31 migrations et 8 suites réussies. La recette M06.3B teste les droits PPAP et source, l’isolation, le rejet des pièces invalides et N/A, le rejeu après retrait, l’audit, le blocage pour preuve obsolète, la conservation du snapshot et l’isolement de l’élément 7. Les suites M06.2, M06.3A, AMDEC, MSA et SPC passent également.
- Vitest : 72 tests réussis dans 13 fichiers, dont 30 tests de l’espace PPAP. Les parcours FR/EN utilisent des réponses RPC simulées. Oxlint, compilation TypeScript, builds Vite production et prévisualisation PPAP et `git diff --check` réussis. Les avertissements Vite de taille de bundles et de directive React subsistent.
- Aucun essai Auth/PostgREST de bout en bout ni opération Supabase distante. Le Plan a été consulté à `9ad6ac363bfd224ff6ddcfa32336ec3e452f763c` sans importer sa branche ni modifier son worktree.
