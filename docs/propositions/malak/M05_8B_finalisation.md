# M05.8B · Finalisation locale du Plan de surveillance

Base vérifiée `develop@54e935b7eade1cfbad88798fde566cbdd6cb7717`. La PR nº 9 a été fusionnée à `739afda`. La branche Plan a absorbé cette base sans conflit à `a6e746a` depuis `478e294`. La mission couvre PDS-01 à PDS-05 et les scénarios R01 à R06 de [M05.8A](M05_8A_recette_finale.md). [Recette d’Aya 009.4](../../mission-009-4-msa-plan.md) · [Rapport 009.5](../../mission-009-5-msa-plan.md)

## Migrations et contrat

| Ordre | Migration | État sur la branche Plan |
| --- | --- | --- |
| 1 | `20261210000400_msa_plan_contract.sql` | Intégrée par la synchronisation avec `develop`. |
| 2 | [`20261210000500_plan_surveillance.sql`](../../../supabase/migrations/20261210000500_plan_surveillance.sql) | Migration Plan finalisée, issue du candidat M05.7. |
| 3 | `20261211000100` · APQP | Réservée à la PR nº 8. |
| 4 | `20261212000100` · Quality Intelligence | Réservée à la PR nº 10. |

`plan_surveillance_qualifier` utilise le vrai point d’entrée privé `coreflow_private.msa_qualification_plan`. Le Plan compare les six champs retournés au contexte demandé. Les RPC préservent les droits existants. La projection atelier reste accessible avec Plan R seul. Vérification, approbation et publication refusent toujours les preuves insuffisantes, expirées, refusées ou conditionnelles. Les preuves de décision et de publication restent figées.

À la confirmation SPC, le garde Plan réutilise `plan_domaine_msa_applicable`, le même accesseur que l’activation SPC. Il vérifie le snapshot publié à la date de mesure et compare le domaine à la configuration utilisée. L’accesseur préserve le cas historique sans journal de publication. Aucune ligne historique n’est réécrite.

## Résultats locaux

| Scénario | Résultat PostgreSQL 17.12 sur données fictives |
| --- | --- |
| R01 · Génération | Réussi. Workflow AMDEC réel, prévention et détection, provenance 4M et révision exacte, rejet des sources invalides. Rejeu sans doublon. Deux courses sur connexions indépendantes pour la génération et la sauvegarde produisent `40001` côté écriture périmée et préservent le résultat gagnant. |
| R02 · Versions et workflow | Réussi. Quatre types relus, champs requis, critères Safe Launch, séparation des acteurs, refus motivé, décisions authentifiées, révision, archivage et immuabilité. |
| R03 · Qualification | Réussi avec le vrai résolveur. Contexte exact, méthodes et domaines distincts, révision sans preuve, refus MSA, expiration à la borne et réétalonnage daté sans perte de la preuve historique. Une étude conditionnelle bloque séparément la vérification, l’approbation et la publication. |
| R04 · Droits | Réussi. Anonyme, accès tiers, appartenance suspendue et session révoquée couverts par les suites SQL. Un opérateur Plan R lit le poste sans droit MSA R. Les entrées privées, l’édition et les preuves sensibles lui restent fermées. |
| R05 · Domaine SPC | Réussi. Activation avec domaine concordant et refus des contextes invalides. Rejet à la confirmation d’un domaine différent ou absent. Vérification de l’applicabilité et du cas historique. |
| R06 · Publication au poste | Réussi. Lecture opérateur avant la date d’effet, projection minimale, rappel et poste autorisé. À la borne exacte, le sélecteur de la RPC résout la nouvelle version et les lignes du nouveau poste. Le parcours avec le client PostgREST reste à jouer. |

La base isolée a reçu les 29 migrations jusqu’au Plan, puis le seed. Le contrôle RLS compte 70 tables publiques protégées sur 70. Les suites Plan, AMDEC, MSA, métrologie, SPC et 009.4 ont passé. Les études MSA de la suite Plan sont des fixtures transactionnelles lues par le vrai résolveur. Les contextes Auth sont reproduits par les claims PostgreSQL.

Les suites historiques 003 et 004.2 passent sur leur socle de cinq migrations. Sur le schéma enrichi, l’ancien test 003 attend exactement 68 tables et échoue sur ce comptage. Le contrôle de recette combiné vérifie la protection des 70 tables actuelles.

Vitest passe avec **90 tests sur 15 fichiers**, dont les routes et permissions Plan. Lint et build passent avec les avertissements connus. `git diff --check` passe.

### Rejeu PostgreSQL local

Sur une base jetable, charger les migrations de cette branche dans l’ordre lexical et `supabase/seed.sql`. Rejouer avec `psql -v ON_ERROR_STOP=1 -f <fichier>` la [suite Plan](M05_2_plan_surveillance_test.sql) et [la suite 009.4](../../../supabase/tests/database/mission_009_4_msa_plan.sql), avec les catalogues Auth et Storage locaux nécessaires. Les suites utilisent des transactions annulées après vérification. Pour reproduire les courses, reprendre la procédure des deux connexions dans le [dossier M05](M05_2_plan_surveillance.md).

## Raccordement futur au Command Center

Préserver la route privée `/espace/plan`, le droit `plan:R`, le chargement à la demande de `ControlPlanWorkspace` et ses paramètres de contexte et d’acteur. Le futur shell active `planEnabled` quand route et composant sont effectivement raccordés. Le fil numérique peut réutiliser les références stables de `source_controle`, la version exacte et la projection autorisée de `plan_surveillance_lire`. La forme des RPC de lecture du Plan et les droits du shell restent compatibles. Rejouer navigation FR/EN, RPC indisponible et refus sans `plan:R` dans le futur assemblage. [Coordination Command Center](https://github.com/zakariaelhilaly-coder/coreflow360/blob/3ed8fe1/docs/coordination-malak.md)

## Validations non exécutées

Auth/PostgREST réel, Cloud et compilation ou essai Android restent à coordonner. Le démarrage intégralement hors réseau dépend toujours du socle d’authentification. La portée de l’attestation et la politique de reprise des publications historiques restent ouvertes. La branche Plan ne contient ni le candidat APQP de la PR nº 8 ni les changements Quality Intelligence et Command Center des PR nº 10 et nº 11.
