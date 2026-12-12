# Documentation technique Q-NEXUS V1.0

## Architecture et intégrité

- React/Vite et Capacitor affichent les six Core Tools, le Command Center et le Digital Thread. Le bundle reçoit seulement l’URL Supabase et sa clé publiable, avec une configuration dédiée à chaque environnement.
- Supabase Auth, PostgreSQL et Storage privé imposent les périmètres entreprise, site et projet. Les huit rôles sont documentés dans la V0.5. Les RPC revalident l’état des acteurs. L’approbation fige la version et les preuves, l’évolution crée une nouvelle version.
- L’Edge SPC confirme une opération identifiée de façon idempotente. Il contrôle date, Plan applicable, domaine, calibration, étude MSA et empreinte. Le cache et la file Android/Web sont des états provisoires qui se réconcilient avec le serveur.
- Le moteur Python sur Vercel répond aux requêtes de la fonction analyser-msa. Après JWT et RPC RLS, l’étude doit appartenir à la liste exacte MSA_VERCEL_STUDY_IDS. Le mode précédent MSA_VERCEL_STUDY_ID reste utilisable si la liste est absente. La recette autorise deux études fictives validées. Le Bearer moteur et le bypass sont envoyés uniquement à l’origine Preview prévue, avec redirections interdites et timeout de 15 s. La révision est revérifiée à l’enregistrement.
- Le retour Auth efface les paramètres de l’URL, vérifie la paire de jetons et installe la session uniquement après contrôle utilisateur et session. PKCE demeure le flux normal. Les URI autorisées et les limites d’envoi sont propres au projet Supabase de recette.

## Versions et déploiement

La livraison est issue de test/mission-017-livraison. Comparer les 44 migrations exactes du candidat au registre q-nexus-test. Les preuves historiques sont hors du périmètre de réécriture. Préparer un Preview PROTÉGÉ par commit, puis contrôler le SHA, la configuration publique, le lint et le build. Le bundle Android est généré via npm build, Capacitor sync et Gradle offline. Le rapport identifie son empreinte et son profil de signature.

Le retour arrière Web s’effectue par restauration du déploiement Production immuable relevé avant promotion. En recette, le retour arrière du seul routage MSA consiste à retirer MSA_VERCEL_STUDY_IDS pour revenir au périmètre mono-étude déjà conservé ou à redéployer la version Edge précédente. Vérifier le JWT et la portée après toute opération. Les migrations ne sont pas annulées par un changement de version Web. Toute modification de base nécessiterait une procédure de sauvegarde et de restauration validée séparément.

## Décision de livraison

La fusion et la promotion attendent une validation finale unique, après recette Auth réelle, décision client complète, validation physique R07–R10 et arbitrage sur les exigences M encore ouvertes dans la matrice. Conserver l’URL et l’identifiant Production précédents avant promotion, puis vérifier immédiatement Auth, AX-01, PPAP et SPC sur le SHA promu. En cas de régression critique, restaurer le déploiement Web précédent et conserver les journaux et les données.
