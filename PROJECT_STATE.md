# État du projet

## Branche `feature/ppap` — M06.6B

Le raccordement local lie l’élément 7 à la publication Plan à la date de production représentative. Les tests PostgreSQL sur la composition Mission 013 ont exercé Safe Launch, la complétude, le gel historique et la concurrence. La désignation d’un responsable par dossier reste un prérequis. [Rapport M06.6B](docs/propositions/malak/M06_6B_element7_plan.md)

## Branche `feature/ppap` — M06.7A

Recette locale du dossier et de son historique, avec concurrence et révocation, réussie. Vitest 80/80 et 12 suites PostgreSQL réussies. Deux suites historiques ont échoué sur cette composition, pour un décompte RLS obsolète et une dépendance Plan absente. La démonstration distingue l’aperçu isolé, les fonctions PostgreSQL et la future recette intégrée. [Recette locale](docs/propositions/malak/M06_7A_recette_locale_ppap.md)

## Branche `feature/ppap` — M06.6A

Les contrats de raccordement et les scénarios communs sont documentés. Le résolveur Plan de la PR #3 choisit une publication par document et date d’effet. Les PR #3, #8 et #10 sont ouvertes vers `develop`. La #11 cible la branche de la #10. La recette de non-régression PPAP locale a réussi. [Rapport M06.6A](docs/propositions/malak/M06_6A_preparation_integration.md)

## Branche `feature/ppap` — M06.5B

Préparation du partage par version exacte, avec manifeste immuable et révocation auditée. Aucun accès client n’est créé. [Rapport M06.5B](docs/propositions/malak/M06_5B_partage_client.md)

## Branche `feature/ppap` — M06.5A

Les formulaires FAI sont enregistrés par version exacte du dossier PPAP et restent consultables après soumission. Le rendu demeure provisoire. [Rapport M06.5A](docs/propositions/malak/M06_5A_fai_en9102.md)

## Branche `feature/ppap` — M06.4

Le PSW fixe les données, le profil et les références lors de la soumission. Les décisions internes utilisent le workflow du dossier. La publication officielle reste bloquée. [Rapport M06.4](docs/propositions/malak/M06_4_psw_officiel.md)

## Branche `feature/ppap` — M06.3B

Les preuves PPAP utilisent les UUID documentaires exacts. Les dossiers soumis conservent les états des preuves relevés lors de la vérification. [Rapport M06.3B](docs/propositions/malak/M06_3B_preuves_ppap.md)

## Branche `feature/ppap` — M06.3A

Le profil contractuel comporte 18 décisions et garde sa version dans chaque dossier concerné. La complétude est calculée sur les preuves approuvées ou publiées déjà liées. [Rapport M06.3A](docs/propositions/malak/M06_3A_profils_ppap.md)

## Branche `feature/ppap` — M06.2

La migration PPAP ajoute un brouillon versionné et un catalogue initialisé à la création. Le niveau est conservé. Le profil client et le raccordement de l’élément 7 à une version publiée du Plan restent à livrer. [Rapport M06.2](docs/propositions/malak/M06_2_creation_ppap.md)

La recette PostgreSQL 17.12 sur base jetable a chargé les 29 migrations et exécuté six suites. L’essai Auth/PostgREST de bout en bout reste à faire.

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

## Historique du candidat de livraison 017

Candidat isolé test/mission-017-livraison. MSA Cloud validé, PPAP officiel vérifié localement. Les 41 migrations Cloud restent en place. [Rapport](docs/mission-017-livraison.md)

Après le delta PPAP, q-nexus-test comptait 44 migrations concordantes et R01 concurrent était validé. Les résultats des campagnes suivantes figurent ci-dessous. [Rapport](docs/mission-017-livraison.md)

## Livraison V1.0 et soutenance

q-nexus-test compte 44 migrations concordantes. PPAP client est validé avec Auth réelle, du partage à la révocation. AX-01 est validé de bout en bout en Cloud jusqu’à l’élément 7 figé. R04 est acquis. Edge MSA v16 couvre deux études fictives autorisées.

L’APK est signé v2 et opérationnel sur émulateur AOSP 33. Le rapport détaille les cas Android résiduels et les limites matérielles. Le correctif Auth par courriel reste à valider avec un lien réel. **Candidat de soutenance prêt. Promotion Production NO GO.** [Rapport](docs/mission-017-livraison.md) · [Soutenance](docs/soutenance-v1.md).
