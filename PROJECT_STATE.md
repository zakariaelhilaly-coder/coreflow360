# État du projet

État après intégration du 9 décembre 2026. Vérifier la tête distante avec `git ls-remote origin refs/heads/develop`.

| Référence | État vérifié |
|---|---|
| `develop` | Intégration applicative MSA–SPC à `e0ca516`, suivie de la mise à jour documentaire |
| MSA | [PR #6 fusionnée](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6) à `c65e352`, tête `c456e2e` |
| SPC | [PR #5 fusionnée](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5) à `e0ca516`, tête synchronisée `ac37746` |
| Plan de surveillance de Malak | `feature/control-plan` à `449f052`. Contrat de publication effective consulté |
| Proposition MSA de Malak | `backup/malak-msa` à `807d3ec`. Jeux et éléments métrologiques repris dans la PR #6 |

**Contrôles.** Lint, build, 63 tests Vitest et Deno passés sur le candidat combiné. Les migrations et sources Edge correspondent à la recette validée. La [clôture 009.2](docs/mission-009-2-cloture-msa-spc.md) documente les essais Edge MSA Python et SPC Realtime sur `q-nexus-test`. Le déploiement sur la base partagée reste à coordonner.

[Rapport SPC](docs/mission-008-spc.md) · [Rapport MSA](docs/cloture-msa-malak.md)

**Candidat APQP 009.3.** Branche `feature/apqp-integration` depuis `b1ffa58`. Création depuis modèle, pilotage, jalons, révisions et référentiels. Migration et concurrence vérifiées sur PostgreSQL local. Voir le [rapport de recette](docs/mission-009-3-apqp.md). La validation distante reste à coordonner.

**Suites de reprise.** [PR APQP #8](https://github.com/zakariaelhilaly-coder/coreflow360/pull/8) avec 67 Vitest et recette PostgreSQL/navigateur locale. [PR MSA–Plan #9](https://github.com/zakariaelhilaly-coder/coreflow360/pull/9) à `175a651`, testée avec le vrai candidat M05.7 de Malak à `91c4bb7`.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8. Recette Cloud en attente du créneau exclusif et de la validation du numéro Plan avec Malak.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-apqp.md).
