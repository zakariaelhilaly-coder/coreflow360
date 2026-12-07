# Conformité SQL au modèle logique V0.5

Le [dossier de conception V0.5](CoreFlow360_Dossier_conception_V05.pdf), pages 31 à 36, est la référence de ce tableau. Les 68 tables sont dans `public`. Le schéma `coreflow_private` contient les fonctions internes. Le catalogue Supabase fournit `auth.users` et les tables de stockage.

| V0.5 | Tables du MLD | Tables SQL | Intégrité et différences |
| --- | --- | --- | --- |
| §6 | entreprise, site, utilisateur, membre_entreprise | `entreprise`, `site`, `utilisateur`, `membre_entreprise` | Identité reliée à Auth, appartenance unique, suspension prise en compte lors de la lecture. |
| §6 | role, permission, role_permission, heritage_role, affectation | `role`, `permission`, `role_permission`, `heritage_role`, `affectation` | Huit rôles, matrice §2.1, héritage opérationnel, absence de cycles et appartenance active à l’affectation. FKs composites sur société, site et projet. |
| §6 | produit, projet, modele, grille_cotation | `produit`, `projet`, `modele`, `grille_cotation` | Références, modèles et grilles dans la même entreprise. Chaque grille utilisée conserve sa version. |
| §6 | phase, livrable, jalon | `phase`, `livrable`, `jalon` | Numéros de phase de 1 à 5, livrables par phase et jalons avec checklist, décision et signature. La création des cinq phases depuis un modèle relève du service APQP. |
| §6 | caracteristique, revision_caracteristique | `caracteristique`, `revision_caracteristique` | Identité réutilisable, versions de spécifications, catégorie et symbole client. |
| §6 | processus, operation, flux_operation | `processus`, `operation`, `flux_operation` | Graphe d’un même processus. Le contrôle interdit un cycle composé uniquement d’arcs ordinaires. |
| §6 | poste, ordre_fabrication | `poste`, `ordre_fabrication` | Poste identifié dans un site, ordre et lot dans un projet. |
| §6.1 | etude_amdec, structure_amdec, fonction | `etude_amdec`, `structure_amdec`, `fonction` | DFMEA/PFMEA, structure 4M et opération du graphe, contenu rattaché à une version AMDEC. |
| §6.1 | mode_defaillance, effet, cause, risque, risque_caracteristique, controle_amdec, action_amdec | `mode_defaillance`, `effet`, `cause`, `risque`, `risque_caracteristique`, `controle_amdec`, `action_amdec` | Chaîne sur la même version, grille versionnée, contrôles et actions avec provenance typée. La grille de calcul AP autorisée reste à fournir. |
| §6.1 | plan_surveillance, ligne_controle, source_controle | `plan_surveillance`, `ligne_controle`, `source_controle` | Types de plan, informations de réaction et provenance de PFMEA approuvée dans le même projet. L’approbation vérifie sources et qualification applicable. Génération automatique par le futur service. |
| §6.1 | instrument, etalonnage, etude_msa, mesure_msa | `instrument`, `etalonnage`, `etude_msa`, `mesure_msa` | Instrument par site, historique daté, méthodes et décisions, mesures par pièce/opérateur/essai. Les calculs MSA seront exécutés par le service Python. |
| §6.2 | bibliotheque_amdec, entree_generique, modele_amdec, modele_amdec_entree | `bibliotheque_amdec`, `entree_generique`, `modele_amdec`, `modele_amdec_entree` | Isolation entreprise, révisions et composition figées à la publication, provenance des copies identifiée. |
| §6.3 | suivi_spc, configuration_spc, sous_groupe, qualification_sous_groupe, mesure_spc | `suivi_spc`, `configuration_spc`, `sous_groupe`, `qualification_sous_groupe`, `mesure_spc` | Suivi stable, configuration datée, plan publié, cohérence caractéristique/poste/opération/OF, preuve historique exacte, original et correction conservés. Un UUID accepté référence au plus un sous-groupe. |
| §6.3 | alerte, reaction | `alerte`, `reaction` | Clé groupe/règle, dates de détection et de confirmation, réaction et décision distinctes, insertion transactionnelle dans l’outbox. |
| §6.3 | operation_sync, conflit_sync | `operation_sync`, `conflit_sync` | UUID, résultat du serveur et empreinte SHA-256 fournie par le serveur, rejeu identique et conflit divergent conservé avec déduplication de l’empreinte reçue. |
| §6.4 | dossier_ppap, element_ppap, preuve_ppap | `dossier_ppap`, `element_ppap`, `preuve_ppap` | Niveaux 1 à 5, 18 catégories exigées à l’approbation, preuve d’une version approuvée du projet. Le PSW est un document du workflow PPAP. Sa production et sa signature métier restent à intégrer. |
| §6.4 | document, version_document, approbation, audit_log | `document`, `version_document`, `approbation`, `audit_log` | Version figée dès soumission, vérification et approbation signées par deux personnes habilitées, publication sans changement de contenu, audit en ajout seul. |
| §6.4 | non_conformite, piece_jointe, partage_document | `non_conformite`, `piece_jointe`, `partage_document` | Poste cohérent, rattachement facultatif au risque, lien de stockage privé et partage de version à expiration. |
| §6.4 | notification, notification_envoi, appareil_push, regle_routage_alerte, outbox_evenement | `notification`, `notification_envoi`, `appareil_push`, `regle_routage_alerte`, `outbox_evenement` | Routage par site/poste/niveau, propriétaire du jeton et clé d’envoi, accusé séparé de la réaction. Le processus d’envoi et le planificateur d’escalade restent à intégrer. |

## Choix d’implémentation et décisions à valider

- Trois migrations couvrent le référentiel et les accès, les modules métier, puis les services et la sécurité. Les FKs vers les versions et la synchronisation sont ajoutées dans le troisième bloc pour résoudre leurs dépendances.
- Les colonnes de périmètre répétées portent des FKs composites. Les dates sont horodatées quand elles déterminent un droit ou une qualification. Les codes SQL sans accents sont traduisibles par l’application.
- La matrice fournit les droits métier, tandis que les clients authentifiés ont des politiques de lecture seulement. Les écritures privilégiées et mutations transactionnelles sont à exposer plus tard via des RPC ou services autorisés. Aucun rôle applicatif ne reçoit de droit direct sur le journal, les jetons ou l’outbox. Une affectation externe est limitée au projet explicitement assigné, avec partage documentaire séparé.
- Le contrôle SPC oppose la date de mesure à l’étalonnage le plus récent et aux études approuvées de la méthode concernée. Une exception d’applicabilité exige une justification. Les seuils MSA, les méthodes de qualification par instrument, les dérogations et l’habilitation des vérificateurs par client restent à valider. La migration retient deux acteurs distincts disposant du droit de validation du module pour le workflow générique.
- La règle SPC-01 du cahier des charges classe l’instrument connecté en M, alors que MOB-04 classe l’acquisition Bluetooth/USB en S. L’encadrant doit arbitrer la portée de l’acquisition avant sa mise en œuvre. Le schéma conserve les moyens et les mesures concernés.
- Le format de la preuve de signature, le parcours de correction d’une soumission refusée, les délais de routage par défaut, la rétention et la suppression des objets privés restent à valider. Les adresses du jeu de démonstration sont fictives et ses signatures sont des marqueurs de test.

## Exécution locale

Les migrations et `supabase/seed.sql` s’appliquent à une base de développement jetable et vide. Le seed ajoute deux entreprises et un parcours PFMEA → plan → qualification MSA → SPC → PPAP, sans compte de connexion prêt à l’emploi. Ne pas charger ce seed sur le projet distant.

Lorsque Supabase CLI et Docker sont disponibles, initialiser la configuration locale si elle manque, démarrer le service local et réinitialiser uniquement sa base avec `supabase db reset --local`. Utiliser l’URL PostgreSQL **locale** fournie par `supabase status` et exécuter la suite dans une transaction annulée.

```sh
psql "<URL_POSTGRES_LOCALE>" -v ON_ERROR_STOP=1 -f supabase/tests/database/mission_003.sql
```

Les migrations, le seed et la suite SQL ont aussi été exécutés en mémoire avec PGlite 0.6.2, en simulant les rôles et tables de base de Supabase Auth et Storage. Cette exécution vérifie le moteur PostgreSQL, les contraintes, les déclencheurs et les politiques RLS SQL exercées par la suite.

Le schéma a ensuite été appliqué et vérifié sur Supabase Cloud avec PostgreSQL 17.12. La migration corrective `20261207000400` ajoute l’autorisation de téléchargement liée à la session Auth et ferme l’accès Storage direct. Les résultats de la recette Cloud sont documentés dans le [plan de recette Supabase Cloud](RECETTE_SUPABASE_CLOUD.md).
