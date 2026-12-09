# M05.2 · Contrats du Plan de surveillance

## Proposition à valider

Le candidat SQL reste dans ce dossier. Son numéro de migration et son contenu sont à coordonner avec Zakaria avant toute intégration ou application. La version M05.5B utilise les cinq migrations communes et les douze migrations AMDEC intégrées à `b21347e`.

- Le contenu de rédaction reprend le principe de l'instantané dans `coreflow_private.plan_contenu`. Les lecteurs génériques de `version_document` peuvent inclure les opérateurs et le PPAP. Le contenu privé protège les notes de justification et les sources. Son trigger réutilise le gel transactionnel du socle. À la soumission, les lignes complètes et leur provenance entrent dans le MLD dans la même transaction et le brouillon devient immuable.
- La génération prend une version PFMEA exacte et résout l'opération depuis le nœud 4M ou son plus proche parent portant une opération. Chaque contrôle produit une ligne. Il faut exactement une révision de caractéristique approuvée ou publiée par risque. Les associations manquantes ou ambiguës arrêtent la génération. Le numéro de révision optimiste et les verrous du document puis de la version sérialisent les écritures. Le rejeu de même source sur la révision courante conserve les champs. Le changement explicite de PFMEA dans un brouillon révisé régénère ses lignes et conserve le plan d'origine.
- Vérification et approbation exigent le droit Plan V, trois personnes distinctes et une attestation explicite attribuée à la session réelle. Les éléments de qualification associés à ces décisions et à la publication résident dans les tables de preuves protégées. L'équipe et l'encadrant doivent valider la portée juridique et documentaire de l'attestation.
- La qualification prend la décision MSA approuvée la plus récente pour le couple moyen/révision. Les décisions simultanées, la preuve insuffisante et les restrictions conditionnelles bloquent l'acceptation jusqu'à une règle de décision validée. La non-applicabilité est proposée par ligne et attestée par Qualité lors de la décision, selon les flags du moyen. Les dates d'effet et d'échéance sont vérifiées à chaque nouvel usage.
- Une publication prend effet à une date serveur pour un document. La dernière version effective s'applique à tous ses postes. Un poste supprimé d'une nouvelle version cesse de recevoir les lignes de ce document à la bascule. Un même projet peut contenir plusieurs documents et types de plan. La lecture filtrée vérifie l'affectation projet/site et l'état du poste. Il n'existe pas d'affectations utilisateur–poste dans le socle. Les plans historiques sans journal de publication restent consultables dans l'espace Plan et attendent une décision de reprise pour l'atelier.

## M05.5B · Règles retenues et recette

### Génération et changement de PFMEA

- `plan_surveillance_action(..., 'generer', ...)` verrouille le document puis sa version. La génération et la sauvegarde vérifient le jeton du brouillon sous verrou. Un rejeu de la même source avec le jeton courant retourne la version sans modifier le brouillon. Une requête concurrente avec le jeton antérieur reçoit `40001`. Une source vide, incomplète ou ambiguë laisse intactes la source, les lignes et la révision optimiste existantes.
- Le changement est proposé uniquement dans le brouillon d’une révision du Plan. Un appel avec la nouvelle PFMEA renvoie `replacement.review` et `replacement.changes`. L’application exige ensuite `replace: true` et le résultat exact de la comparaison, lié à la version du Plan, au jeton et à la PFMEA cible.
- La règle candidate rapproche, dans le même document AMDEC, la clé logique du risque issue de l’instantané et le type prévention/détection. La reprise des saisies exige une correspondance unique des deux côtés, la même opération et révision APQP, la même description de contrôle et le même contenu de risque comparé. Un contrôle modifié repart avec des champs manuels à renseigner. Une source sans identité logique démontrable ou avec plusieurs correspondances est signalée comme incertaine. Les sources ajoutées, supprimées, modifiées, inchangées et incertaines sont listées avant confirmation.
- L’application du changement archive l’instantané précédent et la comparaison dans `coreflow_private.plan_remplacement`, dans la même transaction que la mise à jour. Les rédacteurs disposant également de la lecture AMDEC peuvent consulter les anciennes saisies dans l’historique. Le Plan précédent garde ses propres références. Cette règle conservatrice reste une proposition à valider avec l’équipe.

### Workflow, qualification et droits

- Le Plan conserve les quatre types et exige un critère de sortie pour Safe Launch à la soumission. Le message distingue une donnée obligatoire manquante, une valeur invalide, un jeton dépassé et une version obsolète. Les UUID et types JSON de rédaction, les bornes des effectifs et rappels, les opérations, les révisions et les références de site sont vérifiés avant projection des lignes.
- Les décisions exigent le droit Plan V et trois acteurs distincts pour rédaction, vérification et approbation. L’attestation lie acteur de session, version, date et étape. Le refus exige un motif et celui-ci est conservé avec la décision et dans l’audit. La qualification de cette attestation au regard de la signature électronique du CDC reste à faire valider. Les refus de transition qui provoquent un rollback n’ajoutent pas de trace métier dans la transaction annulée.
- Une révision d’un ancien plan approuvé ou publié crée un nouveau brouillon avec lien vers le parent et critères hérités. Elle exige de régénérer les lignes depuis une PFMEA vérifiée. Les anciennes lignes restent lisibles sur leur version d’origine. Les anciennes versions dépourvues de journal de publication n’apparaissent pas comme nouvelles consignes au poste.
- Le candidat réutilise les études approuvées/publiées et l’étalonnage du socle. En l’absence de méthode métier sélectionnée, plusieurs méthodes MSA concurrentes ou des décisions simultanées produisent une preuve insuffisante. Les restrictions et acceptations conditionnelles bloquent l’usage normal en attendant une règle validée. La preuve conserve les identifiants de l’instrument, de la révision APQP, de l’étude, de sa version et du certificat. Le futur adaptateur doit vérifier la méthode de mesure, le domaine, la politique conditionnelle et la durée de revalidation avec Aya.

### Contrat pour M05.6

`plan_surveillance_poste(p_projet, p_poste)` requiert une session active et `plan:R`, dans le périmètre du projet et d’un poste actif du même site. Le socle ne porte pas d’affectation individuelle à un poste. Pour chaque document, l’API sélectionne la dernière version publiée entrée en vigueur, puis ses lignes au poste demandé. Le même sélecteur temporel sert au garde SPC. Les dates de publication doivent progresser avec les numéros de version.

Le contrat fournit les identifiants du document, de la version, de la ligne, du poste, de l’opération, de la révision APQP et du moyen, les spécifications de la révision, la fréquence, l’effectif, le rappel éventuel, l’instruction de réaction et le dernier état de qualification daté. La réponse est une lecture en ligne. La politique de fraîcheur du cache, la persistance, le rejeu et le déclenchement des rappels relèvent de M05.6.

### Recette et activation ultérieure

La recette M05.5B couvre le workflow AMDEC réel, les deux versions de PFMEA, le refus motivé, les références interprojets, le jeton périmé, la preuve d’identité, la sélection avant et à la date d’effet et la conservation des historiques. PostgreSQL natif 17.12 a servi aux essais concurrents sur deux sessions réelles. Dans une base avec le seed, ouvrir deux connexions en `READ COMMITTED` avec des sessions qualité de recette. Créer un brouillon, ouvrir deux transactions puis appeler `generer` avec le jeton 0 dans la première. Garder cette transaction ouverte en envoyant la même requête dans la seconde. Une connexion d’observation peut constater `wait_event_type = 'Lock'` dans `pg_stat_activity`. Valider la première, constater `40001` dans la seconde, l’annuler et vérifier le jeton 1 et une seule ligne. Répéter avec deux fréquences différentes et `enregistrer` au jeton 1. La fréquence gagnante doit rester enregistrée au jeton 2.

L’activation requiert d’abord la validation du candidat, du mécanisme de signature, du contrat MSA et du périmètre de poste. Ensuite, dans une recette isolée, appliquer les cinq migrations communes, puis les douze migrations AMDEC dans l’ordre lexical, le seed de recette, le candidat et sa recette avec `psql -v ON_ERROR_STOP=1 -f <fichier>`. Tester aussi les cinq RPC via de vraies sessions Supabase locales et PostgREST pour couvrir l’exposition du schéma, le JWT, les révocations et les lectures interentreprises, intersites et interprojets. Après validation commune avec Zakaria, réserver le numéro de migration et la stratégie de reprise, vérifier sauvegarde et restauration et régénérer les types depuis le schéma retenu. Aucune activation n’est incluse dans M05.5B.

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

## M05.6 · Vue atelier et stockage local

La publication intermédiaire M05.5B est le commit `449f0520ac92714ba98ac1638559bc6eb5866af5`. Le développement M05.6 reste local. La vue atelier reprend `plan_surveillance_poste(p_projet, p_poste)` pour les projets et postes du périmètre vérifié. Elle affiche la version, la date d’effet, l’opération, les spécifications de la révision, le moyen, l’effectif, la fréquence, la réaction et l’état de qualification. Aucune migration et aucun autre backend ne sont nécessaires à cette vue.

### PDS-05, MOB-02 et MOB-08

- **Cache.** IndexedDB via Dexie, en web et dans la WebView Capacitor quand celle-ci le permet. Le cache du Plan chiffre les relevés et leur historique de versions avec AES-GCM. La clé est dérivée en mémoire de l’identifiant de session authentifiée, sans enregistrement de la clé ni de jeton dans le cache métier. Chaque enregistrement est borné au compte et à la session, à l’entreprise, au site, au projet et au poste. Au changement de compte ou à la déconnexion, l’observateur du Plan invalide la clé et purge les données concernées. Même si le Plan n’a pas été chargé dans la page qui ferme la session, la session suivante ne peut pas relire les anciens relevés et les purge quand elle ouvre ce cache.
- **Synchronisation.** Le serveur reste la référence. La reconnexion, le retour au premier plan, l’actualisation explicite et la vérification périodique en ligne rechargent l’état du poste. Un résultat réussi, y compris une liste vide, devient le relevé courant. Les versions remplacées restent dans l’historique local de la session. Un refus explicite de la session ou du périmètre masque les consignes et invalide le cache concerné. À la coupure ou à une erreur de transport, le dernier relevé autorisé reste consultable avec sa date et un avertissement d’obsolescence. Une qualification favorable mise en cache doit être vérifiée à nouveau en ligne. Le Plan ne déclenche aucun acte de mesure.
- **Rappels.** L’échéance suit l’intervalle en minutes et la date d’effet de la version. Au premier téléchargement, le Plan prend la prochaine occurrence. Le rappel s’affiche et s’annonce au premier plan à l’échéance. Il reste en retard jusqu’à son acquittement local, qui programme la prochaine occurrence. Cet acquittement ne confirme ni mesure ni contrôle effectué. L’état de déclenchement est persisté par ligne et par version dans une transaction IndexedDB. Un changement de version désactive les rappels des lignes remplacées. Si la persistance échoue, l’interface signale la limitation du stockage.

### Limites, recette et autorisations

La suite automatisée finale passe avec 83 tests sur 12 fichiers. Le build de production et `git diff --check` passent. Le lint termine avec deux avertissements sur les mises à jour d’état dans les effets de chargement hors connexion.

La recette finale dans Edge (Chromium) utilise des réponses Auth/PostgREST simulées et IndexedDB réelle. Elle passe à 390, 768 et 1440 px en FR/EN. Elle vérifie la coupure réseau, l’isolation entre postes et projets, le rechargement autorisé avec échec des lectures Plan, la reprise des échéances sans doublon, le remplacement de version après reconnexion et la purge sur refus, déconnexion ou changement de compte. La synchronisation Capacitor Android a réussi dans une copie jetable. La compilation native et les essais sur appareil sont à reprendre avec Java, un SDK Android et un appareil ou émulateur. Le candidat Plan reste requis pour une recette Auth/PostgREST réelle.

| Limite | Changement partagé à soumettre à autorisation |
| --- | --- |
| Démarrage intégralement hors réseau ou perte de l’accès commun lors d’une revérification | `src/features/auth/use-auth.ts`, `src/App.tsx` et, si nécessaire, `src/features/admin/workspace.tsx`. Proposer un accès **en lecture seule limité à la route Plan** pour un contexte déjà vérifié, borné à la session existante et invalidé sur refus explicite. La mission actuelle ne modifie aucun de ces fichiers. |
| Notifications système quand l’application est fermée | `package.json`, `package-lock.json` et fichiers Capacitor natifs concernés. Si retenu, ajouter un plugin de notifications locales, les permissions nécessaires et la programmation ou l’annulation par version, puis vérifier sur appareil. Le rappel actuel est un signal dans l’application. |
| Adaptateur SQLite natif prévu par V0.5 | `src/offline/local-store/`, `src/offline/sqlite/`, et dépendances ou configuration Capacitor du plugin. Définir le contrat partagé et ses tests de parité avant de le raccorder au Plan. Le cache courant est propre au Plan. |

Le raccordement MSA de production et la politique de validité des preuves restent à convenir avec Aya. Avec Zakaria, valider la recette Auth/PostgREST, le périmètre de poste, le traitement des versions historiques et l’ordre d’activation du candidat Plan. Conserver la lecture locale en mode consultatif tant que l’autorisation hors ligne n’a pas été revue.

## Synchronisation M05.6 avec `develop` à `b1ffa58`

Le commit `c892ca7` sauvegarde les onze fichiers M05.6. La résolution de fusion dans `src/features/admin/workspace.tsx` conserve les routes et les contrôles d’accès du Plan, du MSA et du SPC. Les modules métier d’Aya et les migrations proviennent de `develop` sans retouche. Le candidat Plan reste dans ce dossier.

| Interconnexion | Contrat intégré et raccordement restant |
| --- | --- |
| AMDEC → Plan | `amdec_workflow` projette la version de PFMEA via `amdec_projeter`. Le candidat suit le contrôle de prévention ou de détection vers le risque, le nœud 4M et la révision APQP exacte. La recette rejoue la génération et le rejet des sources manquantes ou ambiguës. |
| MSA → Plan | `public.msa_qualification(instrument, projet, révision, méthode de mesure, domaine, date)` fournit verdict, motif, restrictions, étude et version, certificat et échéances. Le droit public est `msa:R`. Le résolveur privé distingue actuellement `msa:R` et `spc:C`. Le Plan doit convenir d’une projection minimale sous ses propres droits et d’un domaine MSA par contrôle. Le candidat conserve pour l’instant son calcul distinct. |
| Métrologie → Plan | Le registre porte le statut opérationnel et l’applicabilité du MSA et de l’étalonnage. La réserve de certificat, le dépôt privé, l’enregistrement de l’étalonnage et les échéances relèvent du MSA. Le Plan doit consommer les références et le verdict applicables à la date d’usage. |
| Plan → SPC | `spc_plan_applicable(version, date)` détecte déjà le sélecteur privé `plan_publication_applicable(document, date)`. `spc_activer` lie la configuration à la version et au domaine, avec décision de comparabilité lors d’un changement. La confirmation appelle MSA avec la méthode de la ligne, le domaine de la configuration et la date de mesure. Avant activation du Plan, vérifier les transitions depuis les publications historiques sans date d’effet et les règles de qualification du Plan. |

La recette PostgreSQL locale jetable a passé sur 17.12 après les 27 migrations de `develop` et le seed. Elle couvre le candidat et sa suite M05.2, le workflow AMDEC réel jusqu’au Plan et les deux scénarios concurrents de génération et d’écriture. Elle ne remplace pas la recette Auth/PostgREST ni celle sur appareil.

## M05.7 · Domaine MSA et qualification datée

- **PDS-03 et PDS-04.** La ligne de brouillon accepte un domaine MSA. La soumission exige un domaine et une méthode pour chaque ligne équipée. Elle normalise les valeurs et conserve le domaine dans l’instantané privé et immuable de la version. Les preuves de décision et de publication gardent également le contexte qualifié. Les publications historiques restent lisibles avec un domaine absent. Lors d’un remplacement PFMEA, la reprise de domaine suit la même règle que les autres réglages du contrôle.
- **PDS-04.** `plan_surveillance_qualifier(p_projet, p_instrument, p_revision, p_methode, p_domaine, p_date)` demande une session active avec lecture Plan et droit Plan U ou V, un instrument du site et une révision approuvée ou publiée du projet. Sans date explicite, le serveur utilise l’instant de la requête. Le workflow réévalue à la vérification, à l’approbation et à la publication, à la date d’effet si elle est future. Le Plan traduit le verdict et vérifie que le contexte de preuve correspond à la demande. Les qualifications conditionnelles restent bloquées.
- **PDS-05.** `plan_surveillance_poste` restitue le verdict et la date d’évaluation sous droit Plan R. Les références MSA, les certificats, les restrictions et le domaine restent hors de cette projection destinée à l’opérateur. Le cache atelier conserve le comportement consultatif de M05.6.
- **Plan → SPC.** Le contrôle candidat existant sur l’insertion du sous-groupe compare exactement le domaine figé de la ligne publiée à celui de la configuration SPC et rejette un domaine absent ou différent. Le sélecteur commun de date d’effet s’applique aussi. Le contrôle préalable à l’activation d’une configuration reste à coordonner avec Aya, dans `spc_activer`. Aucune configuration SPC et aucune ligne historique ne sont réécrites.

### Dépendance à coordonner avec Aya

L’adaptateur Plan attend le point d’entrée privé proposé `coreflow_private.msa_qualification_plan(uuid, uuid, uuid, text, text, timestamptz)` dans l’ordre instrument, projet, révision, méthode, domaine et date. Aya doit confirmer sa signature et faire déléguer ce point d’entrée au résolveur partagé avec un contexte Plan borné et sans droit `msa:R` ajouté. La réponse attendue suit le contrat JSON existant, notamment `instrument`, `project`, `revision`, `measurementMethod`, `domain`, `evaluatedAt`, `status`, le motif et les références de preuve. Le candidat ne sélectionne plus d’études ni de certificats. En attendant l’extension, il retourne `missing` avec le motif `resolver_pending`. Vérification, approbation et publication sont bloquées si une ligne est dans cet état. La justification de non-applicabilité du registre MSA fait autorité. La note Plan n’accorde aucune exemption.

La recette SQL du Plan teste l’absence d’extension, puis installe un double transactionnel du contrat pour vérifier le raccordement, les droits, les dates, les statuts conditionnels et la conservation du domaine. Le double est annulé avec les données de recette. Une recette bout en bout avec le vrai point d’entrée, Auth/PostgREST et le parcours de création de configuration SPC reste requise avant activation.

Vérifications sur `b1ffa58` avec M05.7. Vitest passe avec 90 tests sur 15 fichiers. Le lint passe avec les deux avertissements React déjà présents dans M05.6. Le build et les contrôles de diff passent. Sur PostgreSQL jetable 17.12, les recettes SQL AMDEC, MSA, métrologie, SPC et Plan passent, ainsi que le parcours réel AMDEC → Plan et les deux scénarios concurrents de génération et de sauvegarde.

## M05.8A · Préparation de la recette finale

M05.7 autonome est validée à `91c4bb7`. Aya a livré le point d’entrée privé et la vérification du domaine à l’activation SPC à `175a651` sur sa branche. Son dossier atteste un passage local avec le vrai résolveur, avant intégration coordonnée. Le candidat Plan reste inactif. [PR du contrat d’Aya](https://github.com/zakariaelhilaly-coder/coreflow360/pull/9)

Le [dossier M05.8A](M05_8A_recette_finale.md) fixe l’état PDS-01 à PDS-05, les dix scénarios, leurs preuves attendues, les limites Auth/PostgREST et Android et l’inventaire PPAP en lecture seule. La suite complète Vitest a été rejouée avec 90 tests réussis sur 15 fichiers.
