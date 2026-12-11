# Mission courante

**Mission 009.4** · Contrat privé MSA–Plan et cohérence de domaine à l’activation SPC. Voir [le contrat et la recette](docs/mission-009-4-msa-plan.md).

**Reprise.** Coordonner avec Malak la numérotation du Plan et la recette Auth/PostgREST sur q-nexus-test. La branche de contrat attend la validation avant toute fusion.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Mission close après intégration de la PR #9 et publication du suivi. Reprise M05.8B côté Malak. Toute opération Supabase est reportée.

## Plan de surveillance · M05.8B

Migration `20261210000500` et recette locale R01–R06 avec le contrat intégré. La recette Auth/PostgREST et les essais Android restent à coordonner. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md)

## Mission 013.1 — Précontrôle Cloud du Plan

Mission clôturée. Sauvegarde, restauration Docker, neuf fichiers Storage et dry-run Cloud validés sur `q-nexus-test`. [Rapport 013.1](docs/mission-013-1-precontrole-cloud.md)

## Mission 013.2 — Activation contrôlée et recette Cloud

Les deux migrations sont appliquées et les 29 versions vérifiées. Reprendre à la recette Cloud R01–R06 avec les sessions Auth fictives autorisées. La préparation 013.3 et les conditions de fusion de la PR #3 sont consignées dans le [rapport 013.2](docs/mission-013-2-activation-plan.md).

Clôture prioritaire. Faire créer les acteurs de recette par un administrateur autorisé, puis exécuter R01–R06. Récupérer le candidat intégré dès sa publication et comparer les écarts bloquants. [Plan 013.3](docs/mission-013-3-cloture.md)

Le script de provisionnement utilise l’administration Q-NEXUS. Reprendre avec la session administrateur et le manifeste local des sept acteurs. [Déblocage Auth](docs/mission-013-2-activation-plan.md#déblocage-des-comptes-et-des-données)

Atlas est renseigné dans le manifeste privé. La fonction d’invitation est déployée sur `q-nexus-test`, avec JWT obligatoire. L’identité Auth de l’administrateur, le domaine de redirection autorisé et le second poste de recette restent à confirmer.

Identité Auth Atlas retrouvée. Reprendre avec la mise en ligne HTTPS de recette et la confirmation par courriel du compte existant. [Procédure web et Auth](docs/mission-013-2-web-auth.md)

Vercel HTTPS et session Auth administrateur Atlas opérationnels. La création du second poste via `apqp_referentiel` dépend de la migration APQP encore en attente.

Exécuter R01–R05 dès que les comptes Atlas sont prêts. Reporter R06 après l’ouverture du parcours poste APQP. Après publication du SHA final par Malak et les dernières écritures de recette, synchroniser la branche de livraison, actualiser la sauvegarde, vérifier le dry-run et présenter une seule demande d’application du lot exact. [Préparation MSA permanente](docs/mission-013-moteur-msa-permanent.md)

Le correctif Auth Admin est publié. Reprendre au GET local avant le provisionnement et le rattachement. Le lot final `c1d7bca` est synchronisé sur `test/mission-013-candidat@9c00267` avec le précontrôle 29 + 12. [Procédure Auth](docs/mission-013-2-activation-plan.md#provisionnement-auth-admin-exceptionnel)

Sept sessions réelles confirmées. La passe Cloud R01–R05 et ses écarts sont consignés. Le lot final est appliqué et les 41 versions sont confirmées. Reprendre à R06 après provisionnement du poste par l’administrateur Atlas, puis préparer la validation Vercel de `83f1bc7`. [Résultats Cloud](docs/mission-013-2-activation-plan.md#résultat-cloud-du-11-décembre-2026)

R06 réussi et Vercel promu selon Zakaria. Reprendre à la validation de l’hôte Python et au recalcul MSA fictif, puis à la recette appareil avec le relevé privé AX-01. [Résultats complémentaires](docs/mission-013-2-activation-plan.md#compléments-après-promotion-vercel)
