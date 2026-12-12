# Tâches

## Branche `feature/ppap` — M06.2

- [x] Créer un dossier, sa version 1 et les 18 catégories dans une transaction. [Rapport M06.2](docs/propositions/malak/M06_2_creation_ppap.md)
- [x] M06.3A · Profils client versionnés, décisions contractuelles, complétude et garde de vérification. [Rapport M06.3A](docs/propositions/malak/M06_3A_profils_ppap.md)
- [x] M06.3B · Rechercher et assembler par sélection les preuves existantes, qualifier l’obsolescence et figer l’état à la soumission. [Rapport M06.3B](docs/propositions/malak/M06_3B_preuves_ppap.md)
- [x] M06.4 · Préparer, versionner et recetter le PSW non signé et les décisions internes. [Rapport M06.4](docs/propositions/malak/M06_4_psw_officiel.md)
- [x] M06.5A · Persister et recetter les trois formulaires FAI provisoires. [Rapport M06.5A](docs/propositions/malak/M06_5A_fai_en9102.md)
- [x] M06.5B · Préparer et recetter les manifestes internes et isoler le contrat des décisions client. [Rapport M06.5B](docs/propositions/malak/M06_5B_partage_client.md)
- [x] M06.6A · Relever les contrats distants et préparer la recette d’intégration. [Rapport M06.6A](docs/propositions/malak/M06_6A_preparation_integration.md)
- [x] M06.7A · Rejouer le parcours interne PPAP, vérifier FR/EN et les rendus, et préparer la démonstration. [Recette locale](docs/propositions/malak/M06_7A_recette_locale_ppap.md) · [Démonstration](docs/propositions/malak/M06_7A_scenario_demo_ppap.md)
- [x] M06.6B · Exercer le résolveur Plan et le gel de l’élément 7 sur PostgreSQL local composé. [Rapport M06.6B](docs/propositions/malak/M06_6B_element7_plan.md)
- [ ] Valider avec Aya le canal de désignation et de révocation des responsables PPAP, puis exécuter la recette Auth/PostgREST et la recette de navigation intégrée.
- [ ] Rejouer les scénarios B01–B04 avec Aya après assemblage de la composition intégrée.
- [ ] Confirmer avec Aya la date métier et le choix du document Plan, puis aligner le contrôle des preuves PPAP du Digital Thread sur le verdict serveur.
- [ ] Valider le mandat et les droits client, les états de décision et les preuves acceptées après publication du PSW.
- [ ] Confirmer l’édition EN9102, le gabarit, les signatures et la recevabilité comme preuve PPAP.
- [ ] Valider avec Aya le gabarit, la signature, les signataires et l’ordonnancement de la catégorie 18 avant publication officielle.
- [ ] Valider les correspondances automatiques et les règles documentaires spécialisées par catégorie.
- [ ] Raccorder l’élément 7 à la version documentaire exacte du Plan publié et recetter le parcours Auth/PostgREST.

## Terminées

- SPC · sept cartes, saisie atelier, confirmation serveur, alertes, corrections et démonstration isolée. [PR #5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5).
- MSA · moteur Python officiel, comparaison avec les jeux de Malak, qualification partagée, certificat privé, critères et échéances. [PR #6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6).
- Missions 009.1 et 009.2 · recettes sur `q-nexus-test`. [Rapport initial](docs/mission-009-1-recette-msa-spc.md) · [Clôture Edge](docs/mission-009-2-cloture-msa-spc.md).
- Intégration validée dans `develop` · #6 à `c65e352`, synchronisation SPC à `ac37746`, puis #5 à `e0ca516`. Lint, build, 63 tests Vitest et Deno passés.
- Workflow Codex · règles et fichiers de reprise créés, rapports intégrés au dépôt.

- Mission 009.3 · candidat APQP et référentiels, tests locaux et captures. Voir le [rapport](docs/mission-009-3-apqp.md).

## À reprendre

- [ ] Coordonner la recette APQP PostgREST sur q-nexus-test avant intégration.

- [ ] Coordonner le déploiement partagé dans l’ordre socle → MSA → SPC. Vérifier la cible et le plan de migrations avant intervention.
- [ ] Recetter USB/Bluetooth, le hors-ligne après redémarrage et les notifications. Valider la politique MSA conditionnelle.

- Recette manuelle APQP-001 à 006 reprise dans la PR #8. Reproduction Atlas v3 et règles de création vérifiées sur mock et SQL.
- Contrat MSA–Plan intégré dans develop via la PR #9 avant le Plan.
- [x] Intégrer le contrat 009.4 avant le candidat Plan. La recette Auth/PostgREST reste à planifier.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Terminé : validation locale, passage de la PR #9 en revue et fusion. Prochaine action côté Plan : synchronisation avec develop et reprise de M05.8B par Malak. La recette APQP connectée reste à faire.

## Mission 010

Livré : fil, cohérence, simulation, maturité et actions. Restant : recette connectée après M05.8B et APQP, preuves de capabilité et critères d’obligation. [Rapport](docs/mission-010-quality-intelligence.md).

## Mission 011

Livré : shell, tableau de bord, fil, actions et recherche. Restant : intégration coordonnée Plan et APQP, puis recette connectée. [Rapport](docs/mission-011-command-center.md).

## Mission 012

Livré : SPC provisoire, QR instrument, coffre durable et reprise de file. Restant : R06–R10 connectés, contrats réaction et média, qualification BLE/USB. [Rapport](docs/mission-012-mobile-offline.md).

## Plan de surveillance · M05.8B

- [x] Raccorder le contrat MSA–Plan–SPC, finaliser `20261210000500` et rejouer R01–R06 localement.
- [ ] Coordonner la recette Auth/PostgREST et Android, l’attestation, la reprise des publications historiques et le démarrage à froid hors réseau. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md)

- [Recette APQP 009.5](docs/mission-009-5-apqp.md).

## Mission 009.6

- Synchronisation APQP sur develop 54e935b. Migration Plan 20261210000500 avant APQP 20261211000100. [Rapport et recette à poursuivre](docs/mission-009-6-preparation-apqp.md).

## Candidat de livraison 017

Restant avant livraison finale : précontrôle et recette Cloud PPAP, cas Atlas résiduels et recette Android sur appareil. [Rapport](docs/mission-017-livraison.md)

12 décembre 2026 · q-nexus-test vérifié à 44 migrations après le delta PPAP. R01 concurrent validé. Recette PPAP positive, suspension R04, confirmation R05 incompatible et preuve AX-01 figée à compléter. [Rapport](docs/mission-017-livraison.md)

## Livraison V1.0

- [x] Vérifier le candidat, la signature APK, le routage MSA et les 44 migrations.
- [x] Terminer le parcours client PPAP en session externe.
- [ ] Valider les courriels Auth sur le Preview corrige.
- [x] Compiler, signer et installer le candidat sur AOSP 33. Rejouer les cas Android possibles.
- [ ] Clore R07–R09 et les essais Android physiques applicables.
- [ ] Arbitrer les exigences obligatoires ouvertes et soumettre la promotion à validation finale. [Matrice](docs/matrice-cdc-v05-livraison.md).
