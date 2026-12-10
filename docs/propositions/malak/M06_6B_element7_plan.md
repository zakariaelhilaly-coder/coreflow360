# M06.6B — Preuve Plan de surveillance dans l’élément 7 PPAP

10 décembre 2026 · PPAP-01/02, PDS-02/05 et TRA-04/05 · travail local en attente de publication. [Décisions Malak–Aya](M013_decisions_coordination_aya.md) · [Contrats M06.6A](M06_6A_preparation_integration.md)

## Contrat et limites

- `20261213000800_ppap_element7_plan.sql` ajoute deux tables privées. `ppap_mandat_plan` rattache une désignation à un dossier et à un processus, avec RLS et audit. Aucun rôle applicatif ne peut inscrire cette désignation. L’acteur doit être désigné, avoir les droits PPAP requis et rester dans un périmètre actif. Le canal de désignation et de révocation doit être convenu avant usage métier.
- La date est saisie avec heure et décalage UTC explicites. Le serveur stocke l’instant en `timestamptz` et garde le décalage saisi. Le projet détermine entreprise, site et produit. Le serveur contrôle que les opérations de la publication appartiennent au processus du dossier. Les publications à périmètre mixte ou sans ligne exploitable sont refusées.
- Le type attendu est Production. Une exception documentée est liée à l’UUID exact du profil client associé. Le premier essai Safe Launch attendait à tort un verdict valide sous le type par défaut. La recette couvre maintenant le refus, puis l’acceptation avec l’exigence Safe Launch du profil synthétique.
- L’interface FR/EN exige le choix du document. La lecture retourne le verdict et l’UUID applicable sous les droits documentaires existants. L’association envoie cet UUID attendu. Le serveur réutilise `coreflow_private.plan_publication_applicable(document, instant)` et refuse un UUID différent. Les sources invisibles ne fournissent aucune métadonnée de publication. Sans résolveur Plan, l’élément 7 reste bloquant lorsqu’il est obligatoire.
- L’association garde le lien standard `preuve_ppap.version_document_id` et la provenance Plan. À la soumission, le serveur reprend le verrou du document utilisé par la publication Plan et revérifie l’UUID. Le snapshot fige le document, la version, l’heure métier, le décalage, le processus, la date d’effet et les références de publication. La lecture historique conserve l’état soumis. Toute correction de ce contenu passe par une nouvelle version PPAP.

Les autres décisions sont consignées pour les missions suivantes. Les contrôles existants du PSW, de l’élément 18, du FAI provisoire et de la décision client restent en vigueur.

## Composition vérifiée

| Référence | SHA de la composition locale |
| --- | --- |
| develop | `54e935b7eade1cfbad88798fde566cbdd6cb7717` |
| Plan #3 | `9ad6ac363bfd224ff6ddcfa32336ec3e452f763c` |
| APQP #8 | `f6f17c6018d6810aedefcbc4eff57ace154b0c82` |
| Digital Thread #10 | `b85c7ee27e0a74d97129f9e38dd817d56b767cd3` |
| Command Center #11 | `3ed8fe11a4794ba8a851e5a4239619fc78de9b6d` |
| Mobile #12 | `3a40311e57745f9309e7e693040a2025fb6505e9` |
| PPAP #13 | `c24b3ac16ef0bc36f259922b77be94fcb86e0d1e` |
| Worktree `integration/mission-013` | `8447942e207ef2fac1b30f42513207fdf9edec2c`, avec les changements M06.6B superposés pour les tests locaux |

Les fusions locales antérieures ont conservé l’historique des fichiers de suivi. Les conflits d’interface ont été résolus en raccordant la route Plan au shell Command Center et en reprenant les droits APQP de site. Les tests de navigation d’équipe et les tests Plan de refus ont servi de base à la recette. Aucun nouveau merge n’a été réalisé à la reprise.

Ordre exécuté sur PostgreSQL jetable : contrat MSA–Plan–SPC `20261210000400`, Plan `20261210000500`, APQP `20261211000100`, Quality Intelligence `20261212000100`, Mobile `20261213000100`, PPAP `20261213000200` à `20261213000800`.

## Vérifications réellement exécutées

| Vérification | Résultat |
| --- | --- |
| Plan + élément 7, PostgreSQL 17.12 | Réussi avec les vraies publications de la recette M05.8B. La recette couvre la désignation, l’exception Safe Launch, la date et le décalage UTC, le choix explicite entre plusieurs documents, le processus, l’isolation interentreprises, la session révoquée, la version future, la bascule à l’instant exact, l’UUID attendu, la complétude et l’immuabilité historique. [Assertions SQL](M06_6B_element7_plan_test.sql) |
| Concurrence Plan–PPAP | Réussie sur deux connexions. La soumission a attendu le verrou d’une publication Plan réelle. Après validation de la publication, la soumission a refusé la preuve obsolète et le dossier est resté brouillon. |
| Suites PostgreSQL | Sur PPAP seul, 13 suites applicables ont réussi et l’absence du résolveur bloque l’élément 7 requis. Sur la composition, 17 suites ont réussi en plus de la recette Plan + élément 7. M003 vérifie désormais la RLS de toutes les tables publiques en conservant le minimum historique de 68. M009.4 a réussi sur la composition qui contient le résolveur. |
| Frontend `feature/ppap` | Lint, TypeScript, 82 tests Vitest sur 13 fichiers et les builds Vite application et aperçu PPAP ont réussi. L’interface FR/EN vérifie l’UUID explicite et le décalage envoyés à l’association. |
| Frontend composé | Lint, TypeScript, 130 tests Vitest sur 20 fichiers et les deux builds Vite ont réussi sur une copie de recette avec les fichiers M06.6B superposés. Les deux dépendances propres au Mobile correspondent au verrou de la composition. |
| Essais Auth/PostgREST et appareils réels | Non exécutés. Les suites SQL utilisent des sessions et catalogues Auth/Storage synthétiques. |

Pour rejouer la recette Plan + élément 7, insérer le contenu du fichier SQL M06.6B juste avant le dernier `rollback;` de M05.8B, puis exécuter le tout dans une session de la base jetable qui contient les migrations combinées. Le responsable et l’exigence client sont synthétiques dans cette transaction. Ils n’accordent aucun droit à un compte réel.

## État de livraison

Les deux worktrees existants et les cinq fichiers non suivis antérieurs sont préservés. Les changements M06.6B restent dans le worktree `feature/ppap`. La PR #13 pointe toujours sur `c24b3ac16ef0bc36f259922b77be94fcb86e0d1e`. La publication sur les branches distantes attend la validation explicite de Malak.
