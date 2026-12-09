# Mission 009.3 — APQP et référentiels

Base `develop@b1ffa58`. Delta `20261211000100_apqp_integration.sql`. Réutilise les tables et le frontend APQP existants. La proposition M03 a servi à identifier les ajouts et collisions. Sur `modele`, le gel existant est maintenu avec une seule transition d’approbation autorisée, qui conserve le contenu et l’identité.

| CDC | Priorité | Couverture et preuve |
|---|---|---|
| APQP-01 | M | Modèles AIAG, AS9145 ou client saisis et versionnés, approbation par un autre acteur. Création d’un projet avec les cinq phases et les livrables du modèle dans une transaction. Modification du titre, client, responsable, dates et statut. Recette SQL et prévisualisation de création. |
| APQP-02 | M | Édition des phases et livrables avec jeton de révision, responsables du périmètre et échéances. Gantt existant, retards et dépendances déclarées. Le chemin critique estime la plus longue chaîne sur les durées des phases reliées, sans calcul de charge ou de marges calendaires. |
| APQP-03 | M | Check-list, décision Go/Réserve/Stop motivée, soumission, vérification, approbation et retour motivé. Le Go exige les critères cochés et la clôture des livrables de la phase. Trois acteurs distincts et attestation liée à la session. La portée juridique de l’attestation reste à valider. |
| APQP-04 | M | Registre CC/SC/KC, symbole client, unité ou critère attributaire, historique, nouvelle révision sous le même identifiant et publication par un autre acteur. L’explorateur compte les liens visibles vers les révisions exactes dans AMDEC, Plan, MSA et SPC. |
| APQP-05 | S | Indicateurs d’avancement et de retard conservés. Registre des risques programme différé. |
| APQP-06 | S | Import nomenclature, PDF et DXF différé. |

Smart Project Builder prévisualise les cinq phases du modèle sélectionné. Smart Planning présente les dépendances enregistrées sur le projet et refuse les cycles. Quality Readiness Gate explique les critères et livrables en attente. Characteristic Impact Explorer interroge les tables sources sous leurs RLS. Il n’infère pas de rattachement PPAP en l’absence de FK directe à une révision de caractéristique.

Les référentiels réutilisent les droits `comptes:G` pour le nom d’entreprise, les sites, produits et postes du périmètre, et `processus:U` pour les opérations du projet. Les sélecteurs présentent des libellés et transmettent des identifiants stables. Le provisionnement d’une nouvelle entreprise conserve son workflow d’administration. Les anciennes versions APQP et les références des autres modules sont conservées.

## Recette

- Lint, build et 67 tests Vitest sur 15 fichiers. Les suites existantes MSA, SPC, AMDEC et PPAP font partie de cette non-régression.
- PostgreSQL 17.12 local avec toutes les migrations et des données fictives. Création cinq phases, approbation distincte, jalon incomplet refusé, reprise motivée, révision immuable, suspension, isolation entre entreprises, cycle refusé. Deux connexions concurrentes ont vérifié le verrou projet, le rejet du jeton périmé en `40001` et la conservation de la première modification.
- Chrome 1440, 768 et 390 px sur `npm.cmd run preview:apqp`. L’assistant fictif déroule cinq phases et crée un projet en mémoire. Les contrôles navigateur ont vérifié l’absence de trafic externe. [Planning 1440](screenshots/mission-009-3/planning-1440.png) · [Assistant 768](screenshots/mission-009-3/builder-768.png) · [Assistant 390](screenshots/mission-009-3/builder-390.png).
- La recette PostgREST avec de vraies sessions Supabase sur `q-nexus-test` attend la coordination d’équipe. La migration a été vérifiée localement. Le catalogue connecté peut rester vide jusqu’à la publication d’un premier modèle approuvé. Des exemples fictifs restent intégrés à la prévisualisation.

## Reprise après la recette manuelle

| Anomalie | Correction et vérification |
|---|---|
| APQP-001 | Le mock remplaçait le contenu des modèles par cinq libellés. Atlas Motors v3 contient désormais sa fixture définie explicitement, avec sept livrables et quatre jalons. Le backend instancie les livrables et jalons déclarés dans la transaction. Un modèle historique sans jalons conserve ce contenu. |
| APQP-002 et 004 | Libellés Livrable et Deliverable ajoutés. Les formulaires de planning emploient Planifié, En cours et leurs équivalents EN. |
| APQP-003 | Avec les deux dates, chaque phase reçoit au moins un jour. Les jours calendaires supplémentaires sont répartis selon les poids du modèle. Les échéances initiales des livrables et jalons suivent leur phase. Une fenêtre de moins de cinq jours ou des dates inversées sont refusées. |
| APQP-005 | Atlas Motors v3 avec Nabil El Amrani et le 9–20 décembre 2026 passe dans le mock. Le test PostgreSQL utilise les mêmes dates et distingue un titulaire valide au site d’un responsable affecté uniquement à un autre projet. Le refus manuel initial ne peut pas être attribué à un motif précis sans sa réponse serveur. Ces dates sont valides. |
| APQP-006 | Les erreurs de dates, modèle non approuvé, produit, responsable, droit, cycle, état concurrent et critères de jalon ont des messages ciblés FR/EN. |

Les commandes de planning sont maintenant sous le Gantt. Le graphe représente uniquement les dépendances déclarées et indique le chemin critique estimé, les durées inclusives en jours calendaires et les marges dans le réseau calculable. La prévisualisation est fictive et simule la création de projet en mémoire. Le backend et les transitions de jalon et caractéristique ont une recette SQL distincte.
