# M04 — Plan d’architecture frontend PPAP

**Statut : préparation uniquement.** Aucun écran PPAP n’est développé dans cette mission. Les écritures restent indisponibles jusqu’à validation et livraison des RPC sécurisés. L’interface ne doit jamais annoncer une sauvegarde, soumission, signature ou décision réussie sans confirmation du serveur.

## Fichiers et conventions

- `src/features/ppap/ppap-workspace.tsx` — composition des vues, états de chargement/erreur/vide, navigation locale et actions gouvernées par le contexte d’accès.
- `src/features/ppap/ppap-service.ts` — lectures Supabase typées, schémas Zod aux frontières, appels RPC uniquement quand les contrats serveur seront livrés ; aucune écriture directe aux tables.
- `src/features/ppap/ppap-types.ts` — types d’écran dérivés des types générés, types de filtres et contrats de lecture ; séparer les états serveur des brouillons locaux non persistés.
- `src/features/ppap/ppap.css` — styles responsive reprenant la charte Q-NEXUS et les classes/variables partagées disponibles.
- `src/features/ppap/ppap-workspace.test.tsx` — états, droits, niveaux, complétude explicative, éléments et preuves ; RPC mockés uniquement dans les tests.
- `src/i18n/ppap.ts` — dictionnaires FR/EN chargés par `src/i18n/index.ts`.
- `preview/ppap/` — entrée de prévisualisation séparée, avec fixtures et adaptateur mock local au preview ; jamais importés par la production.

## Écrans prévus

| Écran | Contenu et comportement | Précondition serveur |
|---|---|---|
| Dashboard PPAP | Compteurs par état, niveau et échéance calculés depuis les dossiers lisibles | RPC/lecture scoped ou vues RLS fiables |
| Liste des dossiers | Recherche, filtres client/site/projet/niveau/statut, pagination, état vide | Lecture RLS PPAP et client |
| Création d’un dossier | Projet, client, niveau, modèle/exigences ; validation du formulaire, puis état pending/error jusqu’à réponse serveur | RPC transactionnelle de création et autorisation `ppap:C` |
| Vue détaillée | Résumé, complétude, version courante, jalons de workflow et dates disponibles | Lien dossier-version explicite et lecture des approbations |
| Tableau interactif des 18 éléments | Applicabilité, état, justification N/A, preuve liée ; navigation clavier et responsive | 18 éléments initialisés par le serveur et RPC de configuration |
| Consultation des preuves | Métadonnées, version, statut et ouverture par service documentaire sécurisé | Permission de lecture et mécanisme de téléchargement autorisé |
| Niveau de soumission | Sélection 1–5 et affichage des exigences client chargées ; aucune règle supposée dans le frontend | Profil client versionné retourné par le serveur |
| Exigences client | Grille en lecture, révision, date d’effet et provenance | Source client autorisée ; édition réservée au rôle/mécanisme validé |
| Préparation et consultation du PSW | Aperçu de données, erreurs de complétude, document généré et approbations | Gabarit/champs validés, génération côté serveur, version documentaire |
| FAI | Espace d’extension séparé pour les formulaires 1–3 / EN9102 et leurs preuves | Décision de périmètre, édition standard et modèle d’import/génération |
| Soumission et décision client | Soumission interne, vérification/approbation, puis décision client séparée | Workflow existant ; RPC dédiées ; partage client sécurisé |
| Historique et versions | Versions immuables, décisions, acteurs, dates et audit consultable selon rôle | Lectures RLS audit/workflow et règles de confidentialité |

## Réutilisation du socle

- **Authentification et navigation :** garder la route privée et le `PrivateHome` de `src/App.tsx`; brancher une vue PPAP dans le `Workspace` existant après contrôle du contexte. Aucune route publique de démonstration.
- **Permissions :** réutiliser `AccessContext`, `loadAccess` et `can()` de `src/services/permissions/access.ts`. Les boutons sont masqués/désactivés par droit pour l’ergonomie, mais le serveur reste l’autorité.
- **UI :** réutiliser `Button`, `Card`, Lucide et les conventions CSS de `src/features/apqp/`. Extraire un composant partagé seulement si sa stabilité et son usage croisé sont démontrés ; ne pas importer les helpers internes APQP non exportés.
- **Données et documents :** utiliser les types `Database`/`AdministrationDatabase`, les validateurs Zod et le service de téléchargement document privé déjà prévu, sans exposer de clé privilégiée ni chemin Storage.
- **Traductions :** ajouter `frPpap`/`enPpap` et les fusionner dans les deux ressources de `src/i18n/index.ts`; vérifier les clés complètes FR/EN.

## Écriture, prévisualisation et tests

Avant les RPC, l’interface présente explicitement les actions indisponibles et peut permettre l’édition d’un brouillon local sans le qualifier de sauvegardé. Une mutation n’est confirmée qu’après la réponse serveur. Les états d’erreur, absence d’accès et conflit de version restent visibles.

La preview locale reprend le modèle `preview/apqp/`: ses fixtures réalistes et son mock service vivent uniquement dans `preview/ppap/`. Elle n’est pas importée depuis `src/`, ne touche pas Supabase et ne neutralise pas l’authentification de l’application. Les tests rendent le workspace avec des données de test isolées et vérifient la matrice d’accès et l’absence de faux succès.

## Ordre de réalisation après validation M04.2

1. Confirmer les RPC, lectures permises, schéma d’exigences client, champs PSW et rôles habilités.
2. Ajouter types/service et tests de lecture/autorisation.
3. Construire liste, dashboard, création et détail en lecture seule tant que les écritures manquent.
4. Construire éléments, preuves, complétude, PSW et workflow en raccordant les RPC approuvées.
5. Ajouter FAI après décision explicite sur standard/édition et périmètre.
6. Ajouter traductions complètes, tests responsive, preview isolée et recette visuelle.

## Décisions bloquantes

- Contrats et paramètres exacts des RPC PPAP et stratégie de gestion des conflits/version courante.
- Matrice client/niveau et autorité pour gérer/publier ses révisions.
- Champs du PSW, génération, signataire et portée de la signature.
- Gestion des preuves externes, partage/retour client et conservation des documents.
- Périmètre FAI : la priorité CDC est S ; la révision EN9102 contractuelle et les formulaires autorisés restent à confirmer.
