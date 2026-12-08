# M05.2 · Contrats du Plan de surveillance

## Proposition à valider

Le candidat SQL reste dans ce dossier. Son numéro de migration et son contenu sont à coordonner avec Zakaria avant toute intégration ou application. Il utilise les cinq migrations du socle à b080771 et la projection relationnelle AMDEC observée à 2cfa6a6.

- Le contenu de rédaction reprend le principe de l'instantané dans `coreflow_private.plan_contenu`. Les lecteurs génériques de `version_document` peuvent inclure les opérateurs et le PPAP. Le contenu privé protège les notes de justification et les sources. Son trigger réutilise le gel transactionnel du socle. À la soumission, les lignes complètes et leur provenance entrent dans le MLD dans la même transaction et le brouillon devient immuable.
- La génération prend une version PFMEA exacte et résout l'opération depuis le nœud 4M ou son plus proche parent portant une opération. Chaque contrôle produit une ligne. Il faut exactement une révision de caractéristique approuvée ou publiée par risque. Les associations manquantes ou ambiguës arrêtent la génération. Le numéro de révision optimiste et les verrous du document puis de la version sérialisent les écritures. Le rejeu de même source sur la révision courante conserve les champs. Le changement explicite de PFMEA dans un brouillon révisé régénère ses lignes et conserve le plan d'origine.
- Vérification et approbation exigent le droit Plan V, trois personnes distinctes et une attestation explicite attribuée à la session réelle. Les éléments de qualification associés à ces décisions et à la publication résident dans les tables de preuves protégées. L'équipe et l'encadrant doivent valider la portée juridique et documentaire de l'attestation.
- La qualification prend la décision MSA approuvée la plus récente pour le couple moyen/révision. Les décisions simultanées, la preuve insuffisante et les restrictions conditionnelles bloquent l'acceptation jusqu'à une règle de décision validée. La non-applicabilité est proposée par ligne et attestée par Qualité lors de la décision, selon les flags du moyen. Les dates d'effet et d'échéance sont vérifiées à chaque nouvel usage.
- Une publication prend effet à une date serveur pour un document. La dernière version effective s'applique à tous ses postes. Un poste supprimé d'une nouvelle version cesse de recevoir les lignes de ce document à la bascule. Un même projet peut contenir plusieurs documents et types de plan. La lecture filtrée vérifie l'affectation projet/site et l'état du poste. Il n'existe pas d'affectations utilisateur–poste dans le socle. Les plans historiques sans journal de publication restent consultables dans l'espace Plan et attendent une décision de reprise pour l'atelier.

## Interfaces et recette

| Exigence | Contrat |
|---|---|
| PDS-01 / APQP-04 / TRA-01,02 | `plan_surveillance_lire` expose PFMEA, opérations et révisions exactes. `plan_surveillance_action` couvre la génération et remonte les associations incohérentes. La recette de bout en bout avec la branche AMDEC intégrée reste à faire. |
| PDS-02/03 / TRA-04,05,09 | `plan_surveillance_creer` et `plan_surveillance_action` portent les quatre types, critères, lignes et transitions. Les versions historiques non issues de ce workflow sont lisibles. Leur conversion en brouillon est à définir. |
| PDS-04 / MSA-05 | `plan_surveillance_qualifier` donne les états à l'instant serveur. L'approbation et la publication contrôlent les preuves applicables et gardent leurs identifiants historiques. Le catalogue et les études MSA restent gérés en amont. |
| PDS-05 / MOB-02,08 | `plan_surveillance_poste` livre la version, la date d'effet, le poste, la ligne, l'opération, le moyen, la fréquence, l'intervalle de rappel s'il est configuré, la réaction et l'état du moyen. Les déclenchements des rappels, le scan et la persistance hors ligne restent à raccorder au parcours atelier. |
| SPC / PPAP-01 | Le client SPC réutilise `ligne_controle.id`. Le garde vérifie l'application de la publication à la date de la mesure sans modifier le suivi stable. Le PPAP prend l'identifiant exact de version publiée pour l'élément 7. `preuve_ppap` a déjà la FK composite. La sélection et l'association automatiques restent à raccorder au module PPAP. |
| TRA-03 | Les identifiants stables et les révisions permettent d'identifier les dépendances. Le moteur transverse de propositions d'impact n'est pas fourni par ces RPC. |

Sur une base PostgreSQL/Supabase **jetable**, appliquer les migrations du socle et d’AMDEC dans l’ordre, puis `supabase/seed.sql`, `M05_2_plan_surveillance.sql` et `M05_2_plan_surveillance_test.sql`. Ce dernier ouvre une transaction et annule ses fixtures à la fin. Il peut être exécuté via `psql -v ON_ERROR_STOP=1 -f <fichier>` sur cette base. Les tests frontend utilisent Vitest. La validation de production nécessite encore une recette Auth/PostgREST, un essai mobile sur appareil, le hors-ligne après redémarrage et une course entre connexions PostgreSQL indépendantes.

## M05.3 · État à la publication GitHub

La route privée et sa navigation sont livrées avec le code de la branche. Lorsque PostgREST renvoie `PGRST202` pour la RPC de lecture, l’écran annonce en FR/EN que la consultation, la création, la qualification, la validation et la publication sont indisponibles. Il propose de recharger et permet de revenir à l’espace privé. Les refus de droits et les autres erreurs gardent leur message propre. Les données de recette résident dans les tests TypeScript et SQL. Le service de production utilise le client Supabase authentifié commun.

| Exigence | État réel |
| --- | --- |
| PDS-01 | Vérifiée sur le schéma local avec des PFMEA de recette, y compris prévention, détection, lien 4M, révision exacte, associations ambiguës et rejeu. Recetter la projection produite par la branche AMDEC intégrée et deux générations simultanées sur des connexions distinctes. |
| PDS-02 | Les quatre types, les critères de sortie, les révisions et le workflow sont disponibles en recette. Les anciennes versions restent consultables. Valider la portée de l’attestation authentifiée et les modalités de reprise des anciens plans. |
| PDS-03 | Les champs obligatoires sont contrôlés dans l’interface et par la RPC de soumission. La projection normalisée et le gel après soumission ont été testés localement. |
| PDS-04 | Les statuts de qualification et les références historiques sont disponibles en recette. Les décisions conditionnelles bloquent la vérification, l’approbation et la publication selon la règle du candidat. Confirmer les critères avec l’équipe MSA et l’encadrant. |
| PDS-05 | **Ouverte.** La publication effective par poste et sa lecture en ligne sont testées localement. Le contrat expose l’intervalle de rappel. Le déclenchement des rappels, la persistance après fermeture et redémarrage, la gestion du cache périmé, le scan et la recette sur appareil restent à livrer avec l’atelier. |

### RPC et garde-fous proposés

| RPC publique | Périmètre |
| --- | --- |
| `plan_surveillance_lire` | Lecture sur projet autorisé et versions visibles selon les droits. Les détails PFMEA sont soumis au droit AMDEC. |
| `plan_surveillance_creer` | Droit Plan C. Création atomique du document et du brouillon, avec rejeu par identifiant de document. |
| `plan_surveillance_action` | Droits Plan C, U ou V selon la transition. Les écritures vérifient la révision optimiste et verrouillent le document avant la version. Les décisions exigent une attestation explicite. |
| `plan_surveillance_qualifier` | Droit Plan U. Résolution sur le couple moyen/révision et preuves valables à la date applicable. |
| `plan_surveillance_poste` | Droit Plan R sur l’affectation active. Lecture de la dernière version effective pour le projet et un poste actif du site. |

Le candidat ajoute les instantanés et preuves de décision privés, le journal des publications et leurs protections d’immuabilité. Il resserre la visibilité de `source_controle` sur les lignes consultables et ajoute un contrôle de date d’effet à l’entrée SPC. Les tables de travail et les fonctions internes ne sont pas exposées aux comptes applicatifs. Les RPC publiques exigent une session active et vérifient l’appartenance et le périmètre côté serveur.

### Coordination avant intégration

- **Zakaria et AMDEC.** Aligner `src/App.tsx`, `src/features/admin/workspace.tsx` et `src/i18n/index.ts` en conservant les deux routes, les contrôles d’accès et les traductions. Confirmer la projection du contrôle vers le risque, la version PFMEA, l’arbre 4M et la révision de caractéristique. Convenir du numéro et de l’ordre de la future migration. Le candidat Plan reste hors du répertoire des migrations actives.
- **APQP.** Vérifier sur un projet réel que l’identité et la révision exacte de la caractéristique, les tolérances et les symboles se propagent sans ressaisie.
- **MSA.** Valider le choix de la preuve applicable par méthode et domaine, les restrictions conditionnelles et la justification de non-applicabilité.
- **SPC.** Valider la sélection historique d’une ligne plan à la date de mesure et la décision de comparabilité quand la référence statistique change.
- **PPAP.** Valider le choix d’une version publiée pour l’élément 7 et raccorder son association automatique au dossier.

### Activation ultérieure après accord explicite

1. Confirmer ensemble le contenu, l’ordre et le numéro de la migration. Vérifier comment traiter les publications historiques sans date d’effet et confirmer le circuit de décision. Produire une migration active à partir du candidat uniquement après cette validation.
2. Rejouer le candidat et sa recette sur une base **jetable** équipée du socle et du schéma AMDEC retenu. Utiliser le chargement de données de recette uniquement dans cette base, selon les commandes de la section précédente.
3. Sur un environnement de recette séparé, comparer l’historique des migrations, vérifier sauvegarde et restauration, puis appliquer la version validée. Vérifier que le cache de schéma PostgREST expose les cinq RPC et régénérer les types Supabase depuis ce schéma. Recetter via de vraies sessions Auth et le client PostgREST avant toute décision d’activation sur l’environnement partagé.
4. Avec des comptes de recette de plusieurs entreprises, sites et projets, vérifier l’anonyme, le rôle insuffisant, une session révoquée, une appartenance suspendue avec jeton encore valide, l’accès atelier limité au poste demandé, la confidentialité du contenu brouillon et des preuves, et l’audit en ajout seul. Tester deux sessions concurrentes pour génération, soumission et publication, puis la révision à date future et l’historique SPC/PPAP.
5. Recetter sur appareil l’enchaînement publication, affichage au poste, rappel, coupure réseau, fermeture, redémarrage et resynchronisation. Vérifier la durée de validité du cache et l’effet d’une révocation avant de clore PDS-05.

## M05.4 · Base AMDEC et contrats de raccordement

Zakaria a développé l’AMDEC initiale, puis Aya l’a reprise et terminée. La reprise d’interface `c9483cf` et le raccordement du routage `0c76c52` sont disponibles sur GitHub. Le commit `0c76c52` est déjà intégré dans `origin/develop` par `b21347e`. Aya commence le MSA et prendra ensuite la métrologie intelligente. Malak finalise exclusivement le Plan.

### AMDEC → Plan · PDS-01, APQP-04 et TRA-01/02

Le Plan doit consommer la projection SQL du workflow AMDEC intégré. À la soumission AMDEC, `amdec_workflow` appelle `amdec_projeter`. La projection du contrôle suit `controle_amdec → risque → mode_defaillance → fonction → structure_amdec`. Le champ `characteristic` de la fonction renseigne `risque_caracteristique.revision_caracteristique_id`. Il est facultatif dans AMDEC. Une PFMEA approuvée peut donc contenir un contrôle dont le Plan ne sait pas déterminer la révision. Remonter l’écart à la source et demander la correction via une nouvelle version PFMEA si la version est approuvée. La génération du Plan doit préserver le contrôle source et la version PFMEA exacte, puis choisir l’opération la plus proche dans l’arbre 4M.

Recetter la génération depuis une PFMEA créée, soumise et approuvée avec le workflow intégré. Inclure un contrôle de prévention, un de détection, un nœud 4M dont l’opération vient d’un parent et une révision APQP exacte. Tester les références manquantes, la lecture bornée au projet, le rejeu sans doublon et une nouvelle PFMEA dont les identifiants de contrôle changent. Le choix de conserver des champs de rédaction lors d’un changement de version PFMEA exige une règle de correspondance explicite.

### MSA et métrologie intelligente → Plan · PDS-04, MSA-05 et S03

La branche `origin/feature/msa` à `ec9051b` est un point d’observation du chantier MSA démarré. Le contrat public observé `msa_qualification(instrument, projet, révision, méthode de mesure, domaine, date)` exige `msa:R`. Il ne peut pas être le contrat direct de lecture au poste pour l’opérateur, dont le droit est `plan:R`.

| Interface à convenir avec Aya | Données et règles attendues par le Plan |
| --- | --- |
| Qualification MSA | Projet/site, instrument, révision exacte de caractéristique, méthode de mesure codifiée, domaine/contextualisation et date de vérification. Renvoyer le verdict motivé, les restrictions, les versions exactes de l’étude et de l’étalonnage, leur échéance et la décision de non-applicabilité. Fixer le traitement des ex æquo, des preuves insuffisantes et des conditions nécessitant une décision qualité. |
| Métrologie intelligente | Identifiant d’instrument stable dans son site, statut opérationnel, date d’effet et de constat du statut, références d’étalonnage et échéance. Définir le contrat de révocation et la visibilité pour chaque rôle. Les capteurs, protocoles et algorithmes relèvent du chantier d’Aya. |
| Usage par Plan et SPC | Fournir une projection limitée aux droits du module appelant. Figer les traces de décision et les preuves historiques, réévaluer à la prise d’effet et à la date de mesure selon le parcours. Encadrer la durée du cache et le blocage en cas de preuve périmée ou insuffisante. |

### Travaux indépendants côté Plan

- PDS-01 et TRA-01/02. Recette de la projection AMDEC réelle et restitution des écarts par contrôle, avec un jeu d’essai local.
- PDS-02, PDS-03 et TRA-04/05. Durcir les validations, le rejeu et les transitions. Vérifier l’immuabilité, les références et l’audit indépendamment du futur résolveur. Les bornes de saisie des lignes sont désormais validées avant les actions d’enregistrement et de soumission.
- PDS-05 et MOB-02/08. Préparer la consommation de l’instantané publié au poste, la gestion de date d’effet, les rappels et la recette du cache en local avec des verdicts de qualification de recette. Toute décision réelle reste soumise au serveur et au contrat validé avec Aya.

## M05.5A · Recette de synchronisation

Base intégrée `b21347e`. Le candidat Plan et sa recette ont été exécutés après les 17 migrations communes et AMDEC et le seed dans PostgreSQL 17.5 embarqué (PGlite). Les rôles et les catalogues Auth et Storage ont été reproduits pour la recette SQL. Une vérification supplémentaire a repris `mission_005_amdec_workflow.sql` en mémoire, lu les deux contrôles à l’approbation et généré le Plan après la publication. Les deux lignes ont repris l’opération et la révision APQP exactes. La recette du Plan inclut la remontée des révisions manquantes et ambiguës, ainsi que la conservation du brouillon après échec.

Pour M05.5B, compléter ce scénario dans une instance Supabase de recette avec Auth/PostgREST et des connexions concurrentes. Confirmer le schéma de preuve par méthode, domaine et date avec Aya, puis harmoniser le contrôle du socle à l’approbation, celui du candidat à la date d’effet et celui de SPC à la date de mesure. Valider les critères de sortie par type, la signature, la reprise des versions historiques et le périmètre de poste avant activation. Traiter séparément les rappels et le cache atelier.
