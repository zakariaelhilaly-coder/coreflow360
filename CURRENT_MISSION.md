# Mission courante

**Branche `feature/ppap` · M06.6B (10 décembre 2026).** L’élément 7 a été raccordé et exercé sur la composition PostgreSQL locale. La désignation du responsable PPAP reste à gouverner. Publication et fusion en attente d’autorisation explicite. [Rapport M06.6B](docs/propositions/malak/M06_6B_element7_plan.md)

**Branche `feature/ppap` · M06.7A (10 décembre 2026).** Parcours interne rejoué localement, vues FR/EN et PDF PSW/FAI vérifiés. Reprendre la recette combinée avec Aya après validation du contrat de l’élément 7. [Recette locale](docs/propositions/malak/M06_7A_recette_locale_ppap.md) · [Démonstration](docs/propositions/malak/M06_7A_scenario_demo_ppap.md)

**Branche `feature/ppap` · M06.6A (10 décembre 2026).** Contrats Plan, Digital Thread et Command Center vérifiés sur les PR #3, #10 et #11. La prochaine étape est de valider avec Aya la date métier et la sélection du document Plan, puis de recetter l’assemblage local. [Rapport M06.6A](docs/propositions/malak/M06_6A_preparation_integration.md)

**Branche `feature/ppap` · M06.5B (10 décembre 2026).** Manifestes de partage préparés en interne, expirables et révocables. La transmission et les décisions client officielles restent bloquées. [Rapport M06.5B](docs/propositions/malak/M06_5B_partage_client.md)

**Branche `feature/ppap` · M06.5A (10 décembre 2026).** Formulaires FAI 1 à 3 persistants, versionnés et imprimables en préparation. La conformité contractuelle et les signatures restent à confirmer. [Rapport M06.5A](docs/propositions/malak/M06_5A_fai_en9102.md)

**Branche `feature/ppap` · M06.4 (10 décembre 2026).** PSW versionné, vérification et approbation internes, export non signé. La publication officielle attend l’arbitrage sur la signature. [Rapport M06.4](docs/propositions/malak/M06_4_psw_officiel.md)

**Branche `feature/ppap` · M06.3B (10 décembre 2026).** Recherche, association et retrait audités des preuves documentaires, avec complétude et historique. L’élément 7 reste isolé en attente du contrat daté. [Rapport M06.3B](docs/propositions/malak/M06_3B_preuves_ppap.md)

**Branche `feature/ppap` · M06.3A (10 décembre 2026).** Profils client publiés, association à la version documentaire exacte et contrôle de complétude avant vérification. La suite et les arbitrages figurent dans le [rapport M06.3A](docs/propositions/malak/M06_3A_profils_ppap.md).

**Branche `feature/ppap` · M06.2 (10 décembre 2026).** Création transactionnelle du brouillon PPAP et initialisation des 18 catégories. Reprendre avec le profil client applicable et l’assemblage des preuves après revue de [M06.2](docs/propositions/malak/M06_2_creation_ppap.md).

## Historique de reprise

## Mission 012

Mission 012 préparée en PR empilée sur la mission 011. Reprendre R06–R10 avec la coordination Plan, les sessions réelles et le matériel. [Rapport](docs/mission-012-mobile-offline.md).


## Mission 011

Mission 011 publiée en PR dépendante de la #10. Recette locale terminée. Rattacher à develop après l’intégration 010. [Rapport](docs/mission-011-command-center.md).


## Mission 010

Mission 010 en revue. Reprendre la recette Auth/PostgREST après l’assemblage coordonné Plan et APQP. [Rapport](docs/mission-010-quality-intelligence.md).

## Historique

**009.6 · Préparation de la clôture APQP.** PR #8 synchronisée avec develop 54e935b. Recette Auth/PostgREST à exécuter après coordination de la migration Plan. Voir [le rapport 009.6](docs/mission-009-6-preparation-apqp.md).

### Historique 009.3 et 009.4

**009.3 · APQP et référentiels.** Candidat sur `feature/apqp-integration`, à partir de `develop@b1ffa58`. Voir le [rapport CDC et recette](docs/mission-009-3-apqp.md). La prévisualisation fictive est disponible avec `npm.cmd run preview:apqp`.

**Reprise.** Vérifier la tête et la PR de la branche, coordonner une recette Auth/PostgREST sur `q-nexus-test`, puis demander validation avant fusion. La recette ne requiert aucune modification de la branche de Malak.

**Reprise terminée.** Sauvegarde APQP `bae88c9`, [PR #8](https://github.com/zakariaelhilaly-coder/coreflow360/pull/8). Les six anomalies ont fait l’objet de corrections et de tests locaux. Contrat MSA–Plan prioritaire publié dans la [PR #9](https://github.com/zakariaelhilaly-coder/coreflow360/pull/9) à `175a651`. Les deux PR attendent leur validation.
**Mission 009.4** · Contrat privé MSA–Plan et cohérence de domaine à l’activation SPC. Voir [le contrat et la recette](docs/mission-009-4-msa-plan.md).

**Reprise.** Coordonner avec Malak la numérotation du Plan et la recette Auth/PostgREST sur q-nexus-test. La branche de contrat attend la validation avant toute fusion.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Mission close après intégration de la PR #9 et publication du suivi. Reprise M05.8B côté Malak. Toute opération Supabase est reportée.

## Plan de surveillance · M05.8B

Migration `20261210000500` et recette locale R01–R06 avec le contrat intégré. La recette Auth/PostgREST et les essais Android restent à coordonner. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md)

- [Recette APQP 009.5](docs/mission-009-5-apqp.md).

## Candidat de livraison 017

Missions 015 à 017, candidat de livraison et recette résiduelle. [Rapport](docs/mission-017-livraison.md)

12 décembre 2026 · q-nexus-test vérifié à 44 migrations après le delta PPAP. R01 concurrent validé. Recette PPAP positive, suspension R04, confirmation R05 incompatible et preuve AX-01 figée à compléter. [Rapport](docs/mission-017-livraison.md)

## Livraison V1.0

Candidat de recette publié. PPAP côté client vérifié avec Auth réelle. R07 et R09 partiels sur AOSP 33, R08 privé à froid bloqué, R10 FR/EN et reprise vérifiés sur émulateur. La validation Auth par courriel et les essais dépendant du matériel restent ouverts. [Rapport](docs/mission-017-livraison.md).

## Revue visuelle V1.1

Branche feature/ui-ux-v11 issue de c7d8a94. Palette, navigation et Command Center livrés pour revue avant extension aux modules. [Captures et vérifications](docs/ui-ux-v11.md).
