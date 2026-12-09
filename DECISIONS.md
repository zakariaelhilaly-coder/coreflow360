# Décisions

| Décision | Conséquence et preuve |
|---|---|
| Moteur Python officiel pour le MSA | Les jeux et le moteur TypeScript de Malak servent à la comparaison. Les écarts d₂ et κ restent documentés dans la [PR #6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6). |
| Référence SPC figée en phase II | L’activation crée une version. Le serveur recalcule la surveillance avec la configuration applicable et sépare signal statistique et hors-spécification. Voir la [PR #5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5). |
| Smart Gate transactionnel | La confirmation appelle le résolveur privé MSA et s’appuie sur les preuves historiques. Une décision conditionnelle bloque le parcours normal jusqu’à validation de la politique applicable. |
| Reprise documentaire courte | `CURRENT_MISSION.md` oriente la reprise, `PROJECT_STATE.md` résume l’état vérifié, `TASKS.md` suit les actions et `DECISIONS.md` conserve les arbitrages. Les détails de conception et de recette restent dans `docs/` et les PR. |
| Recette distante sur q-nexus-test uniquement | Worktree dédié, cible vérifiée avant chaque commande distante. Vérifications SQL avec rollback et comptes HTTP temporaires. Voir le [rapport 009.1](docs/mission-009-1-recette-msa-spc.md). |
| Vérification Realtime de bout en bout | Attendre le signal de disponibilité Postgres Changes avant la confirmation Edge et corréler l’événement au même UUID. Le tunnel MSA est limité à une étude fictive et nettoyé après le test. |
| Workflow APQP différentiel | Conserver les identifiants intermodules, versionner les modèles et révisions, et sérialiser les écritures projet avec jeton de révision. Une attestation de session trace la décision sans automatiser son approbation. |
| Planification par modèle | Les poids répartissent les jours calendaires au-delà du minimum de cinq. Les jalons et livrables sont instanciés depuis les données du modèle. Aucun lien de dépendance n’est déduit de l’ordre des phases. |
| Contrat MSA–Plan | Une règle de qualification commune. Les droits Plan restent sur les entrées Plan. Le domaine SPC est comparé au snapshot applicable. |


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Malak a confirmé la coordination et la réservation du numéro Plan 20261210000500, entre le contrat 20261210000400 et APQP 20261211000100. Les PR #3 et #8 restent ouvertes.
- [Recette APQP 009.5](docs/mission-009-5-apqp.md).

## Mission 009.6

- Synchronisation APQP sur develop 54e935b. Migration Plan 20261210000500 avant APQP 20261211000100. [Rapport et recette à poursuivre](docs/mission-009-6-preparation-apqp.md).
