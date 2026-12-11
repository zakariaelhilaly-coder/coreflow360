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

Candidat 009.4 sur feature/msa-plan-contract depuis b1ffa58. Plan M05.7 consulté à 91c4bb7. Le contrat et sa recette sont dans docs/mission-009-4-msa-plan.md.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Contrat MSA–Plan–SPC intégré à develop via la PR #9 (fusion 739afda). Recette locale 009.5 validée, 94/94 Vitest et suites SQL validées.

**Plan de surveillance M05.8B.** Branche `feature/control-plan` synchronisée sur `develop@54e935b`. Migration Plan réservée `20261210000500`, vérifiée localement. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md) · [PR nº 3](https://github.com/zakariaelhilaly-coder/coreflow360/pull/3)

## Mission 013.1 — Précontrôle Cloud du Plan

Mission clôturée sur `q-nexus-test`. La sauvegarde, la restauration Docker, les neuf fichiers Storage et le dry-run Cloud sont validés. Historique exact de 27 versions et deux migrations Plan en attente. [Rapport 013.1](docs/mission-013-1-precontrole-cloud.md)

Les deux migrations 013.2 sont appliquées sur `q-nexus-test` et le registre des 29 versions est vérifié. La recette Auth/PostgREST R01–R06 attend les sessions et le jeu de données de recette. [Rapport 013.2](docs/mission-013-2-activation-plan.md)

Clôture préparée à partir du candidat publié par Malak (`d86acf4`). 29 fichiers historiques intacts et 11 additions vérifiées. Projet Vercel existant et administrateur Atlas disponibles. [Livraison de recette](https://github.com/zakariaelhilaly-coder/coreflow360/blob/3e5bf66bf0ea0a15a34bfd880055b59c23b82fe3/docs/mission-013-candidat-cloud.md)

Le candidat final de Malak est `c1d7bca`. 29 fichiers historiques inchangés, 12 migrations additionnelles. [Moteur MSA permanent](docs/mission-013-moteur-msa-permanent.md)

Les sept comptes Auth sont confirmés et la passe Cloud Atlas a validé le Plan publié et l’activation SPC conforme. Les écarts de couverture restent suivis dans le [rapport 013.2](docs/mission-013-2-activation-plan.md).

Les 41 migrations de `q-nexus-test` sont appliquées et vérifiées. Les six modules répondent en lecture avec une session Qualité Atlas.

R06 réussi sur les deux postes Atlas. Vercel signale un déploiement réussi pour `83f1bc7`, promu sur le domaine de recette selon Zakaria. Les preuves d’hébergement MSA et de recette appareil restent ouvertes.
