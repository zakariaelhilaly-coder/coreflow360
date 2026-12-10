# Tâches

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
