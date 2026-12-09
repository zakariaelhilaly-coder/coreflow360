# Mission 009.5 — APQP connecté

Le [rapport 009.3](mission-009-3-apqp.md) décrit les six anomalies et leurs correctifs.

| Anomalie | Preuve disponible et contrôle API préparé |
| --- | --- |
| APQP-001 | SQL instancie cinq phases, sept livrables et quatre jalons. Contrôle PostgREST des comptages préparé. |
| APQP-002, APQP-004 | Libellés et statuts FR/EN dans la recette UI 009.3. |
| APQP-003 | SQL planifie les cinq phases sur la fenêtre et refuse les dates inversées. Cas équivalents préparés via RPC. |
| APQP-005 | SQL vérifie les dates 9–20 décembre et le périmètre du responsable. Cas équivalents préparés via RPC. |
| APQP-006 | Codes métier du SQL et messages ciblés FR/EN décrits dans la recette 009.3. Le script contrôle les refus RPC. |

Le test SQL APQP passe sur le candidat combiné avec claims simulés. Le script connecté exerce approbation de modèle, création, lecture du catalogue, droits site/tiers, édition concurrente, refus du cycle, gate avec acteurs distincts, et immuabilité de la révision publiée. Le test d’un impact positif dépend d’une caractéristique fictive déjà liée à un document réel de recette.

Après validation du créneau exclusif et du précontrôle sur `q-nexus-test` (`vhctztszenvqumicitxm`), exécuter depuis le worktree lié :

```powershell
node scripts/recette-apqp-0095.mjs --exclusive-window-confirmed
```

Fournir par environnement `QNEXUS_0095_FIXTURE` (chemin hors dépôt), `QNEXUS_0095_PUBLISHABLE_KEY` et `QNEXUS_0095_<ACTEUR>_PASSWORD`. La fixture contient `projectRef`, `siteId`, `productId`, `siteOwnerId`, `accounts` (six adresses fictives en `@example.invalid`) et optionnellement `linkedCharacteristicId`. Les comptes sont `template_author` et `template_approver` avec `modeles:G` au site, `author` en APQP C/R/U, `reviewer` et `approver` en APQP V, `outsider` hors site avec une affectation distincte. Utiliser un site et des données fictives, puis conserver les objets de recette pour l’audit.

Au 9 décembre 2026, le créneau partagé reste en attente. Auth et PostgREST distants restent à exécuter.

Candidat combiné local : Vitest 94/94 (17 fichiers), build réussi, lint sans erreur avec deux avertissements Plan existants. PostgreSQL 17.12 valide aussi l'ordre d'application contrat, candidat Plan, APQP, ainsi que les suites APQP, MSA et SPC.
