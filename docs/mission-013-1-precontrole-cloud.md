# Mission 013.1 — Précontrôle Cloud du Plan de surveillance

**Mission clôturée.** Le dry-run Cloud exécuté par Zakaria depuis PowerShell local a réussi. L’application des migrations attend une autorisation distincte. [Procédure 013.2](mission-013-2-activation-plan.md)

| Contrôle | État |
| --- | --- |
| Candidat isolé | Plan `9ad6ac3`, Develop `54e935b`. Les sept références annoncées concordent après fetch. |
| Coordination et cible | Créneau exclusif confirmé. La CLI et le fichier de liaison du worktree confirment `q-nexus-test` (`vhctztszenvqumicitxm`). |
| Sauvegarde et inventaire Cloud | Réussis via le Session Pooler. Les trois SHA-256 concordent. Neuf objets Storage inventoriés. |
| Restauration de la sauvegarde Cloud | Réussie dans `supabase/postgres:17.12.0.006` avec les quatre extensions de l’archive, dont `supabase_vault`. |
| Historique Cloud | Les 27 versions du reçu, de la base restaurée et du candidat Plan concordent exactement. |
| Données, rôles et RLS | 117 jeux de données comparés par empreinte des lignes, états des séquences identiques, 16 rôles avec attributs et appartenances concordants, 76 définitions de politiques identiques sur une base comptant 98 tables sous RLS. |
| Storage | 9 fichiers sur 9 conformes à l’inventaire Cloud par taille et ETag. SHA-256 et manifeste privés enregistrés. Reçu Storage généré. |
| Dry-run Cloud | Réussi via le Session Pooler avec Supabase CLI 3.5.0. La sortie communiquée confirme la cible `vhctztszenvqumicitxm`, `DryRunOnly=True`, `HistoryCount=27` et les deux migrations attendues dans l’ordre. Le script a validé le code de sortie et le JSON malgré un avertissement stderr. |

Le worktree contient 29 migrations. Le dry-run a listé uniquement `20261210000400_msa_plan_contract.sql` puis `20261210000500_plan_surveillance.sql`. Aucune migration distante appliquée. [Recette M05.8B](propositions/malak/M05_8B_finalisation.md) · [Coordination sur la branche Mobile](https://github.com/zakariaelhilaly-coder/coreflow360/blob/3a40311/docs/coordination-malak.md)

La vérification des politiques compare les listes de rôles sans tenir compte de leur ordre. PostgreSQL a réordonné cinq listes au réexport, sans changer leurs membres. Le reçu et les exports de comparaison sont conservés avec la sauvegarde privée.

## Rejouer le précontrôle

1. Confirmer que le créneau exclusif est toujours ouvert et vérifier la liaison du worktree avec `Get-Content supabase/.temp/project-ref`. Télécharger le certificat CA du projet depuis le tableau de bord Supabase. Préparer le chemin vers les outils PostgreSQL natifs (`$PgBin`), le certificat (`$Ca`), la CLI (`$Cli`) et un dossier vide (`$Backup`) sous `$env:LOCALAPPDATA/QNexus0131`. Vérifier les droits du dossier avant de l’utiliser pour des données Cloud.
2. Exécuter la sauvegarde depuis le PowerShell local. Saisir le mot de passe dans l’invite masquée. Ajouter `-PoolerHost $Pooler` si la connexion directe est indisponible, après avoir relevé l’hôte du pooler de session dans le tableau de bord du projet.

```powershell
./scripts/precontrole-0131.ps1 -Phase Backup -PgBin $PgBin -BackupDirectory $Backup -RootCertificate $Ca -ExclusiveWindowConfirmed
```

3. Télécharger les objets inventoriés depuis le tableau de bord avec un compte disposant déjà des droits de lecture. Placer uniquement ces fichiers dans le sous-dossier privé `storage-inbox`. Le script vérifie les tailles et ETags, puis calcule les SHA-256 et écrit le manifeste privé et le reçu. Cette vérification a réussi sur neuf fichiers fictifs.

```powershell
./scripts/check-0131-storage.ps1 -BackupDirectory $Backup -Inbox (Join-Path $Backup 'storage-inbox') -ExclusiveWindowConfirmed
```

4. Restaurer l’archive existante dans l’image Supabase PostgreSQL 17. Le conteneur est jetable, sans réseau, sans port publié, avec la sauvegarde montée en lecture seule. La restauration s’arrête à la première erreur SQL. Les rôles sont sauvegardés sans leurs mots de passe. Le rôle `supabase_admin` sert de rôle initial afin de conserver les auteurs des octrois de droits de l’archive.

```powershell
docker pull supabase/postgres:17.12.0.006
./scripts/check-0131-restore-docker.ps1 -BackupDirectory $Backup
```

5. Exécuter le dry-run après validation de la restauration et de Storage. Saisir le mot de passe dans l’invite locale masquée.

```powershell
./scripts/precontrole-0131.ps1 -Phase DryRun -PgBin $PgBin -BackupDirectory $Backup -RootCertificate $Ca -Supabase $Cli -PoolerHost aws-0-eu-west-1.pooler.supabase.com -ExclusiveWindowConfirmed
```

Le script arrête le précontrôle si la liaison, l’historique, les empreintes ou la liste des migrations attendues divergent. Garder archives, journaux et justificatifs hors Git. Toute application distante requiert la validation du rapport.

Avec la CLI Supabase 3.5.0, le script sélectionne explicitement `--remote=vhctztszenvqumicitxm` et impose `--dry-run`. Sous Windows PowerShell 5.1, les diagnostics stderr sont séparés du JSON. Un code natif non nul, un JSON invalide ou une réponse incohérente bloque la recette.
