# Q-NEXUS — Instructions d’équipe

## Contexte et références

Q-NEXUS est un SaaS multi-entreprise web et mobile développé par cinq étudiants en Génie Industriel à l’ENSA Kénitra dans le contexte RAMAQS Consulting. Le projet relie six Core Tools dans un référentiel industriel commun. Le délai initial de deux semaines impose de tracer les arbitrages de périmètre.

- Le [cahier des charges](docs/CDC-%20Application%20web%20et%20mobile%20de%20digitalisation%20des%20Core%20Tools.pdf) fixe les exigences métier et leurs priorités M, S et V2. Rattacher chaque changement à ses identifiants.
- Le [dossier de conception V0.5](docs/CoreFlow360_Dossier_conception_V05.pdf) fixe l’architecture cible, la matrice des autorisations, les séquences S01 à S07 et les critères de recette. Consulter les sections pertinentes avant de modifier le code.
- Signaler les écarts, contradictions et décisions techniques ouvertes avec leurs conséquences. Faire valider les arbitrages par l’équipe ou l’encadrant selon le sujet. Identifier comme propositions les choix en attente, notamment le périmètre des instruments connectés (SPC-01 et MOB-04), le routage, la signature et les critères MSA.

## Architecture et responsabilités

| Emplacement | Responsabilité |
| --- | --- |
| `src/app/`, `src/layouts/` | Composition React/TypeScript/Vite, routes React Router et espaces de navigation. `src/main.tsx` et `src/App.tsx` sont les points d’entrée actuels. |
| `src/components/`, `src/hooks/`, `src/lib/`, `src/types/` | Composants et contrats partagés. Tailwind CSS, shadcn/ui et Lucide pour l’interface, Recharts pour les graphiques et React Flow pour le logigramme. |
| `src/i18n/` | Traductions i18next, formats et libellés FR/EN. |
| `src/features/` | Authentification, administration, référentiel, tableau de bord, atelier et six modules métier. |
| `src/services/` | Coordination des autorisations, de la cohérence, des impacts, du workflow, de l’audit et des notifications. Le serveur impose les invariants. |
| `src/offline/` | Contrat LocalStore, adaptateurs SQLite natif et Dexie/IndexedDB web, file et synchronisation. |
| `supabase/migrations/`, `supabase/functions/` | PostgreSQL, Supabase Auth, RLS, stockage privé, Realtime, fonctions transactionnelles et Edge Functions. |
| `packages/spc-engine/` | Moteur SPC TypeScript commun embarqué sur le client et exécuté sur le serveur. |
| `backend/msa-python/` | Service MSA indépendant avec SciPy et statsmodels, et référence de validation statistique. |
| `tests/reference-data/`, `docs/` | Jeux de référence vérifiés et traçables, dossiers de conception, décisions et recettes. |
| `android/`, plateforme iOS à introduire | Projets natifs Capacitor. La PWA complète le web. Vérifier les plugins et la persistance sur appareils réels. |

Valider les entrées aux frontières avec Zod et contrôler les invariants métier côté serveur. Réutiliser les types, schémas et services partagés. Garder les calculs déterministes indépendants de l’interface et de la persistance. Utiliser Vitest pour les suites TypeScript et versionner les dépendances par le verrou npm. Préserver l’override `tar` jusqu’à validation d’une alternative et documenter le test Android associé.

## Intégration métier

- **APQP** crée les projets depuis des modèles, gère les cinq phases et les jalons signés. Une caractéristique stable CC/SC/KC et ses révisions alimentent AMDEC, plan, SPC et PPAP sans ressaisie.
- **AMDEC** conserve les sept étapes DFMEA/PFMEA, les chaînes de défaillance, S/O/D, l’Action Priority et la recotation. Relier les étapes et les éléments 4M au graphe d’opérations typé. Copier les entrées et actions de bibliothèque dans le brouillon avec leur provenance et leur révision.
- **Plan de surveillance** génère un brouillon depuis les contrôles de prévention et de détection d’une PFMEA approuvée. Garder la provenance exacte et éviter les doublons à la régénération. Renseigner moyen, fréquence, échantillon et réaction, puis publier la version approuvée par poste.
- **MSA** gère le parc, les étalonnages, les études R&R et les études attributs. Vérifier qualification, domaine de validité et étalonnage à la date de la mesure. Bloquer la saisie SPC normale si le moyen est inacceptable ou la preuve insuffisante et tracer la décision. Un sous-groupe accepté garde le moyen réellement utilisé et ses preuves historiques.
- **SPC** conserve un suivi stable par caractéristique, opération et poste. Les sous-groupes référencent la configuration applicable et la version du moteur. Une révision du plan conserve l’historique. Une modification significative impose une décision documentée sur la référence statistique et la comparabilité. Distinguer signal SPC et hors-spécification.
- **PPAP** assemble 18 catégories selon le niveau 1 à 5 et les exigences client. Distinguer preuves disponibles, manquantes et non applicables. Référencer chaque version exacte et signer le PSW dans le workflow autorisé. Suivre séparément la décision du client.

Le moteur de cohérence signale notamment les contrôles PFMEA absents, les moyens sans MSA, les caractéristiques critiques sans Ppk et les alertes sans routage. L’analyse d’impact inclut le logigramme et propose les révisions dépendantes.

## Autorisations, versions et audit

Appliquer les huit rôles V0.5 et leur matrice (§2.1) dans leur périmètre.

| Rôle | Responsabilité principale |
| --- | --- |
| Administrateur client | Appartenances, affectations, sites, modèles et routage. |
| Chef de projet | Projets APQP, jalons et livrables. |
| Ingénieur qualité | Documents qualité, MSA, SPC et approbations autorisées. |
| Méthodes | Logigramme, opérations et instructions de travail. |
| Opérateur / contrôleur | Mesures, contrôles et déclaration d’écarts. |
| Responsable atelier | Alertes, supervision et validation des réactions. |
| Auditeur / client | Lecture des ressources explicitement partagées. |
| Consultant | Accès aux entreprises autorisées et aux modèles selon affectation. |

- Exiger une appartenance active avant l’affectation et la vérifier à chaque accès. Contrôler le périmètre entreprise, site et projet à chaque action côté serveur, avec RLS, stockage privé et contrôles transactionnels. Le contexte actif provient des affectations autorisées. Refuser l’auto-attribution et l’élévation par données client. Limiter l’héritage de Qualité et Atelier aux permissions opérationnelles prévues dans leur périmètre. Séparer les validations qualité et atelier.
- Séparer rédaction, vérification, approbation et publication selon le workflow autorisé. Figer les versions approuvées et leurs preuves. Toute évolution ouvre une nouvelle version soumise au workflow. Toute correction de mesure conserve l’original et son motif.
- Alimenter un journal d’audit en ajout seul avec acteur, objet, action, date, motif et valeurs avant/après selon le cas. Interdire aux comptes applicatifs la modification ou la suppression des traces. Conserver les secrets et clés privilégiées côté serveur.
- Enregistrer résultat confirmé, alerte et événement outbox dans une transaction. Résoudre site, poste et type d’alerte vers les destinataires et leurs appareils actifs. Utiliser des envois idempotents push/e-mail, révoquer les jetons à la déconnexion ou après erreur définitive, tracer l’accusé séparément de la validation de réaction et escalader côté serveur à l’expiration du délai.

## Hors ligne et validation statistique

- Stocker durablement les mesures, réactions, médias et références de versions. Limiter la validité du cache de qualification et tracer le blocage lorsqu’il est expiré ou insuffisant. Présenter immédiatement le résultat SPC provisoire et le plan de réaction hors réseau.
- À la reconnexion, le serveur contrôle identité, droits, qualification historique et cohérence, puis recalcule le résultat. Un rejeu du même UUID avec la même empreinte retourne le résultat acquis. Un contenu différent pour le même UUID ou un écart de droit, de qualification ou de version produit un conflit conservé et résoluble. Confirmer avant de retirer une opération de la file locale.
- Tester X̄-R, X̄-S, I-MR, p, np, c et u, les règles Western Electric/Nelson, Cp/Cpk/Pp/Ppk, histogramme et normalité. Comparer le moteur TypeScript local et serveur aux mêmes jeux et comparer les résultats pertinents à l’oracle Python. Valider R&R ANOVA et moyenne-étendue, ndc, Kappa et accord à la référence. Documenter source, hypothèses, unités, résultats attendus et tolérances avant la comparaison.

## Git, tests et définition de terminé

Utiliser `main` pour les versions stables, `develop` pour l’intégration et `feature/*` pour les changements revus avant fusion. Faire des commits ciblés, lier les exigences dans la revue et inclure le verrou npm avec chaque changement de dépendances. Garder secrets, réglages locaux et sorties générées hors du versionnement.

Pour chaque fonctionnalité, exécuter le lint, la compilation et les suites applicables. Couvrir selon le périmètre les accès entre entreprises, sites et projets, la révocation d’appartenance, l’héritage, l’immuabilité et l’audit, l’enchaînement PFMEA → plan → qualification → SPC → PPAP, ainsi que le routage et l’escalade. Tester les deux adaptateurs LocalStore avec la même suite, incluant redémarrage, coupure réseau, médias et rejeu. Exécuter séparément synchronisation Capacitor, compilation native et essai sur appareil pour les changements mobiles concernés.

Une fonctionnalité est terminée lorsque les exigences CDC et V0.5 sont traçables, les parcours FR/EN et les contrôles serveur concernés fonctionnent, les tests applicables et la revue sont documentés, et les écarts ou décisions ouvertes sont signalés et validés. Distinguer les vérifications réussies, en échec et non exécutées.

## Reprise de session et maîtrise du contexte

- Commencer par `CURRENT_MISSION.md` et `git status --short --branch`. Consulter `PROJECT_STATE.md`, `TASKS.md` et `DECISIONS.md` selon les besoins. Vérifier les références Git pertinentes avant de s’appuyer sur un état enregistré.
- Lire uniquement les fichiers utiles à la tâche. Utiliser des recherches ciblées (`rg --files`, `rg -n`, répertoire ou symbole précis) et consulter les sections du CDC et de la V0.5 qui fixent les exigences et la recette concernées.
- Réutiliser les composants, services, contrats et tests existants. Éviter les analyses répétitives et les extensions de périmètre. Limiter les sorties terminal aux informations utiles, sans masquer les échecs.
- Exécuter les tests ciblés pendant le développement, puis la suite complète applicable avant intégration selon la définition de terminé. Respecter tous les contrôles de sécurité, même si leur exécution ou leur lecture demande davantage de contexte.
- Travailler de façon autonome jusqu’aux critères de validation. Limiter les messages intermédiaires aux résultats importants et aux blocages. Consigner les rapports détaillés dans `docs/` et garder le compte rendu de chat opérationnel.
- À chaque étape significative, consigner les tâches terminées, décisions, tests et résultats, commits vérifiés et prochaines actions dans le fichier approprié. Distinguer ce qui a été validé, échoué ou non exécuté. Garder des entrées courtes et pointer vers les rapports ou les PR au lieu de recopier l’historique. Préserver les travaux de l’équipe et actualiser les fichiers dans le périmètre Git autorisé.
