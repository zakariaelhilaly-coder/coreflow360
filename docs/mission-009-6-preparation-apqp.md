# Mission 009.6 — Préparation de la clôture APQP

La PR #8 reprend `develop@54e935b`, qui contient le contrat MSA–Plan–SPC de la PR #9. Depuis la recette locale 009.5, le delta de develop comprend le contrat, son test, le précontrôle et le suivi de clôture. Les résolutions du candidat `test/mission-009-5@f68f949` servent de référence pour les quatre fichiers de suivi. Le code de l’espace de travail conserve les droits de la branche APQP et les modules déjà intégrés. La résolution spécifique au Plan reste dans le candidat de recette jusqu’à l’intégration du Plan. Le dernier candidat Plan observé est `478e294`.

## Migrations et accès

| Ordre | Migration | État de la branche #8 |
| --- | --- | --- |
| 1 | `20261210000400_msa_plan_contract.sql` | Présente via develop |
| 2 | `20261210000500` | Numéro réservé avec Malak. Attendre son fichier M05.8B validé. |
| 3 | `20261211000100_apqp_integration.sql` | Présente. Application distante suspendue jusqu’à coordination du Plan. |

La vérification locale porte sur les fichiers et leur ordre. L’état du registre de migrations distant, la disponibilité d’une sauvegarde et le résultat du dry-run restent à confirmer sur `q-nexus-test` après coordination du lancement. Aucune commande Supabase distante pendant cette préparation.

## Recette connectée à reprendre

1. Préparer un worktree de recette isolé avec les trois migrations dans l’ordre ci-dessus. Faire confirmer le candidat Plan et l’exclusivité du créneau. Vérifier le lien vers `q-nexus-test` (`vhctztszenvqumicitxm`) avant chaque commande distante. Consigner la référence d’une sauvegarde disponible hors dépôt.
2. Exécuter `scripts/check-0095-preflight.ps1` avec le fichier Plan validé, le reçu de sauvegarde et le créneau confirmé. Le script vérifie la cible, la sauvegarde déclarée et l’ordre au dry-run. Arrêter si la cible, la sauvegarde, les fichiers ou le registre divergent.
3. Après autorisation et application dans l’ordre, utiliser les comptes et données fictifs décrits dans le [rapport APQP 009.5](mission-009-5-apqp.md). Préparer un responsable du site, un membre tiers et une caractéristique synthétique déjà liée pour tester la visibilité d’un impact réel.
4. Depuis ce worktree, lancer `node scripts/recette-apqp-0095.mjs --exclusive-window-confirmed`. Consigner les cas passés, les refus et les éventuels écarts, sans mots de passe, tokens ni clés. Reprendre les vérifications UI FR/EN APQP-002/004 avec une session connectée. Demander la validation de la PR #8 après recette.

## Préparation de la prochaine mission Quality Command Center

Cadrer le périmètre après la clôture APQP. Recenser dans le CDC et la V0.5 les vues et décisions attendues, puis inventorier les événements, états et droits déjà exposés par APQP, Plan, MSA et SPC. Pour chaque indicateur proposé, préciser la source, le périmètre autorisé, la fraîcheur et le lien vers l’objet métier. Préparer une matrice rôle × scénario avec au moins une frontière de site et un cas de données indisponibles. Le cadrage et ses critères de recette sont le point de départ de la mission suivante.

## Contrôles exécutés

- Vitest : 67/67 sur 15 fichiers. Lint réussi. Build réussi avec avertissement de taille de bundle.
- PostgreSQL local 17.12 : suite APQP et deux sessions concurrentes validées, avec erreur 40001 sur l’écriture périmée. Les tests R01–R06 et la recette combinée 009.5 déjà validés restent la référence.
- Syntaxe des scripts de précontrôle et de recette valide. Aucun doublon de numéro dans les migrations locales. Contrôle distant et recette Auth/PostgREST à exécuter après la coordination Plan.
