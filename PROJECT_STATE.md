# État du projet

État de reprise au 9 décembre 2026. Les références ci-dessous sont des repères vérifiés lors de la dernière recette, à contrôler sur GitHub avant toute intégration.

| Référence | Dernier état vérifié |
|---|---|
| `develop` | `b21347e`, socle et Mission 005 AMDEC |
| `feature/spc` | `a55d5ef`, [PR #5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5) |
| `work/msa-closure` | `c456e2e`, [PR #6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6), depuis `feature/msa` à `ec9051b` |
| Plan de surveillance de Malak | `feature/control-plan` à `449f052`. Contrat de publication effective consulté |
| Proposition MSA de Malak | `backup/malak-msa` à `807d3ec`. Jeux indépendants et éléments métrologiques repris dans la PR #6 |

**Recette locale.** SPC seul, 57 tests Vitest. Candidat combiné, 63 Vitest et 9 tests Python MSA. Lint, build, vérification Deno et oracle statistique SPC passés. Les suites SQL SPC/MSA et les courses entre deux sessions ont passé sur PostgreSQL 17.12. Prévisualisation fictive au port 4182, vérifiée dans Chrome à 1920, 1440, 768 et 390 px.

**Intégration.** Les migrations MSA de clôture et SPC sont appliquées sur q-nexus-test. confirmer-spc est déployée sur cette seule cible. Les deux essais Edge ont passé sur cette cible. Voir [la clôture 009.2](docs/mission-009-2-cloture-msa-spc.md). Les PR attendent la validation de fusion.

[Rapport SPC](https://github.com/zakariaelhilaly-coder/coreflow360/blob/feature/spc/docs/mission-008-spc.md) · [Rapport MSA](https://github.com/zakariaelhilaly-coder/coreflow360/blob/work/msa-closure/docs/cloture-msa-malak.md)
