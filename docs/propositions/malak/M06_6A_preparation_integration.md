# M06.6A — Préparation de l’intégration PPAP, Plan et Digital Thread

10 décembre 2026 · `feature/ppap` · lot documentaire

Le CDC pp. 4–5 et la conception V0.5 pp. 16, 24 et 37 relient l’assemblage des 18 catégories et les exigences client (PPAP-01/02, M) à des preuves dans leur version exacte (S06, TRA-04/05). Le PSW signé relève de PPAP-03 (M). PPAP-06 relève de V2. Les signaux d’impact décrits ici préparent TRA-02/03 et ne déclenchent aucune nouvelle soumission. [CDC](../../CDC-%20Application%20web%20et%20mobile%20de%20digitalisation%20des%20Core%20Tools.pdf) · [Conception V0.5](../../CoreFlow360_Dossier_conception_V05.pdf) · [Preuves M06.3B](M06_3B_preuves_ppap.md) · [PSW M06.4](M06_4_psw_officiel.md) · [FAI M06.5A](M06_5A_fai_en9102.md) · [Partage M06.5B](M06_5B_partage_client.md)

## Références vérifiées

| Référence | SHA consulté | État GitHub et contrat examiné |
| --- | --- | --- |
| `origin/develop` | `54e935b7eade1cfbad88798fde566cbdd6cb7717` | Contient le contrat MSA–Plan–SPC `20261210000400`. |
| [Plan #3](https://github.com/zakariaelhilaly-coder/coreflow360/pull/3) | `9ad6ac363bfd224ff6ddcfa32336ec3e452f763c` | Ouverte vers `develop`. Migration `20261210000500_plan_surveillance.sql`. |
| [APQP #8](https://github.com/zakariaelhilaly-coder/coreflow360/pull/8) | `f6f17c6018d6810aedefcbc4eff57ace154b0c82` | Ouverte vers `develop`. Migration `20261211000100_apqp_integration.sql`. |
| [Quality Intelligence #10](https://github.com/zakariaelhilaly-coder/coreflow360/pull/10) | `b85c7ee27e0a74d97129f9e38dd817d56b767cd3` | Ouverte vers `develop`. Migration `20261212000100_quality_intelligence.sql` et Digital Thread. |
| [Command Center #11](https://github.com/zakariaelhilaly-coder/coreflow360/pull/11) | `3ed8fe11a4794ba8a851e5a4239619fc78de9b6d` | Ouverte vers `feature/quality-intelligence`, au SHA de la #10 ci-dessus. |
| [PPAP #13](https://github.com/zakariaelhilaly-coder/coreflow360/pull/13), point de départ | `b40e76ef7ec543fbbdc3a29e66f2562d4056f565` | Ouverte vers `develop`. HEAD local et distant concordants avant le lot. |

## Élément 7 · appliquer la publication d’un document Plan

**Réalisé sur PPAP.** `preuve_ppap.version_document_id` fige l’UUID source. `20261213000400_ppap_preuves.sql` sépare lecture, recherche et mutation du brouillon. L’élément 7 est exclu de la recherche et de l’ajout génériques. Le point privé `ppap_etat_preuve_plan(p_cible, p_preuve)` rend `plan_en_attente` pour une version Plan recevable au regard des contrôles préalables. La complétude côté serveur bloque une soumission lorsque cet élément est obligatoire et insatisfait. Les versions déjà soumises conservent leurs états de preuve figés.

**Contrat de la #3.** `plan_surveillance_action(..., 'publier', p_input)` prend `p_input.effective` en `timestamptz`. La publication d’une version approuvée écrit `plan_publication(version_id, projet_id, date_effet, publie_par, publie_le, qualification)` et passe `version_document.statut` à `publie` dans la même transaction. La publication est immuable. La clé est l’UUID de version et la FK impose le même projet. Pour un même document, la publication impose la progression de la date d’effet et du numéro. `coreflow_private.plan_publication_applicable(p_document uuid, p_date timestamptz)` sélectionne la version publiée dont `date_effet <= p_date`, par date d’effet décroissante, numéro décroissant puis UUID. Ce résolveur est privé. `plan_surveillance_poste` projette les lignes d’un poste à `now()`. `plan_surveillance_lire` sert l’espace Plan. Aucun de ces RPC publics ne constitue le résolveur PPAP daté.

**Décisions à confirmer avec Aya.** Choisir l’événement métier qui fournit la date PPAP, son fuseau et sa précision, l’acteur qui la renseigne, le moment où elle est figée et les changements autorisés lors d’une révision PPAP. La création technique, la date de consultation et la date de publication du Plan sont des valeurs différentes. Définir comment le dossier désigne le document Plan si plusieurs sont éligibles dans le même projet. Proposition à valider : choix explicite d’un document dans un ensemble autorisé et défini par le contexte métier. Préciser si le type de Plan, le produit, le processus ou un autre périmètre en borne l’éligibilité et si un dossier peut exiger plusieurs documents. Un choix ambigu bloque la résolution.

**Prêt à raccorder après décision et disponibilité de la migration.** Côté serveur PPAP, contrôler session, appartenance active, périmètre entreprise/site/projet, droit PPAP pour l’action et visibilité documentaire avec `lit_version`. Appeler le résolveur éprouvé dans une opération transactionnelle et comparer l’UUID sélectionné à l’UUID applicable. Traiter explicitement l’absence de dépendance, de date, de document désigné ou de publication applicable. Masquer les métadonnées d’une source illisible. Lors de la soumission, vérifier sous les verrous du workflow PPAP et figer la provenance minimale (document, version, date de référence, date d’effet et publication source). Une publication ultérieure ne remplace jamais l’UUID déjà figé. Reprendre ensemble l’évaluateur, l’ajout/recherche et le garde de complétude. L’adaptateur de présentation et son type attendent la règle de sélection et la projection sécurisée validées.

## Digital Thread · preuves, signaux et historique

**Contrat observé dans la #10.** `src/services/coherence/contracts.ts` valide un `Snapshot` avec `scope(company, site, project)`, `evaluatedAt`, disponibilité par module, `nodes`, `edges` et `checks`. `source.ts` charge des collections bornées sous RLS et revérifie les droits avant retour. Le dossier, sa version et ses éléments sont des nœuds distincts (`dossier:<uuid>`, `document:<uuid-version>`, `element:<uuid>`). Les relations `document`, `document-version` et `proof` matérialisent les liens enregistrés entre objets visibles. `impact/thread.ts` parcourt ces liens et propose des revues pour six scénarios (tolérance, méthode, instrument, révision, opération, poste). La #10 expose une projection en lecture et le RPC `qualite_contexte_spc` pour des verdicts SPC. Aucun flux d’événements PPAP, abonnement ou contrat d’ingestion n’y est exposé.

Le contrôle `PPAP_EVIDENCE` de la #10 renvoie `not-applicable` si l’élément est exclu, `insufficient` sans preuve projetée, et `fail` si une version approuvée/publiée plus récente du même document est visible, sinon `pass` avec le lien visible. Cette heuristique ne connaît ni la date Plan du dossier, ni les profils spécialisés, ni les états figés PPAP. Elle peut signaler une preuve historique simplement parce qu’une révision plus récente existe. Lors du raccordement, utiliser le verdict serveur PPAP pour qualifier l’état métier et réserver le graphe existant aux impacts et liens visibles. La consultation courante du graphe et l’état du dossier au moment de la soumission sont deux lectures distinctes.

| Classification proposée | Information nécessaire | Effet |
| --- | --- | --- |
| Preuve obsolète | En brouillon, verdict du serveur PPAP. Règle existante pour les pièces génériques du même document, règle datée et spécialisée à valider pour le Plan. | Signaler la pièce et appliquer le garde de complétude. |
| Impact potentiel | Événement confirmé et lien visible vers une version ou un élément exact. | Proposer une revue dans le moteur existant. Garder le lien d’origine et le snapshot soumis. |
| Information insuffisante | Source invisible, dépendance indisponible, projection bornée ou lien métier absent. | Afficher l’état disponible (`denied`, `unavailable` ou `insufficient`) sans métadonnées protégées. Ne pas conclure à une absence métier ou à une conformité. |

### Signaux candidats à raccorder

| Signal | Source et corrélation proposées | Interprétation |
| --- | --- | --- |
| Profil client publié | `ppap.profil_publie` / `ppap.profil_associe`. UUID exact du profil associé et périmètre client/projet/niveau. | Revue du profil applicable. Les versions historiques restent sur leur profil exact. |
| Preuve remplacée | `ppap.preuve_ajoutee` et `ppap.preuve_retiree`. UUID de version PPAP, catégorie, ancien et nouvel UUID documentaires. | Le remplacement se déduit des liens effectivement modifiés. Aucun événement atomique de remplacement n’est présumé. |
| Plan publié | Insertion auditée de `plan_publication`. UUID document/version/projet et date d’effet. | Revue des dossiers liés au document. Vérifier l’applicabilité avant de conclure, surtout si la publication est future. |
| Révision APQP publiée | Dans #8, révision de caractéristique publiée avec UUID exact et caractéristique stable. | Suivre uniquement les liens matérialisés vers Plan, AMDEC, SPC ou preuve PPAP. Un projet commun ne suffit pas. |
| Révision de fiche FAI | `ppap.fai_enregistre`. Version PPAP et révision de fiche. | Signal de revue. La fiche provisoire reste hors de la complétude. |
| Correction PSW | `ppap.psw_enregistre` / `ppap.psw_revision`. Version exacte, révision de fiche ou version parente. | Revue du dossier concerné. La correction n’atteste ni signature ni publication. |
| Nouvelle version du dossier | Création documentaire avec UUID de dossier, UUID exact et parent si enregistré. `ppap.psw_revision` matérialise aujourd’hui le parcours de correction. | Ajouter une version distincte au fil. Conserver toutes les références historiques. |

Aucun producteur, consommateur ni accès au journal d’audit brut n’est ajouté. Le futur raccordement transmet des faits minimaux autorisés et des identifiants exacts. Définir avec Aya quel service projette ces faits avant d’étendre le schéma commun.

## Command Center · destination PPAP existante

`src/App.tsx` déclare déjà la route privée `/espace/ppap`. `src/features/admin/workspace.tsx` charge à la demande `src/features/ppap/ppap-workspace.tsx` et exige un contexte actif avec `ppap:R` ou `ppap:C`. Le workspace choisit le dossier et sa version dans la liste autorisée. La #11 reprend cette destination et ces droits dans `workspace-navigation.ts`. `command-data.ts` filtre la projection sur entreprise/site/projet et relie un objet au module quand il est disponible. La recherche par objet ouvre le Command Center via `?objet=`, et le lien de source ouvre le module. Le futur raccordement peut réutiliser la destination actuelle sans route supplémentaire. Un lien ciblant un dossier ou une version suppose un contrat commun et une nouvelle vérification des droits dans PPAP. Les RPC d’écriture conservent leurs droits propres.

## Transmission à Aya et recette commune

1. Valider la date et la sélection de document Plan, puis l’ordre de composition sur une base jetable : `20261210000400` déjà dans `develop`, `20261210000500` (#3), `20261211000100` (#8), `20261212000100` (#10), puis les migrations PPAP selon leurs numéros. Le Command Center #11 dépend du code #10. Si la recette Cloud du Plan reste bloquée, le travail local peut se poursuivre avec une composition coordonnée et isolée.
2. Recetter le contrat Plan avec le vrai résolveur : date absente, zéro ou plusieurs documents, projet/site/entreprise différent, session et appartenance révoquées, source illisible, version approuvée seule, publication future, instant `date_effet`, versions successives, concurrence et identité de l’UUID figé. Tester le refus d’une soumission incomplète et la lecture du dossier historique après une nouvelle publication.
3. Recetter le fil : événements sur la bonne version, suppression ou absence de liens visibles, droits révoqués pendant la lecture, projet distinct, source indisponible, absence d’information, projection incomplète, historique inchangé. Comparer les verdicts de brouillon et de dossier soumis au serveur PPAP, puis tester le raccourci FR/EN avec `ppap:R`, `ppap:C` et sans droit PPAP. Vérifier les actions côté serveur séparément.
4. Garder les décisions PSW officiel, élément 18, FAI recevable et mandat client dans leurs workflows respectifs. Consigner séparément les essais locaux combinés et la future recette Auth/PostgREST réelle.

**Périmètre livré.** Le contrat, les décisions ouvertes et la recette commune sont documentés. Le code PPAP possède déjà le point d’extension Plan et la destination Command Center. Le lien Plan daté, les signaux Digital Thread et la navigation combinée attendent la coordination de branches. Les gardes métier en place continuent de s’appliquer.

## Vérifications exécutées

- Vitest existant : 80 tests sur 80 dans 13 fichiers. Lint, TypeScript, builds Vite application et aperçu PPAP, et `git diff --check` réussis. Les builds ont signalé la taille de certains blocs et la directive du runtime React.
- PostgreSQL 17.12 jetable : 34 migrations de `feature/ppap`, 11 suites existantes réussies (PPAP M06.2 à M06.5B, AMDEC, MSA, SPC), RLS active sur les 69 tables publiques. Les suites PPAP couvrent notamment les UUID de preuve, les droits, les preuves invisibles ou obsolètes, les snapshots historiques et le cas du contrat Plan indisponible. Auth et Storage utilisent des catalogues et des sessions synthétiques.
- Recette combinée Plan/PPAP/Digital Thread/Command Center et essais Auth/PostgREST réels non exécutés. Ce lot ajoute uniquement de la documentation.
