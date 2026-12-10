# Mission 013.1 — Précontrôle Cloud du Plan de surveillance

| Contrôle | État |
| --- | --- |
| Candidat isolé | Plan `9ad6ac3`, Develop `54e935b`. Les sept références annoncées concordent après fetch. |
| Coordination et cible | Créneau exclusif confirmé. La CLI et le fichier de liaison du worktree confirment `q-nexus-test` (`vhctztszenvqumicitxm`). |
| Sauvegarde et inventaire Cloud | En attente du certificat CA et de la saisie locale PostgreSQL. |
| Restauration de la sauvegarde Cloud | En attente de l’archive Cloud. |
| Historique Cloud | 27 versions attendues. Comparaison distante en attente. |
| Dry-run Cloud | En attente de la sauvegarde et de sa vérification. |

Le worktree contient 29 migrations. Les deux seules migrations attendues après les 27 versions de référence sont, dans l’ordre, `20261210000400_msa_plan_contract.sql` puis `20261210000500_plan_surveillance.sql`. Aucune migration distante appliquée. [Recette M05.8B](propositions/malak/M05_8B_finalisation.md) · [Coordination sur la branche Mobile](https://github.com/zakariaelhilaly-coder/coreflow360/blob/3a40311/docs/coordination-malak.md)

Essai local réussi avec PostgreSQL 17.12 sur une archive fictive et ses rôles. Les 27 entrées d’historique et l’inventaire Storage vide ont été retrouvés après restauration.

## Rejouer le précontrôle

1. Confirmer que le créneau exclusif est toujours ouvert et vérifier la liaison du worktree avec `Get-Content supabase/.temp/project-ref`. Télécharger le certificat CA du projet depuis le tableau de bord Supabase. Préparer le chemin vers les outils PostgreSQL natifs (`$PgBin`), le certificat (`$Ca`), la CLI (`$Cli`) et un dossier vide (`$Backup`) sous `$env:LOCALAPPDATA/QNexus0131`. Vérifier les droits du dossier avant de l’utiliser pour des données Cloud.
2. Exécuter la sauvegarde depuis le PowerShell local. Saisir le mot de passe dans l’invite masquée. Ajouter `-PoolerHost $Pooler` si la connexion directe est indisponible, après avoir relevé l’hôte du pooler de session dans le tableau de bord du projet.

```powershell
./scripts/precontrole-0131.ps1 -Phase Backup -PgBin $PgBin -BackupDirectory $Backup -RootCertificate $Ca -ExclusiveWindowConfirmed
```

3. Si l’inventaire contient des objets Storage, en copier les contenus séparément avec un accès de lecture autorisé. Vérifier chaque objet par couple bucket/clé, sa taille et son empreinte lorsque disponible. Conserver le manifeste de vérification hors Git. Après vérification complète, créer `storage-receipt.json` dans le dossier privé avec `projectRef`, `inventoryHash` (SHA-256 de `storage.csv`) et `verifiedObjects` (nombre vérifié).
4. Restaurer sur une instance PostgreSQL locale jetable avec la même version majeure et les extensions requises par l’archive. Les rôles sont sauvegardés sans leurs mots de passe. Les abonnements logiques sont conservés dans l’archive et exclus de la restauration locale pour éviter les connexions externes.

```powershell
./scripts/check-0131-restore.ps1 -PgBin $PgBin -BackupDirectory $Backup
```

5. Exécuter le dry-run après validation de la restauration et de Storage. Ajouter le même `-PoolerHost $Pooler` si nécessaire.

```powershell
./scripts/precontrole-0131.ps1 -Phase DryRun -PgBin $PgBin -BackupDirectory $Backup -RootCertificate $Ca -Supabase $Cli -ExclusiveWindowConfirmed
```

Le script arrête le précontrôle si la liaison, l’historique, les empreintes ou la liste des migrations attendues divergent. Garder archives, journaux et justificatifs hors Git. Toute application distante requiert la validation du rapport.
