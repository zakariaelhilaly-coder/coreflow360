# Mission 009.1 — Recette MSA et SPC

Cible exclusive `q-nexus-test` (`vhctztszenvqumicitxm`). Le worktree `Q-NEXUS-recette-009` a été créé depuis la PR #6 à `24df6ba`, puis assemblé avec la PR #5 à `a55d5ef` pour la recette locale. Chaque commande distante a contrôlé la référence du lien. Les requêtes HTTP étaient limitées au domaine du projet de test.

| Étape | Résultat |
|---|---|
| PR #6 · migrations | `20261209000600` et `20261209000700` appliquées après contrôle à blanc. |
| PR #6 · tests SQL | `mission_007_msa` et `msa_cloture_malak` passés dans des transactions annulées. L’assertion d’échéance a été limitée au certificat de test dans le commit local `18d31f0`. |
| PR #5 · migrations et Edge | `20261210000100` à `20261210000300` appliquées après contrôle à blanc. Déploiement de `confirmer-spc`. |
| PR #5 · SQL | `mission_008_spc` passé avec rollback, y compris confirmation Smart Gate, rejeu, conflit, outbox, réaction et correction. |
| Auth et PostgREST | Deux sessions synthétiques. Lectures MSA et SPC autorisées dans leur périmètre. Refus pour compte extérieur et lecture SPC anonyme. |
| Storage | Dépôt à l’emplacement réservé par le titulaire réussi. Dépôt tiers et lecture directe refusés. Suppression de l’objet, de la réservation et des comptes de recette. La finalisation est couverte par SQL. |
| Edge SPC | Session Auth réelle. Entrée invalide refusée en 422. Configuration hors périmètre refusée en 403. |
| Realtime | Abonnement authentifié à `postgres_changes` sur `public.sous_groupe` établi. |

La fixture MSA réutilisée pour les droits de lecture ne contient ni ligne de contrôle ni OF. Le flux complet **Edge → confirmation acceptée → événement Realtime reçu** reste à exercer sur un jeu SPC dédié et persisté. La recette de recalcul Python MSA via Edge n’a pas été rejouée dans cette intervention. La revue de ces points précède la décision de fusion.

Les PR [#6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6) et [#5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5) restent en brouillon. Aucun travail sur les branches protégées ou sur `coreflow360-dev`.

Contrôle final de la cible : aucune migration en attente, trois fonctions concernées actives avec vérification JWT, table sous_groupe publiée dans Realtime. Le nombre de projets est resté à 32 et aucun compte temporaire de cette recette ne subsiste.

Worktree de recette combiné : lint et compilation passés, 63 tests Vitest sur 13 fichiers.
