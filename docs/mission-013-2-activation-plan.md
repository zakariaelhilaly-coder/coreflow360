# Mission 013.2 — Activation contrôlée et recette Cloud du Plan

**Activation Cloud vérifiée. Recette Auth/PostgREST exécutée sur les sept acteurs Atlas, avec écarts ouverts.** Cible unique `q-nexus-test` (`vhctztszenvqumicitxm`). La sauvegarde, la restauration et Storage ont été validés en 013.1. [Rapport 013.1](mission-013-1-precontrole-cloud.md)

Le créneau exclusif et la couverture de la sauvegarde ont été reconfirmés. Les reçus privés, les SHA-256 de l’archive, des rôles, de l’inventaire et des neuf fichiers Storage concordent. Le dry-run 013.2 depuis PowerShell local a confirmé la cible, les 27 versions et les deux migrations dans l’ordre ci-dessous. L’application locale a ensuite réussi sans erreur. La sortie communiquée de `VerifyApplied` confirme `AppliedHistoryVerified=True`, `HistoryCount=29` et `Applied={20261210000400, 20261210000500}`. Les preuves de migration et la recette Auth/PostgREST sont suivies séparément.

## Conditions avant toute application

1. Obtenir l’autorisation finale et reconfirmer avec Malak le créneau exclusif jusqu’à la fin des vérifications. Identifier les sessions Auth et les données de recette autorisées à l’avance.
2. Après fetch, relever les têtes de `develop`, de la PR Plan et de la branche de recette. Depuis le worktree isolé et propre, confirmer que la liaison contient exactement `vhctztszenvqumicitxm`. Comparer les blobs des migrations du candidat avec ceux validés ci-dessous et examiner tout changement intervenu depuis le candidat Plan `9ad6ac3`. Toute divergence qui affecte la recette nécessite une décision avant application.
3. Vérifier les SHA-256 de l’archive, des rôles et de l’inventaire contre le reçu de sauvegarde. Vérifier que le reçu Docker porte la même empreinte d’archive et les comptes attendus, et que le reçu Storage correspond au SHA-256 de l’inventaire. Relire le manifeste privé et vérifier la présence et les SHA-256 des neuf copies. Confirmer que la sauvegarde reste représentative de l’état courant en examinant les interventions et écritures intervenues depuis sa capture. Si l’intégrité, la disponibilité ou la couverture de la sauvegarde a changé, suspendre l’application et documenter le besoin de renouvellement.
4. Relancer uniquement `scripts/precontrole-0131.ps1 -Phase DryRun` selon la commande du rapport 013.1, dans le créneau confirmé. Le script contrôle le registre PostgreSQL exact via le Session Pooler, port 5432 et certificat CA, ainsi que la cible et la liste proposée par la CLI. Attendre exactement 27 versions existantes, les deux migrations ci-dessous dans cet ordre, aucun seed et aucun rôle. Toute divergence impose un arrêt.

| Ordre | Migration | Blob Git validé |
| --- | --- | --- |
| 1 | `20261210000400_msa_plan_contract.sql` | `3ab614c96c76a3f426cd0819bb2f7124e34c767b` |
| 2 | `20261210000500_plan_surveillance.sql` | `aa4ea74d0d6ef0df471d45bdeaf97644a91182fe` |

## Application et contrôle immédiat

Après franchissement des quatre conditions, revérifier la liaison et la liste proposée juste avant confirmation. Depuis le même worktree, utiliser la CLI 3.5.0 validée et le mot de passe PostgreSQL local, saisi en mode masqué. Garder la confirmation interactive de la CLI.

```powershell
# À exécuter uniquement après autorisation finale et nouveau dry-run conforme.
if ((Get-Content supabase/.temp/project-ref -Raw).Trim() -cne 'vhctztszenvqumicitxm') {
  throw 'Le worktree ne cible pas q-nexus-test.'
}
$password = Read-Host 'Mot de passe PostgreSQL de q-nexus-test' -AsSecureString
$previous = [Environment]::GetEnvironmentVariable('SUPABASE_DB_PASSWORD', 'Process')
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
try {
  $env:SUPABASE_DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  $previousPreference = $ErrorActionPreference
  try {
    $ErrorActionPreference = 'Continue'
    & $Cli db push --remote=vhctztszenvqumicitxm
    $exitCode = $LASTEXITCODE
  } finally { $ErrorActionPreference = $previousPreference }
  if ($exitCode -ne 0) { throw "Application interrompue (code $exitCode). Vérifier le registre." }
  ./scripts/precontrole-0131.ps1 -Phase VerifyApplied -PgBin $PgBin -BackupDirectory $Backup `
    -RootCertificate $Ca -PoolerHost aws-0-eu-west-1.pooler.supabase.com `
    -DatabasePassword $password -ExclusiveWindowConfirmed
} finally {
  [Environment]::SetEnvironmentVariable('SUPABASE_DB_PASSWORD', $previous, 'Process')
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $password.Dispose()
}
```

Le mode `VerifyApplied` exige les 29 versions exactes, avec le contrat puis le Plan en fin de registre. Il réutilise le mot de passe masqué de l’application et la connexion TLS de vérification en lecture seule. Les cas simulés confirment l’acceptation des 29 versions, le rejet des 27 versions après application et le maintien du dry-run 27 + 2. Vérifier ensuite la disponibilité des RPC via PostgREST, les droits Plan et la projection au poste. Si l’application s’interrompt, relever l’historique effectivement inscrit et les objets concernés avant toute autre action. Toute reprise, réparation ou restauration distante nécessite une validation explicite. Aucun reset ni déploiement d’un autre module dans ce créneau.

## Recette Auth/PostgREST R01–R06

Reprendre le jeu de scénarios de Malak, avec des sessions Auth distinctes et les vrais appels PostgREST de `control-plan-service.ts`. Utiliser des données de recette identifiées. Vérifier que les appels positifs et négatifs utilisent le JWT de l’acteur concerné, avec un appel anonyme pour R04. Relever codes et états avant/après, heure serveur et références de preuve expurgées. La mise en place des acteurs utilise les parcours autorisés existants. [R01–R06 de M05.8A](propositions/malak/M05_8A_recette_finale.md) · [Résultats locaux M05.8B](propositions/malak/M05_8B_finalisation.md)

| Scénario | Passage Cloud et critères |
| --- | --- |
| R01 · Génération | Depuis une PFMEA approuvée, vérifier la provenance et la révision 4M exacte, le rejeu sans doublon et le conflit d’écriture concurrente. Refuser les sources brouillon, ambiguës, manquantes et hors projet. |
| R02 · Versions | Parcourir les quatre types de Plan, les champs requis et les critères Safe Launch. Vérifier soumission, vérification, refus motivé, approbation et publication par acteurs habilités. Réviser sans modifier la version publiée ni son historique. |
| R03 · Qualification | Contrôler la preuve MSA applicable au tuple exact et à la date de décision. Tester preuve absente, refusée, conditionnelle et expirée à la borne. Vérifier qu’un réétalonnage actualise le verdict courant et préserve les références historiques. |
| R04 · Droits | Vérifier Plan R/U/V avec sessions distinctes sans `msa:R`. Refuser accès anonyme, hors périmètre, membre suspendu et session révoquée. L’opérateur lit uniquement la projection de son poste autorisé sans accès aux preuves privées ni modification de l’audit. |
| R05 · Domaine SPC | Refuser dès l’activation un domaine absent ou incompatible, accepter le domaine concordant puis revérifier la confirmation et l’applicabilité lors du passage à V2. Contrôler la lecture des cas historiques. |
| R06 · Publication au poste | Programmer V2 puis relever la version et les lignes visibles avant, à et après la date d’effet serveur. Vérifier le retrait du poste exclu, l’absence de doublons et la minimisation de la projection opérateur. |

Clôturer la recette avec le résultat de chaque scénario, les écarts et la décision de poursuite. Conserver les justificatifs sensibles hors Git.

### Résultat Cloud du 11 décembre 2026

Les sept identités existantes se sont authentifiées réellement depuis le coffre DPAPI. Le script `check-0132-sessions.ps1` a vérifié les contextes effectifs et utilisé le Plan fictif réservé à cette recette. Aucun jeton ni détail privé publié.

| Scénario | Observations Cloud | Reste à vérifier en Cloud |
| --- | --- | --- |
| R01 | Une ligne générée depuis la PFMEA approuvée, avec provenance, opération et révision exactes. Écriture périmée rejetée par `40001` et rejeu accepté. | Course simultanée et variantes de sources invalides couvertes localement. |
| R02 | Quatre types créés et relus. Safe Launch sans critère rejeté. Soumission, vérification, approbation distinctes, publication et refus de modification du publié confirmés. Le même vérificateur ne peut pas approuver. | Refus motivé et révision du publié dans la suite locale. |
| R03 | Qualification courante acceptée et expiration confirmée à la borne exacte de l’étalonnage. La preuve Atlas renvoyée pour ce contrôle ne contient pas d’étude MSA applicable. | Fixture d’étude applicable pour isoler méthode, domaine, rejet, statut conditionnel et réétalonnage. |
| R04 | Anonyme et hors périmètre refusés, projet propre permis. Opérateur Plan R sans MSA R, RPC de qualification privée refusée, projection du poste sans preuves privées. JWT de l’acteur révoqué refusé après déconnexion Auth. | Suspension pendant une session existante et autres cas négatifs de la suite locale. |
| R05 | Edge refuse domaine vide et incompatible en HTTP 422, accepte le domaine conforme en HTTP 201. L’activation de recette utilise une référence distincte avec une décision de comparabilité explicite, requise par les configurations existantes. | Confirmation avec configuration incompatible et reprise des cas historiques. |
| R06 | Reporté. | Créer le second poste par le référentiel APQP une fois le lot autorisé et appliqué. |

### Compléments après promotion Vercel

- R06 réussi via les sessions Auth Atlas. V1 est restée visible au premier poste avant l’heure d’effet serveur. Après l’effet, V2 est apparue au second poste avec une seule ligne et V1 a été retirée du premier. La révision du publié est également vérifiée pour R02. Le premier essai avait laissé un brouillon V2 après un rejet JSON. La reprise a conservé le brouillon et transmis les corps explicitement en UTF-8.
- R01 a rejeté une PFMEA inconnue sans modifier le brouillon. R02 a rejeté le refus sans motif puis enregistré un refus motivé sur un brouillon distinct.
- Le SHA `83f1bc7` porte le statut GitHub Vercel `success`. La route Plan, un asset JavaScript et le service worker répondent sur l’origine définitive. Le rattachement de l’alias au SHA est confirmé par Zakaria. Les en-têtes publics vérifiés ne fournissent pas le SHA.

La sauvegarde 013.1 est antérieure aux nouvelles écritures de cette recette. Le précontrôle final doit capturer l’état 29 versions actualisé, restaurer et vérifier Storage, puis comparer le dry-run au lot exact de 12 migrations.

Le lot a ensuite été appliqué et les 41 versions confirmées par Zakaria et Aya. Le smoke test après activation obtient HTTP 200 pour APQP, AMDEC, Plan, MSA, SPC et PPAP depuis une seule session réelle Qualité Atlas. `check-0132-sessions.ps1 -ProvisionStation` crée ou retrouve le deuxième poste fictif via l’administrateur Atlas. `-StationTransition` crée la révision du Plan de recette, programme V2 à partir de l’heure serveur et contrôle les deux postes avant et après l’effet. Les appels mobiles R07–R10 et les cas Cloud R01–R05 encore ouverts restent séparés.

### Déblocage des comptes et des données

Depuis le worktree de recette, préparer un fichier `%LOCALAPPDATA%/QNexus0131/auth-0132.json` hors Git. Renseigner les UUID des projets fictifs depuis les référentiels Q-NEXUS, ainsi que sept adresses de boîtes de test contrôlées. Le projet hors périmètre peut être sur le même site avec une affectation limitée à ce projet. Le compte administrateur doit déjà disposer de `comptes:G` sur les sites concernés.

```json
{
  "projectRef": "vhctztszenvqumicitxm",
  "site": "<UUID du site fictif>",
  "project": "<UUID du projet fictif>",
  "otherSite": "<UUID du site du projet hors périmètre>",
  "otherProject": "<UUID du projet hors périmètre>",
  "accounts": {
    "author": "redacteur@example.invalid", "reviewer": "verificateur@example.invalid",
    "approver": "approbateur@example.invalid", "operator": "operateur@example.invalid",
    "outsider": "hors-perimetre@example.invalid", "suspended": "suspendu@example.invalid",
    "revoked": "revoque@example.invalid"
  }
}
```

1. Lancer `Inspect` avec la clé publique de `q-nexus-test` et le mot de passe administrateur saisis aux invites masquées. Le script utilise une vraie session Auth et le même annuaire que l’interface.
2. Lancer `Invite` pour les comptes absents. Le script passe par `inviter-utilisateur`. Accepter les invitations dans les boîtes contrôlées, puis terminer l’inscription et vérifier l’état actif dans Administration → Utilisateurs. Si le parcours d’invitation répond 503, faire vérifier son déploiement, son activation et sa redirection par l’administrateur. Conserver le blocage tant que le parcours autorisé est indisponible.
3. Lancer `Assign` puis `Inspect`. Les affectations restent limitées aux projets fictifs. Les rôles sont Méthodes pour le rédacteur, Qualité pour le vérificateur et l’approbateur distincts, et Opérateur pour les quatre autres comptes. Le script signale toute affectation inattendue visible dans les annuaires choisis. Vérifier également les contextes effectifs `contexte_nexqual` de chaque acteur avant les essais, notamment l’absence de `msa:R` pour l’opérateur et l’absence du projet cible pour le profil hors périmètre.
4. Pendant R04, ouvrir d’abord la session du compte à suspendre. Exécuter `Suspend` seulement au moment de l’essai. Pour le compte à révoquer, ouvrir une session dédiée, effectuer un appel témoin autorisé, puis utiliser la déconnexion Auth de cette session et comparer le comportement de l’appel avec le JWT de cette session gardé en mémoire par le client de recette. Les autres acteurs utilisent des sessions séparées.

```powershell
$manifest = Join-Path $env:LOCALAPPDATA 'QNexus0131/auth-0132.json'
./scripts/prepare-0132-auth.ps1 -Manifest $manifest -Phase Inspect
# Puis, selon le résultat et après la confirmation des invitations
./scripts/prepare-0132-auth.ps1 -Manifest $manifest -Phase Invite
./scripts/prepare-0132-auth.ps1 -Manifest $manifest -Phase Assign
```

Les fixtures doivent être sélectionnées ou saisies via les parcours normaux du projet de recette. Pour R01–R02, préparer une PFMEA approuvée contenant prévention et détection, les cas de révision applicables et un brouillon de rejet distinct. Pour R03–R05, relever la révision, la méthode, les domaines compatibles et incompatibles, les instruments et les preuves MSA datées, dont l’expiration et le réétalonnage. Pour R05–R06, prévoir une configuration SPC de recette et deux postes autorisés pour observer V1 et la bascule V2. Utiliser le tableau R01–R06 et la recette de Malak pour les valeurs et transitions. Conserver les références de fixtures hors Git.

Les quatre modes du script ont été vérifiés avec des réponses Auth/PostgREST simulées. Le passage Cloud attend la session administrateur et les références du périmètre fictif.

### Préparation Atlas

Aya a confirmé les 29 migrations et identifié les fixtures Atlas disponibles. Le manifeste local `auth-0132.json` contient les UUID du site et des deux projets. Les sept adresses contrôlées restent à renseigner. Le périmètre comprend une PFMEA approuvée, deux études MSA, trois configurations SPC et un poste.

- `inviter-utilisateur` a été déployée exclusivement sur `q-nexus-test`. La CLI confirme la version 1, le statut `ACTIVE` et `verify_jwt=True`.
- Les paramètres `QNEXUS_EMAIL_INVITES` et `NEXQUAL_APP_URL` sont absents. Attendre la confirmation du domaine HTTPS de recette autorisé pour `/invitation` avant d’activer le parcours.
- L’administrateur applicatif Atlas doit retrouver une identité Auth confirmée et non bannie portant le même UUID, via l’administration Auth autorisée. Si l’identité manque, valider le parcours de bootstrap prévu pour ce compte avant de provisionner les acteurs.
- Le poste est exposé en lecture aux rôles applicatifs dans le schéma déployé. Aucun parcours d’écriture applicatif existant n’a été identifié pour le deuxième poste R06. Attendre le parcours autorisé ou un autre poste Atlas déjà autorisé. Aucun accès privilégié utilisé pour insérer la fixture.

### Provisionnement Auth Admin exceptionnel

Pour la recette fonctionnelle, le provisionnement direct remplace l’attente des courriels. Sur le poste Windows de l’administrateur, préparer une boîte fictive contrôlée acceptant les alias avec `+`, ou renseigner les sept adresses contrôlées existantes dans le manifeste. Le script renseigne les alias manquants et crée uniquement les comptes absents via l’API officielle Auth Admin, avec confirmation individuelle. Pour un compte réutilisé, saisir son mot de passe existant si le coffre ne le contient pas déjà. Aucun mot de passe de compte existant n’est réinitialisé. [Supabase Auth Admin createUser](https://supabase.com/docs/reference/javascript/auth-admin-createuser)

```powershell
$manifest = Join-Path $env:LOCALAPPDATA 'QNexus0131/auth-0132.json'
./scripts/provision-0132-auth.ps1 -Manifest $manifest
./scripts/prepare-0132-auth.ps1 -Manifest $manifest -Phase Attach
```

La première commande demande la clé secrète de `q-nexus-test` à l’invite masquée. Elle est utilisée exclusivement pour Auth Admin. Les mots de passe sont chiffrés par DPAPI dans `auth-0132-passwords.dpapi.json`, à côté du manifeste hors Git. Le fichier se lit sous le même utilisateur Windows et sur le même poste. S’assurer que ce dossier privé appartient à l’utilisateur autorisé.

Sous PowerShell 5.1, utiliser `provision-0132-auth.ps1 -Manifest $manifest -ProbeOnly` pour vérifier le GET Auth Admin sans modifier les fichiers ou créer de compte. Le script utilise un User-Agent non navigateur et transmet la clé secrète uniquement dans `apikey`. Le mode de provisionnement exige aussi la réussite de ce GET avant toute création. Le correctif a été vérifié sur un transport simulé, y compris l’arrêt sans écriture après un GET refusé. [Diagnostic 401 Supabase](https://supabase.com/kb/troubleshooting/auth-error-401-unauthorized_missing_api_key-on-admin-endpoints-ac2afd)

La seconde commande ouvre une session Zakaria avec la clé publique et son mot de passe masqué. Elle utilise `inviter-utilisateur` sur les identités déjà confirmées pour enregistrer l’appartenance et son audit, puis active et affecte les membres par les RPC Q-NEXUS. Le script vérifie l’UUID Auth contre l’annuaire avant toute affectation et s’arrête en cas d’écart. La réception de courriels d’invitation reste une recette distincte.

Provisionnement, rejeu idempotent et rattachement de sept acteurs vérifiés avec des réponses simulées. Le passage Cloud attend la saisie locale de l’administrateur. Jouer R01–R05 après vérification des sessions réelles. R06 est reporté après activation du parcours APQP.

## Préparation de la mission 013.3

GitHub affiche la PR #3 ouverte, hors brouillon et fusionnable à la tête `2002f11` vers `develop@54e935b`. La tête ajoute uniquement un rapport local au candidat de recette `9ad6ac3`. [PR #3](https://github.com/zakariaelhilaly-coder/coreflow360/pull/3) · [Rapport M05.9B de Malak](https://github.com/zakariaelhilaly-coder/coreflow360/blob/2002f11dfbc4cc7c23ff8c4bf0608493a4b09dbd/docs/propositions/malak/M05_9B_recette_finale_plan.md)

Avant toute fusion, clore R01–R06, vérifier les contrôles et revues de la tête exacte et comparer toute nouvelle modification aux preuves de recette. Demander l’autorisation de fusion de cette tête. Après autorisation et fusion, vérifier le SHA distant de `develop` et préparer la synchronisation des branches dépendantes, dont APQP. La recette Android Plan et les écarts relevés par Malak restent à qualifier selon le périmètre de 013.3. Aucune fusion effectuée.
