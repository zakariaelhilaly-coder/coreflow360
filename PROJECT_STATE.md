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
Candidat 009.4 sur feature/msa-plan-contract depuis b1ffa58. Plan M05.7 consulté à 91c4bb7. Le contrat et sa recette sont dans docs/mission-009-4-msa-plan.md.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Contrat MSA–Plan–SPC intégré à develop via la PR #9 (fusion 739afda). Recette locale 009.5 validée, 94/94 Vitest et suites SQL validées.

## Mission 010

Quality Intelligence sur feature/quality-intelligence. Parcours projet sous RLS et aperçu fictif sur 4183. [Rapport](docs/mission-010-quality-intelligence.md).

## Mission 011

Command Center et App Shell sur feature/quality-command-center, issus de la PR #10. Aperçu fictif en 4184. [Rapport](docs/mission-011-command-center.md).

## Mission 012

Atelier mobile, PWA et file protégée sur feature/mobile-offline. Démonstration locale sur 4185. APK signé et qualifié en émulation. [Rapport](docs/mission-012-mobile-offline.md).

**Plan de surveillance M05.8B.** Branche `feature/control-plan` synchronisée sur `develop@54e935b`. Migration Plan réservée `20261210000500`, vérifiée localement. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md) · [PR nº 3](https://github.com/zakariaelhilaly-coder/coreflow360/pull/3)

- [Recette APQP 009.5](docs/mission-009-5-apqp.md).

## Mission 009.6

- Synchronisation APQP sur develop 54e935b. Migration Plan 20261210000500 avant APQP 20261211000100. [Rapport et recette à poursuivre](docs/mission-009-6-preparation-apqp.md).
