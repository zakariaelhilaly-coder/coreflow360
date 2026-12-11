# Tâches

## Terminées

- SPC · sept cartes, saisie atelier, confirmation serveur, alertes, corrections et démonstration isolée. [PR #5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5).
- MSA · moteur Python officiel, comparaison avec les jeux de Malak, qualification partagée, certificat privé, critères et échéances. [PR #6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6).
- Missions 009.1 et 009.2 · recettes sur `q-nexus-test`. [Rapport initial](docs/mission-009-1-recette-msa-spc.md) · [Clôture Edge](docs/mission-009-2-cloture-msa-spc.md).
- Intégration validée dans `develop` · #6 à `c65e352`, synchronisation SPC à `ac37746`, puis #5 à `e0ca516`. Lint, build, 63 tests Vitest et Deno passés.
- Workflow Codex · règles et fichiers de reprise créés, rapports intégrés au dépôt.

## À reprendre

- [ ] Coordonner le déploiement partagé dans l’ordre socle → MSA → SPC. Vérifier la cible et le plan de migrations avant intervention.
- [ ] Recetter USB/Bluetooth, le hors-ligne après redémarrage et les notifications. Valider la politique MSA conditionnelle.

- [ ] Valider et intégrer le contrat 009.4 avant le candidat Plan. Recette Auth/PostgREST à coordonner.


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Terminé : validation locale, passage de la PR #9 en revue et fusion. Prochaine action côté Plan : synchronisation avec develop et reprise de M05.8B par Malak. La recette APQP connectée reste à faire.

## Plan de surveillance · M05.8B

- [x] Raccorder le contrat MSA–Plan–SPC, finaliser `20261210000500` et rejouer R01–R06 localement.
- [ ] Coordonner la recette Auth/PostgREST et Android, l’attestation, la reprise des publications historiques et le démarrage à froid hors réseau. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md)

## Mission 013.1 — Précontrôle Cloud du Plan

- [x] Vérifier les têtes Git, isoler le candidat Plan et préparer le précontrôle.
- [x] Sauvegarder q-nexus-test, vérifier la restauration et effectuer le dry-run sur les deux migrations Plan.

[Rapport 013.1](docs/mission-013-1-precontrole-cloud.md)

- [x] Restaurer l’archive réelle sur PostgreSQL 17 avec Supabase Vault et vérifier données, rôles, RLS et métadonnées Storage.
- [x] Vérifier les neuf fichiers Storage et le reçu de restauration Docker.
- [x] Confirmer le résultat du dry-run Session Pooler pendant le créneau Cloud autorisé.

## Mission 013.2 — Activation contrôlée et recette Cloud

- [x] Préparer la procédure et les scénarios R01–R06 à partir de M05.8A et M05.8B.
- [x] Reconfirmer l’autorisation, le créneau, la cible locale et la couverture de la sauvegarde. Vérifier les têtes Git, les blobs et les neuf fichiers Storage.
- [x] Exécuter le dry-run 013.2 et vérifier la cible, les 27 versions et les deux migrations à appliquer.
- [x] Appliquer les deux migrations avec confirmation interactive et vérifier les 29 versions.
- [x] Exécuter la passe Cloud R01–R05 avec les sept sessions Auth et consigner la couverture réelle. [Rapport 013.2](docs/mission-013-2-activation-plan.md)
- [ ] Compléter les cas Cloud R01–R05 ouverts, en particulier les preuves d’étude MSA applicables et la suspension en session.
- [x] Confirmer le deuxième poste via APQP et exécuter la bascule R06.
- [ ] Valider [AX-01 et R07–R10](docs/mission-013-ax01.md) avec Malak sur appareil.
- [ ] Mission 013.3. Finaliser le dossier de fusion de la PR #3 après la recette Cloud et obtenir une autorisation distincte.
- [x] Récupérer le candidat intégré et vérifier le delta SQL, les contrats et la configuration Vercel.
- [ ] Renseigner les boîtes contrôlées, puis créer et affecter les acteurs fictifs via l’administrateur Atlas.
- [x] Préparer la procédure accélérée et les prérequis MSA Python et web. [Plan 013.3](docs/mission-013-3-cloture.md)
- [x] Préparer le déploiement web de recette et le parcours de confirmation de l’identité Atlas existante.
- [x] Disposer d’un hébergement HTTPS de recette et d’une session Auth administrateur réelle. Redirections et invitations configurées selon Zakaria.
- [x] Actualiser et restaurer la sauvegarde, vérifier le dry-run et appliquer les douze migrations autorisées. Registre final à 41 versions.
- [x] Vérifier l’accès en lecture aux six modules avec une session Qualité Atlas.
- [x] Préparer la supervision et la validation du [moteur Python MSA permanent](docs/mission-013-moteur-msa-permanent.md).
- [ ] Publier le service Python de recette sur un espace Render autorisé et vérifier Auth → Edge → Python.
