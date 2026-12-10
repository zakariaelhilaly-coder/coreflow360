# M06.2 — Création transactionnelle d’un dossier PPAP

Branche `feature/ppap`, créée depuis `origin/develop` au commit `54e935b7eade1cfbad88798fde566cbdd6cb7717`.

## Exigences traitées

| Exigence | Résultat du lot |
| --- | --- |
| PPAP-01 (M), CDC p. 5 et conception V0.5 pp. 16, 24 et 37 | Création d’un dossier, de sa version 1 en brouillon et des 18 catégories du catalogue existant. L’assemblage des preuves et la détection des preuves manquantes ou obsolètes restent à réaliser. |
| PPAP-02 (M) | Le niveau de soumission 1 à 5 est obligatoire. Le profil d’exigences client versionné reste à implémenter. Les 18 catégories sont signalées comme « applicabilité à définir » et la soumission à vérification est bloquée pendant cette attente. |

## Contrats et fichiers

- `supabase/migrations/20261213000200_ppap_creation.sql` expose `ppap_projets` et `ppap_creer` aux sessions authentifiées. `ppap_projets` retourne les métadonnées minimales selon les droits PPAP du périmètre. `ppap_creer` recalcule le périmètre à partir du projet enregistré et vérifie la session, l’appartenance active et `ppap:C`.
- Chaque appel réussi crée les lignes documentaires, le dossier, les 18 éléments et l’événement `ppap.creation` dans une transaction, en conservant les déclencheurs de journalisation existants. Le même acteur et le même UUID de demande retrouvent les identifiants initiaux si les champs normalisés sont identiques. Une demande concurrente avec le même UUID est sérialisée. Une charge différente sous le même UUID renvoie `40001`. Un UUID distinct représente une nouvelle demande.
- Les éléments créés portent le statut `applicabilite_a_definir`. La valeur technique du booléen obligatoire hérité est provisoire. L’interface masque les métriques de couverture tant que l’applicabilité est en attente.
- Le formulaire et la consultation existants dans `src/features/ppap/` utilisent les chaînes de `src/i18n/ppap.ts`. Le formulaire garde l’UUID lors d’un nouvel essai avec les mêmes champs après une réponse incertaine, tant que l’espace PPAP reste monté. Il ouvre la version exacte renvoyée par le serveur. Le mode de prévisualisation demeure en lecture seule.
- Le numéro `20261213000200` suit les numéros connus du Plan, d’APQP, de Quality Intelligence et de la projection SPC mobile. La migration dépend uniquement des migrations de la base vérifiée de cette branche.

## Vérifications

- `supabase/tests/database/mission_006_2_ppap_creation.sql` couvre le catalogue, l’absence de preuves créées, le rejeu, le conflit de charge, les niveaux invalides, les droits, l’isolation, l’événement métier, l’annulation après un échec tardif et l’immuabilité. La recette PostgreSQL émule les catalogues Auth et Storage en local et utilise les rôles SQL, les claims et les politiques réels du dépôt.
- `src/features/ppap/ppap-workspace.test.tsx` couvre l’ouverture du dossier en FR/EN, les permissions de l’interface et la réutilisation de la clé après une réponse réseau non confirmée.

Résultats locaux sur le lot final

| Vérification | Résultat |
| --- | --- |
| Vitest | 66 tests et 13 fichiers réussis, dont 24 tests PPAP. La suite complète a été rejouée avec un délai de 25 s par test après deux dépassements du délai de 5 s lors de l’exécution initiale. |
| PostgreSQL 17.12 jetable | 29 migrations installées dans l’ordre, 69 tables publiques protégées par RLS. Six suites réussies, dont M06.2, AMDEC et son workflow, MSA et sa clôture, puis SPC. |
| Oxlint et `git diff --check` | Réussis. |
| Compilation TypeScript et builds Vite | Production et prévisualisation PPAP réussies. Vite signale des bundles de plus de 500 kB et la conservation de la directive de compilation React dans le build de production. |

## Suite

Mettre en place le profil d’exigences client versionné, puis assembler les preuves autorisées en conservant leurs références exactes `preuve_ppap.version_document_id`. L’élément 7 devra pointer vers la version publiée du Plan utilisée au moment de l’assemblage. La création du brouillon est indépendante de la PR #3. Les parcours de signature du PSW officiel, le FAI, le partage client, les notifications et les déclencheurs V2 restent hors de ce lot. La recette Auth/PostgREST de bout en bout et toute intervention Supabase distante restent à faire dans un périmètre autorisé.
