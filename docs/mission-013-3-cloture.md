# Mission 013.3 — Validation finale du candidat Q-NEXUS

## Recette Cloud Plan

`q-nexus-test` (`vhctztszenvqumicitxm`) contient les 29 versions confirmées en 013.2. R01–R06 attendent les comptes fictifs, à créer par un administrateur autorisé. Une fois les comptes disponibles, vérifier les appels avec de vrais JWT distincts et une clé publique du projet. [Scénarios et critères R01–R06](mission-013-2-activation-plan.md)

1. Créer les identités fictives via le parcours administrateur existant, dans le projet de test exclusivement. Affecter via Q-NEXUS les droits et périmètres autorisés sur un jeu de recette identifié. Préparer un rédacteur, un vérificateur, un approbateur habilité à publier, un opérateur Plan R sans `msa:R` et les cas négatifs hors périmètre, suspendu et révoqué. Préparer les preuves MSA et les contextes SPC nécessaires. Conserver les références et identifiants d’accès localement.
2. Connecter les acteurs séparément, puis appeler les RPC existantes de Plan depuis leurs sessions. Reprendre les assertions de la recette SQL comme critères. L’identité de chaque appel provient d’Auth, sans session privilégiée pour simuler les acteurs. Relever l’heure serveur pour la date d’effet et les codes de refus. Publier uniquement les résultats expurgés par scénario.

## Candidat intégré et décision de fusion

Malak annonce `integration/mission-013@f9a3972`, 39 migrations et un passage SQL APQP → AMDEC → Plan → MSA → SPC → PPAP réussi, avec l’élément 7 raccordé au Plan publié applicable. La branche reste à récupérer après publication.

1. Vérifier le SHA distant et le rapport M06.7. Comparer les têtes approuvées et le candidat sur les migrations, routes, droits/RLS, Edge et contrats intermodules. Pour une branche intégrée par reprise de commits, comparer les changements effectifs même si le SHA source est absent de l’ascendance. Relever uniquement pertes fonctionnelles, conflits de migrations, écarts de sécurité ou régressions bloquantes.
2. Réutiliser la preuve SQL M06.7 pour le SHA correspondant. Après résolution des éventuels écarts bloquants, exécuter une fois les contrôles nécessaires sur le candidat final, puis vérifier le résultat Cloud R01–R06 avant la décision. Soumettre les SHA, l’ordre proposé et les preuves à validation. Préparer la PR #3 à sa tête exacte et examiner les contrôles GitHub avant toute fusion.
3. Distinguer autorisation de fusion Git et autorisation de déploiement. Pour un déploiement ultérieur, confirmer l’environnement, la disponibilité de la sauvegarde et la procédure de retour. Comparer l’historique réel au candidat, prendre en compte les 29 versions déjà présentes sur la base de test et exiger un dry-run correspondant exactement au delta prévu. Arrêter en cas d’écart.

## Préparation sans changement Cloud

| Lot | Préparation et contrôle d’acceptation |
| --- | --- |
| Moteur MSA Python permanent | Réserver un hôte d’équipe ou un service géré compatible Python 3.12 et proche de l’environnement cible. Installer `backend/msa-python/requirements.txt` et superviser `server.py` sur `127.0.0.1:8181`. Placer un proxy TLS à URL stable devant `/v1/analyze`. Garder le token aléatoire dans le gestionnaire de secrets des deux côtés, avec `MSA_ENGINE_URL` et `MSA_ENGINE_TOKEN` côté Edge. Limiter taille et concurrence, sans journaliser les corps. Valider `/health` côté exploitation, le refus sans token et le recalcul Edge via un acteur Auth sur données fictives. Garder la version et la configuration précédentes pour le retour. [Guide du moteur](../backend/msa-python/README.md) |
| Web Q-NEXUS | Construire `dist/` depuis le SHA validé avec `npm ci` puis `npm run build`. Fournir au build uniquement l’URL Supabase et la clé publique de l’environnement. Prévoir le fallback SPA pour les routes directes, la mise à jour PWA et la révision des redirections Auth pour le domaine approuvé. Tester connexion, liens directs, routes des modules, démarrage atelier et reprise de la version précédente. Garder les secrets du moteur et les clés privilégiées côté serveur. |

Le domaine, l’hébergeur, la cible de livraison et les autorisations restent à confirmer avant publication web, création de secrets ou modification d’infrastructure. Aucun changement Cloud réalisé dans cette préparation.
