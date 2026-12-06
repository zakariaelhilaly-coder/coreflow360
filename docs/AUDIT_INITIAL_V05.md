# Audit initial CoreFlow 360 — Mission 001

**6 décembre 2026 · Windows · ENSA Kénitra**

Le socle web compile et la synchronisation Android réussit dans une copie isolée. Le poste ne dispose pas d’une chaîne de compilation Android identifiée compatible avec la configuration du projet. Le code applicatif correspond à une page d’accueil et à des dossiers préparatoires. L’initialisation métier et la recette restent à faire.

## Périmètre et références

Le contrôle a porté sur l’arborescence, les points d’entrée, les manifestes et dépendances npm, les configurations TypeScript, Vite, Oxlint, Capacitor et Gradle, les plateformes et l’état Git. Les deux PDF ont été lus par extraction du texte page par page. Cette méthode couvre le texte extractible et les légendes. Le rendu visuel des schémas UML, maquettes et MCD reste à vérifier avant de les traduire en interfaces ou en SQL.

- [Cahier des charges, 6 pages](CDC-%20Application%20web%20et%20mobile%20de%20digitalisation%20des%20Core%20Tools.pdf) — priorités M/S/V2 et exigences des six outils, de l’atelier et des services transverses.
- [Conception V0.5, 38 pages](CoreFlow360_Dossier_conception_V05.pdf) — matrice des droits (§2.1), flux S01–S07 (§4), modèles conceptuel et logique (§5–6), architecture et recette (§7–8). Les noms sur disque diffèrent des noms indicatifs de la mission.

## État du projet et versions

| Zone | État constaté |
| --- | --- |
| Interface | `src/main.tsx` monte `App.tsx` et la page présente les six outils. CSS du squelette et de la page. Aucun routeur ni dictionnaire FR/EN observé. Le README décrit encore le modèle Vite. |
| Structure | `src/features/`, `src/services/`, `src/offline/` et les autres dossiers préparatoires contiennent des marqueurs `.gitkeep`. `supabase/migrations/`, `supabase/functions/`, `packages/spc-engine/`, `backend/msa-python/` et `tests/reference-data/` sont préparés de la même façon. |
| TypeScript et Vite | `tsconfig.json` référence les configurations app et Node. Cible ES2023, résolution bundler dans l’app, NodeNext pour Vite, JSX React et compilation sans émission TypeScript. Le projet Node inclut `vite.config.ts`. Vite active le plugin React et réserve ses outils de développement au mode serveur. Tailwind est installé mais son plugin et son import CSS ne sont pas intégrés. |
| Capacitor | Application `com.coreflow360.app`, libellé `CoreFlow 360`, ressources `dist`. Le projet Android contient le wrapper Gradle 8.14.3 et utilise AGP 8.13.0, minSdk 24, compileSdk et targetSdk 36. Les fichiers Gradle demandent Java 21. Aucune plateforme iOS ni configuration PWA observée. |
| Git | Git est installé. La racine inspectée ne contient pas de `.git` et `git status` renvoie « not a git repository ». Branches, historique et dépôt distant sont donc inconnus pour cette copie. `.gitignore` couvre notamment `dist` et `node_modules`. |
| npm | Package privé `coreflow360@0.0.0`, verrou v3, scripts dev/build/lint/preview. L’interface affiche 0.1.0 et Gradle définit 1.0 comme version native. Une convention commune reste à convenir. |

| Groupe | Versions résolues localement |
| --- | --- |
| Outils | Node 26.14.0, npm 11.21.3, Git 2.56.1.windows.2, Java 1.8.0_491 sur le PATH |
| Socle web | React et React DOM 19.3.1, TypeScript 7.0.2, Vite 8.4.1, plugin React 6.3.1 |
| Interface | React Router DOM 7.18.7, Tailwind CSS et plugin Vite 4.3.5, Lucide React 1.88.0, Recharts 3.11.3, React Flow (`@xyflow/react`) 13.0.3 |
| Traduction et validation | i18next 27.2.11, react-i18next 18.0.3, Zod 4.6.7, Vitest 5.1.2, Oxlint 1.96.0 |
| Données | Supabase JS 2.120.0, Dexie 4.4.7 et dexie-react-hooks 4.4.0 |
| Mobile | Capacitor CLI/Core/Android 8.6.3, `tar` 8.1.4 via override ciblé |
| Développement | Types Node 26.6.11, React 19.3.3, React DOM 19.3.0, trois paquets Vite DevTools en 0.8.3 |

## Commandes et validation des fondations

Sous PowerShell, les lanceurs `npm.cmd` et `npx.cmd` ont été utilisés. Le build, Vitest et la synchronisation ont tourné sur une copie temporaire pour préserver les fichiers du projet.

| Fondation / commande | Statut | Résultat |
| --- | --- | --- |
| `node -v`, `npm -v`, `git --version` | Réussi | Versions relevées ci-dessus. |
| `git status --short --branch` | Échec | Aucun dépôt Git détecté dans ce dossier ou ses parents. |
| `npm ls --depth=0` | Réussi | Dépendances directes listées avec leurs versions résolues. |
| `npm ls tar` | Réussi | `@capacitor/cli@8.6.3 → tar@8.1.4 overridden`. Le verrou confirme 8.1.4 et la déclaration d’origine du CLI indique `^7.5.3`. |
| `npm audit --fetch-retries=0` | Réussi après nouvelle tentative | Premier appel en sandbox en échec sur le point d’accès npm. Exécution réseau autorisée ensuite, code 0 et `found 0 vulnerabilities` pour les avis connus à la date du contrôle. |
| `npm run build` | Réussi après correction de la copie | La première copie excluait tous les dossiers `dist`, y compris ceux des dépendances, d’où les TS2307 sur Vite et son plugin React. Après copie complète de `node_modules`, `tsc -b && vite build` a terminé avec le code 0 et produit le bundle de production. |
| `npm run lint` | Réussi | Oxlint, code 0. |
| `npx --no-install cap --version` | Réussi hors sandbox | Premier appel en sandbox en échec sur `uv_os_get_passwd` (`ENOMEM`). Relance autorisée, version 8.6.3. |
| `npx --no-install cap sync android` | Réussi | Code 0 dans la copie, avec copie des ressources, génération de la configuration et mise à jour des plugins. L’override `tar` était actif. |
| Build Android Gradle et essai appareil | Non exécutés | Java 8 sur le PATH, aucun SDK détecté via les variables usuelles, le chemin Windows par défaut ou `android/local.properties`. La synchronisation valide la préparation des ressources. La compilation et l’installation nécessitent une vérification distincte. |
| `npx --no-install vitest run` | Échec | Vitest démarre, code 1, aucun fichier de test trouvé. Aucun résultat unitaire, statistique, d’intégration ou de sécurité. |
| Backend et isolation multi-entreprise | À initialiser | Client npm présent. Aucun schéma, RLS, workflow ni test d’isolation observé. |
| Stockage local et moteurs de calcul | À initialiser | Aucun contrat LocalStore, adaptateur SQLite, moteur SPC partagé ni service MSA exécutable observé. |

## Écarts, dépendances et risques

- shadcn/ui reste à initialiser. Tailwind, le routeur, i18next, Dexie, Zod et les autres bibliothèques présentes restent à raccorder à des points d’entrée et scénarios réels. Aucun besoin immédiat de réinstaller ces paquets pour la seule Mission 001.
- Il manque un plugin SQLite compatible Capacitor 8 à sélectionner et tester, une chaîne PWA (manifeste, service worker et stratégie de cache), le projet iOS et les dépendances natives des capacités atelier retenues. Choisir les plugins scan et push selon les scénarios. Confirmer Bluetooth/USB avant d’en sélectionner. Prévoir une configuration Python versionnée pour SciPy et statsmodels, avec jeux de référence.
- L’override change la version majeure de `tar` demandée par le CLI. La réussite de `cap sync android` confirme ce parcours précis. Elle laisse ouvertes la création d’une plateforme à neuf et les autres opérations CLI qui utiliseraient l’extraction d’archives. Conserver l’override et valider les parcours concernés en environnement jetable avant une modification.
- Le verrou figure sur disque et le build passe avec l’installation existante. La reproductibilité d’un `npm ci` propre, le choix de la version Node de l’équipe, les licences et la compatibilité des plugins sur appareils restent à vérifier.
- La matrice d’accès V0.5, l’immuabilité, la provenance du plan et du PPAP, la qualification historique MSA et l’idempotence sont des critères à démontrer. L’état observé ne permet pas de valider la couverture des 43 exigences M recensées par la V0.5.

## Suite proposée après validation de l’équipe

1. Identifier le dépôt d’équipe existant ou valider une initialisation Git. Documenter les branches `main`, `develop` et `feature/*`, fixer les versions d’outils communes et établir en CI un build propre, le lint et une première suite Vitest.
2. Configurer un JDK 21 et un SDK Android API 36 sur un poste de référence. Refaire la synchronisation, exécuter séparément `gradlew.bat assembleDebug` depuis `android/` et vérifier l’installation sur appareil. Confirmer l’accès macOS/Xcode avant d’engager la validation iOS.
3. Brancher le socle web et FR/EN, puis établir les contrats de référentiel, d’accès et de versionnement V0.5. Lors d’une mission autorisée, valider d’abord les scénarios serveur en local sur deux entreprises et plusieurs sites/projets.
4. Définir les contrats et recettes LocalStore, les jeux de référence SPC/MSA, les hypothèses et tolérances numériques, puis éprouver le rejeu, les conflits et la qualification à la date de mesure.
5. Faire arbitrer les instruments et protocoles de SPC-01/MOB-04, les référentiels et grilles AP, la signature, les seuils MSA, l’hébergement Python, la séquence des plateformes, les durées du cache, des conflits et des jetons, les prestataires push/e-mail, les destinataires et délais d’escalade.

Le socle est prêt pour les prochaines validations d’infrastructure. L’assurance métier, la sécurité multi-entreprise et la livraison native restent à démontrer. Les seuls livrables ajoutés au projet sont le présent rapport et [AGENTS.md](../AGENTS.md).
