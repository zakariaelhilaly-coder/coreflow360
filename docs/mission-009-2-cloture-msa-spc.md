# Mission 009.2 — Clôture de recette MSA et SPC

Le 9 décembre 2026, les deux essais ouverts par la [recette 009.1](mission-009-1-recette-msa-spc.md) ont passé sur `q-nexus-test` (`vhctztszenvqumicitxm`). Le worktree de recette était lié exclusivement à cette cible. Les vérifications de cible ont précédé les interventions distantes.

| Essai | Résultat et preuve |
|---|---|
| MSA · Edge → Quick Tunnel → Python → base | HTTP 200 pour l’étude de biais fictive autorisée. Trois mesures à 12,01, 12,02 et 12,03 mm sur une référence de 12,00 mm. Le moteur officiel `q-nexus-msa/1.0.0` a retourné un biais de 0,020 mm. La lecture en base a retrouvé le résultat intégral. Le script existant a vérifié l’authentification du moteur, la taille de requête et la santé HTTPS, puis fermé le tunnel et vérifié la suppression des trois secrets temporaires. |
| SPC · Edge → Smart Gate → Realtime | HTTP 200, confirmation et signal Nelson N1 pour un sous-groupe fictif. Après le signal système « Subscribed to PostgreSQL », le client authentifié a reçu l’événement `INSERT` de `public.sous_groupe`, corrélé à l’UUID de synchronisation. Le rejeu du même UUID a retourné un résultat identique. Le contrôle distant retrouve deux groupes acceptés et deux événements outbox, un par confirmation distincte pendant la recette. |

La première confirmation SPC a été persistée mais le test n’a pas reçu l’événement dans son délai. La relance attend explicitement l’état de disponibilité Postgres Changes, en plus de l’ouverture du canal. Les identifiants de la configuration, de la ligne et de l’OF de la fixture finale suivent le format UUID attendu par Edge. Le compte Auth dédié a été désactivé. Les données synthétiques et leurs traces restent dans le périmètre de recette.

**Non-régressions.** Lint et build du worktree combiné, 63 tests Vitest sur 13 fichiers, 9 tests Python MSA, comparaison des jeux de Malak et oracle SPC. Les trois suites SQL hébergées ont passé avec rollback.

**Ordre d’intégration.** Après validation finale, intégrer la [PR #6 MSA](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6) (`c456e2e`), puis intégrer la [PR #5 SPC](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5) (`a55d5ef`). Avant la seconde fusion, reprendre les résolutions déjà compilées et testées dans le worktree de recette pour `package.json`, `src/App.tsx`, `src/features/admin/workspace.tsx` et `tsconfig.app.json`, si la nouvelle base les réclame. L’ordre des migrations reste socle → clôture MSA → SPC. Les deux PR attendent la décision finale de l’utilisateur.
