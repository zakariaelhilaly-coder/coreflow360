# Recette Supabase Cloud — Mission 003.C

Projet de développement ciblé par référence explicite `ewiwelqvprrddvuxzccr` (`coreflow360-dev`). Cette recette est préparée pour une exécution après autorisation d’appliquer les migrations et de créer les données de test. Aucun test de ce plan n’exige Docker.

## Avant le déploiement

1. Authentifier le CLI sur le compte Supabase de l’équipe. Vérifier que le nom du projet correspond à la référence ci-dessus.
2. Lister les tables et vues des schémas applicatifs via les catalogues PostgreSQL. Vérifier aussi le nombre de comptes Auth et d’objets Storage. Si une table applicative existe, identifier sa provenance et obtenir ses effectifs par lecture seule. Toute donnée à préserver, collision de nom ou migration distante inattendue suspend l’application.
3. Avec un CLI dont l’aide expose `--remote`, lancer la simulation avec `npx supabase db push --remote=ewiwelqvprrddvuxzccr --dry-run --skip-vault`. Confirmer que la sortie énumère exactement les migrations `20261207000100`, `20261207000200` et `20261207000300`. La simulation vérifie le plan de déploiement. L’exécution SQL sur la version PostgreSQL de Supabase intervient dans une étape distincte.
4. Consigner la cible, la version du CLI, les effectifs anonymisés, l’historique de migration et la liste prévue. Attendre la validation avant toute application, import de données ou activation de comptes.

Prévalidation exécutée avec Supabase CLI 3.5.0 sur `coreflow360-dev` (PostgreSQL 17.12). L’inventaire en lecture seule, avant et après la simulation, a relevé zéro relation applicative dans les schémas inspectés, zéro utilisateur Auth, zéro bucket, zéro objet et aucune table d’historique de migration. La simulation a listé les trois migrations attendues, sans seed ni rôles personnalisés. Le CLI a annoncé l’initialisation de son rôle technique de connexion. Aucun DDL des migrations n’a été appliqué.

## Comptes et données de recette

Préparer deux sociétés fictives Atlas et Rif, deux sites Atlas et deux projets distincts sur un site Atlas. Créer les utilisateurs de recette via le mécanisme Auth administrateur approuvé, avec des adresses de test contrôlées et des mots de passe distincts. Rattacher les UUID Auth réels aux profils et affectations SQL de la recette. Le seed local est un exemple de données SQL. Ses entrées Auth ne sont pas des comptes Cloud connectables.

Prévoir un administrateur Atlas, un responsable qualité Atlas, un opérateur Atlas limité au projet A, un responsable atelier, un auditeur externe Atlas, un membre Atlas suspendu et un responsable qualité Rif. Préparer un plan publié et un brouillon, deux dossiers de projets différents, un partage actif et un expiré, ainsi que des documents de test privés portant des identifiants distincts. Marquer chaque donnée avec l’identifiant de recette. Utiliser un contexte administrateur côté serveur uniquement pour le provisionnement. Effectuer les vérifications publiques avec la clé publiable et le JWT du compte concerné.

## Téléchargements après la correction 003.D

Un téléchargement via la route Storage authentifiée était encore servi avec HTTP 200 et `CF-Cache-Status: HIT` après expiration du partage. Avec le même JWT, PostgREST ne renvoyait plus la version et une requête Storage inédite était refusée. La requête concernée utilisait le JWT de la session, sans URL signée. Supabase recommande de contrôler les droits actuels côté serveur pour une révocation immédiate et indique que le cache CDN sur la route authentifiée peut survivre au retrait des droits. [Diagnostic officiel Supabase](https://supabase.com/kb/troubleshooting/storage-private-bucket-files-still-accessible-after-remove-access-or-logout) · [Smart CDN](https://supabase.com/docs/guides/storage/cdn/smart-cdn)

La migration `20261207000400` ferme l’accès Storage direct aux deux buckets pour les rôles clients. Les fichiers servis se trouvent dans le bucket privé `coreflow-documents-prives`. La fonction `telecharger-document` accepte uniquement une requête POST avec un JWT utilisateur et un JSON composé de `categorie` (`version`, `piece` ou `certificat`) et de l’UUID `id`. Elle vérifie le JWT, la présence de sa session et les droits métier via la RLS du demandeur, puis revérifie l’autorisation avant de retourner les octets. Chaque réponse porte `Cache-Control: private, no-store, max-age=0`. Le client reçoit le contenu comme pièce jointe. Les identifiants de provisionnement restent côté serveur.

Les anciens objets fictifs ont été copiés vers le nouveau bucket puis archivés sous de nouveaux chemins dans l’ancien bucket pour retirer les anciennes URL. Comparer le contenu avant et après le déplacement. Le CLI peut nécessiter `--experimental` pour les opérations Storage. La révocation s’applique aux nouvelles demandes. Un fichier déjà téléchargé reste en possession de son destinataire. [Purge CDN et propagation](https://supabase.com/docs/guides/storage/cdn/purge-cdn-cache)

La recette Cloud 003.D sur le lot `recette-003c-ad8eff78` a réussi pour les trois catégories de fichiers, l’expiration naturelle, la révocation explicite, la suspension avec un JWT encore valide et la fin de session. Les requêtes anonymes et interentreprises, les anciennes et nouvelles URL directes, les routes publiques et la signature côté client ont été refusées. Les trois copies ont été comparées aux originaux par SHA‑256. La suite SQL en mémoire, les cinq tests Vitest, le lint et la compilation web ont également réussi. Les neuf comptes fictifs sont désactivés, avec zéro session et zéro appartenance actives.

## Scénarios

| Surface | Test avec comptes fictifs | Résultat attendu |
| --- | --- | --- |
| Auth | Se connecter avec chaque compte actif et interroger son profil. Vérifier aussi un mot de passe incorrect et une requête sans JWT. | Session valide pour les comptes actifs. Profil associé au bon UUID. Refus de la connexion incorrecte. Accès métier refusé sans JWT. |
| Auth et RLS | Suspendre l’appartenance d’un opérateur déjà connecté puis retenter la même lecture avec son JWT en cours. | L’accès métier cesse dès la prochaine requête. La recréation de la session n’est pas une condition du refus. |
| PostgREST | Lire projets, plans et documents en filtrant sur des ID connus des deux sociétés et des projets voisins. | Les lignes du périmètre autorisé sont visibles. Les autres sont absentes, y compris sur un autre site ou dans un projet voisin du même site. |
| RLS | Qualité consulte l’AMDEC. L’opérateur ne voit que le plan publié. L’auditeur consulte une version partagée, puis réessaie après expiration. | Respect de la matrice et des droits de partage, sans accès aux versions voisines ni aux brouillons d’atelier. |
| RLS comptes | L’administrateur Atlas liste les profils de ses membres, dont un membre invité sans affectation. | Les profils Atlas sont visibles. Les profils Rif restent masqués. |
| PostgREST | Avec un JWT opérateur, tenter une écriture directe sur affectation, version et audit. | Écriture refusée. Le rôle de départ, la version et le journal sont conservés. |
| Storage | Télécharger les trois catégories via la fonction. Vérifier les réponses sans session, interentreprises, avec une référence invalide, par URL Storage directe et par signature côté client. | Succès via la fonction pour les comptes autorisés et refus des autres demandes. Le client ne peut pas fabriquer une URL signée pour ces buckets. |
| Storage et partage | Utiliser le même JWT avant et après expiration, puis rétablir temporairement le partage et le révoquer. Tester également la suspension d’une appartenance et la fermeture de la session. | Le téléchargement est refusé dès la prochaine demande après chacun de ces changements. |
| Intégrité | Via un contexte serveur de recette, valider la conservation d’une version publiée et d’une trace d’audit, puis rejouer une opération identique et une divergente. | Version et audit immuables, résultat identique pour la même opération, conservation du conflit divergent. |

Consigner pour chaque cas le résultat, le code HTTP ou SQLSTATE et les identifiants fictifs, sans mot de passe ni jeton. Retirer les fichiers et comptes de recette selon une procédure ciblée et validée. Le journal append-only est conservé. Toute anomalie d’isolation bloque l’ouverture de la base aux utilisateurs.

## Constats de revue avant application

- La politique de lecture de `utilisateur` compare désormais l’appartenance à `utilisateur.id`. La suite SQL vérifie la visibilité des profils de l’entreprise et le masquage des profils externes.
- Storage exige `pieces/<projet>/<pièce>/<nom>` pour les pièces jointes et `certificats/<site>/<étalonnage>/<nom>` pour les certificats. Les déclencheurs rejettent un chemin hors périmètre. La politique vérifie aussi le périmètre actuel de la ligne métier à la lecture. La suite SQL couvre des chemins valides et invalides ainsi que la visibilité des objets pour les rôles concernés.
- Les privilèges des clients authentifiés sont limités aux lectures autorisées. Un service avec `service_role` contourne la RLS. Les futurs parcours d’écriture doivent vérifier l’acteur et son périmètre côté serveur avant de muter les données. Tester séparément leurs refus et la traçabilité de l’acteur.
