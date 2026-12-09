# Mission 009.5 — Contrat MSA–Plan–SPC

Base `b1ffa58`, contrat `175a651`, Plan candidat `478e294`, APQP `f8b4c66`.

| Scénario | Preuve locale | Recette connectée |
| --- | --- | --- |
| R01 | Génération, rejeu et validation des sources dans la suite SQL de Malak | En attente |
| R02 | Types, transitions et séparation des acteurs dans la suite SQL de Malak | En attente |
| R03 | R/U/V Plan sans msa:R selon l’action, verdict à date, expiration, recalibrage à sa date d’effet et preuve V1 figée | En attente |
| R04 | Autorisations SQL, frontières de périmètre et projection opérateur sans preuve privée | Sessions Auth, révocation et suspension à vérifier |
| R05 | Activation SPC refusée si domaine incompatible, confirmation et compatibilité historique couvertes localement | API et politique des anciens Plans à confirmer |
| R06 | Versions publiées, date d’effet et projection opérateur contrôlées par le SQL Plan | API et atelier en attente |

Procédure source et preuves à collecter dans [M05.8A](propositions/malak/M05_8A_recette_finale.md). Le complément R03 se trouve dans `supabase/tests/database/mission_009_4_msa_plan.sql`. Tests effectués sur PostgreSQL local 17.12 avec l’authentification simulée par claims. La migration Plan testée est le SQL du candidat de Malak.

L’intégration recommandée suit #9, #3 après validation de Malak, puis #8 après synchronisation. Confirmer la migration Plan active et le créneau exclusif avec Malak. Le numéro `20261210000500` est proposé entre `20261210000400` (contrat) et `20261211000100` (APQP).

Dans un worktree lié exclusivement à `q-nexus-test` (`vhctztszenvqumicitxm`), vérifier une sauvegarde disponible et consigner hors dépôt son `projectRef`, `reference`, `status` (`available`) et `checkedAt`. Le script ci-dessous vérifie la cible et l’ordre restant au dry-run. Comparer le candidat SQL avec le fichier de migration final et arrêter en cas d’écart de cible, de sauvegarde, de numéro ou de contenu.

```powershell
./scripts/check-0095-preflight.ps1 -Worktree <worktree> -Supabase <cli> -BackupReceipt <json> -ApprovedPlanMigration <fichier.sql> -ExclusiveWindowConfirmed
```

Au 9 décembre 2026, le créneau reste en attente. Aucune intervention sur la base Cloud.

Candidat combiné local : Vitest 94/94 (17 fichiers), build réussi, lint sans erreur avec deux avertissements Plan existants. PostgreSQL 17.12 valide aussi l'ordre d'application contrat, candidat Plan, APQP, ainsi que les suites APQP, MSA et SPC.
