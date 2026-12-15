# Mission 010 — Quality Intelligence et Digital Thread 360

Base `develop@54e935b`. Les candidats Plan #3 (`478e294`) et APQP #8 (`f6f17c6`) sont restés hors de la branche. Aucun accès Supabase distant pendant la mission.

## Livraison

- Fil numérique React Flow avec révision exacte, identifiant stable, relations enregistrées, recherche, filtre module, zoom et détail. Une source partagée ne relie pas automatiquement toutes ses caractéristiques au fil courant.
- Tableau de cohérence avec codes stables, gravités, preuves et versions lorsque visibles, et six états de décision. Le RPC `qualite_contexte_spc` réutilise l’applicabilité Plan et le domaine figé du contrat #9. Il retourne uniquement trois verdicts après vérification du périmètre et des droits Plan/SPC. La qualification réutilise la RPC MSA existante.
- Simulation en lecture seule pour les six scénarios. Les chemins enregistrés distinguent impacts directs et indirects. Une revalidation proposée reste hypothétique.
- Indice interne par module et centre d’actions dérivé des constats et des objets d’origine. Aucune écriture métier ni notification externe.
- Route authentifiée `/espace/intelligence` avec contexte projet et prévisualisation indépendante `npm run preview:intelligence`, à l’adresse [http://127.0.0.1:4183/](http://127.0.0.1:4183/). Le scénario e-Drive fictif fonctionne sans Supabase. La source connectée sous RLS repose sur les données visibles au projet et réévalue les droits après chargement, puis au retour au premier plan et périodiquement.

## Matrice CDC et V0.5

| Exigence | Couverture | Reste à valider |
| --- | --- | --- |
| TRA-01, TRA-05 | Graphe par caractéristique et version, données RLS, frontière de projet et version des preuves | Recette avec sessions Auth/PostgREST, révocation pendant la consultation |
| TRA-02, PDS-01/04 | Contrôle PFMEA via le contrat Plan lorsqu’il expose une version applicable et une source attendue non ambiguë. Verdicts d’instrument, qualification, échéance, domaine et applicabilité SPC | Connecter M05.8B. Confirmer la règle client de capabilité et la source persistée de la preuve |
| TRA-03, S05 | Simulation de tolérance, méthode, instrument, révision, opération et poste. Logigramme uniquement si les clés persistent | Parcours industriel connecté sur les projets réels de recette |
| TRA-04 | Simulations et scores sans effet sur l’approbation. Les décisions restent dans le workflow source | Recette connectée des gates APQP après #8 |
| TRA-07, UC-12 | Vues projet de maturité, retards, réactions SPC, qualité de la preuve PPAP et actions AMDEC | Confirmer les KPI et seuils métier pour le futur Quality Command Center |
| APQP-03/04, PPAP-01/02 | Délai de livrable, décision de jalon et relations de preuves réellement enregistrées | Clarifier le caractère obligatoire des livrables et preuves PPAP dans les workflows connectés |

Références consultées dans le dépôt : CDC p. 5–6 et V0.5 p. 11–13, 17–25, 27, 30–31, 33, 36–37.

## Sources des critères et calcul de maturité

| Module | Critères et preuves |
| --- | --- |
| APQP | `livrable` et `jalon`, échéance, état et décision autorisée |
| AMDEC | `action_amdec` et source de risque, état et échéance |
| Plan | `source_controle`, version Plan visible, références et sources attendues via `plan_surveillance_lire` |
| MSA | `instrument`, verdict et dates du résolveur de qualification, étude et étalonnage visibles |
| SPC | Configuration, Plan applicable, domaine figé, état de réaction et règle de premier niveau pour le signal hors limites |
| PPAP | Élément applicable et preuves documentaires visibles. Une version visible plus récente rend une preuve potentiellement obsolète. |

Le numérateur compte les constats conformes. Le dénominateur compte les constats mesurés et applicables du module, avec un poids unitaire par constat. Un score reste non publié si un critère applicable demeure non mesuré. Les exemptions sont exclues. Le périmètre est le projet du contexte actif. L’heure d’évaluation accompagne le résultat. Un blocage reste affiché indépendamment de la valeur du score. L’indice est interne à Q-NEXUS.

## Limites connectées

L’absence de ligne autorisée ou de version publiée identifiable n’est pas traitée comme une absence métier. La capabilité normative et le caractère obligatoire d’une pièce ne sont pas déduits d’un seuil ou d’un champ absent. Le scénario e-Drive illustre ces règles sur des faits fictifs explicites. Le connecteur borne ses lectures par collection et laisse les cas hors preuve en état insuffisant. Les raccourcis ouvrent les modules disposant d’une route intégrée. Les deep links par objet et une recette de charge sont à reprendre après intégration des modules concernés.

Migration différentielle `20261212000100_quality_intelligence.sql` à appliquer après les migrations réservées. Voir [coordination](coordination-malak.md). La recette distante fait encore partie des conditions d’intégration.

## Recette locale

- PostgreSQL 17.12 : périmètres entreprise/site/projet, refus anonyme, configuration historique et ligne inconnue. Non-régressions MSA, SPC, puis contrat sur le vrai candidat Plan et suite APQP dans un assemblage local.
- Chrome : graphe, simulateur, indice, filtres d’actions, bascule EN, absence de débordement horizontal et aucune requête externe.
- Captures fictives : [1920 px](screenshots/mission-010/fil-1920.png), [1440 px](screenshots/mission-010/fil-1440.png), [768 px](screenshots/mission-010/fil-768.png), [390 px](screenshots/mission-010/fil-390.png).

- Vitest 70/70 sur 14 fichiers. Lint et build réussis. Vite signale la taille de certains bundles et la directive du runtime React Compiler.
