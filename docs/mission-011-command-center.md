# Mission 011 — Quality Command Center

La branche `feature/quality-command-center` part de `feature/quality-intelligence@b85c7ee`. La PR 011 cible la branche de la PR #10. Après intégration de #10, vérifier l’ancêtre commun, rattacher la PR 011 à `develop` et relancer la recette ciblée sur les écarts d’intégration avant validation.

## Expérience livrée

L’App Shell sépare design, contexte, navigation et modules. Il propose une sidebar rétractable, un menu mobile, un fil d’Ariane et une topbar avec sélecteur de périmètre, recherche, accès aux actions, langue, profil et déconnexion. La palette Q-NEXUS est portée par des tokens limités à l’espace privé. APQP, AMDEC, MSA, SPC, PPAP et Administration conservent leurs composants et protections.

L’accueil réutilise les projections de la mission 010. Il liste les projets autorisés et expose l’état du projet courant s’il est connu. Retards APQP, risques AP élevés, échéances visibles, verdicts MSA, réactions SPC et preuves PPAP proviennent du même instantané projet. L’indice interne distingue les états insuffisants, indisponibles, restreints et non applicables. Un zéro correspond à un comptage dans le périmètre observable. Les blocages demeurent indépendants de l’indice. Les actions réutilisent les liens et workflows source avec filtres de projet, module, échéance, priorité et responsable. L’accès en topbar ouvre ces actions et signaux, sans état de délivrance push ou e-mail.

La recherche Ctrl+K pagine huit résultats. Elle réutilise jusqu’à cent contextes projet autorisés, cinq cents objets du projet actif et le registre des routes autorisées. Les objets se consultent dans une fiche du Command Center qui propose la route du module si disponible. Les recherches au clavier annulent le délai précédent. L’accès à un autre projet passe par le sélecteur ou le répertoire Projet. Aucun index interentreprises de documents, aucun cache global et aucun accès privilégié.

## Matrice CDC et V0.5

| Exigence | Réalisation | Vérification |
| --- | --- | --- |
| TRA-01, TRA-05, S01 | Contexte entreprise/site/projet, routes privées, projection RLS, revalidation des droits et interruption sur changement | Vitest routes, révocation et contexte. Recette Cloud en attente. |
| TRA-02, TRA-03, S05 | Digital Thread et preuves versionnées de 010 accessibles dans le shell | Chrome sur e-Drive et contrôles locaux d’agrégation. |
| TRA-04, UC-10 | Points d’entrée vers les workflows existants et mesures explicables | Non-régression des modules, aucune mutation ajoutée. |
| TRA-07, UC-12 | Vue projet, six Core Tools, actions prioritaires, état et fraîcheur de la projection | Démonstration et assemblage local. |
| PDS-01 à PDS-05 | Point d’extension activable quand le vrai composant Plan et sa route sont intégrés | Assemblage local contre la PR #3. |
| SPC-01, APQP-01 à 04, PPAP-01 à 03 | Réutilisation des modules, contrats et pages existants | Tests module et parcours démo. |
| MOB-02 | Menu tactile et analyse responsive | Quatre largeurs Chrome. Application Capacitor hors de cette mission. |

Références de conception pertinentes reprises du [rapport 010](mission-010-quality-intelligence.md), notamment CDC p. 5–6 et V0.5 p. 11–13, 19–24 et 30–31.

## Démonstration et limites

`npm run preview:command-center` démarre [http://127.0.0.1:4184/](http://127.0.0.1:4184/). Le Command Center reprend e-Drive Gen 3. Ses ouvertures APQP, AMDEC, MSA, SPC et PPAP utilisent les composants réels et leurs fixtures individuelles. Ces fixtures ne sont pas une base de données commune. Le Plan et l’administration ne sont pas servis dans la démonstration. Les prévisualisations individuelles restent disponibles.

Les références consultées dans le nouveau shell sont en lecture seule. Les modules qui ne disposent pas d’une route par objet ouvrent la page générale du module source. Les comptes de production n’affichent aucune fixture. Le tableau indique des agrégats visibles, qui peuvent être partiels pour certains profils. Les tendances, la délivrance de notifications et la recette Auth/PostgREST ne font pas partie des résultats vérifiés.

Aucune nouvelle migration. Les références réservées du contrat, Plan, APQP et intelligence suivent l’ordre décrit dans [la coordination](coordination-malak.md). Aucun accès Supabase distant.

## Captures

- Accueil [1920 px](screenshots/mission-011/accueil-1920.png), [1440 px](screenshots/mission-011/accueil-1440.png), [768 px](screenshots/mission-011/accueil-768.png), [390 px](screenshots/mission-011/accueil-390.png).
- Digital Thread [1440 px](screenshots/mission-011/fil-1440.png) et [390 px](screenshots/mission-011/fil-390.png).

- [Centre d’actions à 1440 px](screenshots/mission-011/actions-1440.png).

## Budgets de chargement

Builds de production Vite, fichiers émis, compression gzip fichier par fichier. L’entrée désigne les JS et CSS référencés par index.html, avant ouverture d’un espace privé.

| Mesure | 010 | 011 |
| --- | ---: | ---: |
| Entrée JS et CSS, octets bruts | 510 096 | 399 180 |
| Entrée JS et CSS, octets gzip | 154 929 | 124 044 |
| Tous les JS émis, octets gzip | 956 963 | 964 106 |
| Chunk le plus lourd, ExcelJS, octets bruts | 927 212 | 927 212 |

L’entrée gzip baisse de 19,9 % grâce au chargement du shell après authentification. Le poids total JS augmente de 0,75 %. Vite conserve ses avertissements sur les plus gros chunks et la directive du runtime React Compiler. Les modules métier restent chargés à la demande.

## Validation

- Vitest sur la branche 011 : 78 tests, dont routes privées, recherche paginée, contrôle de révocation, changement de projet et absence de fuite d’agrégats.
- Lint et build de production réussis.
- Chrome : 1920, 1440, 768 et 390 px, sidebar et menu mobile au clavier, recherche Ctrl+K, fil numérique, centre d’actions, FR/EN et absence de requêtes externes pendant la démonstration. Les parcours APQP, AMDEC, MSA, SPC et PPAP ont été ouverts à 1920 et 390 px.

- Assemblage isolé Plan #3 et APQP #8 : 109 tests sur 19 fichiers, build réussi et lint sans erreur. Deux avertissements React préexistants dans le Plan. La sidebar donne accès au vrai Plan pour plan:R dans l’assemblage et maintient le refus aux autres profils.
