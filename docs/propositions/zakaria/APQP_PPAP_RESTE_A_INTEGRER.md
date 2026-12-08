# APQP–PPAP · Reste à intégrer

Périmètre des missions M04.4 à M04.8 sur `feature/apqp-ppap`. Références [proposition M03](M03_APQP_PPAP_proposition.md), [delta SQL proposé](M03_APQP_PPAP_schema_delta.sql), [matrice des 18 éléments](M04_PPAP_matrice_elements.md), [dépendances PPAP](M04_PPAP_dependances_integration.md) et [contrats PSW/FAI](M04_PPAP_PSW_FAI_integration.md). Le CDC §3.1 et §3.6 définit les priorités. Le dossier V0.5 §2.1, §4.7 (S06), §5.5 et §6.4 définit les périmètres, la version des preuves et le workflow.

## Fonctionnalités livrées et priorités CDC

| Exigence | Connecté au socle | Préparation ou capacité restante |
| --- | --- | --- |
| M · APQP-01/02 | Lecture des projets, produits, phases et livrables, tableau de bord, recherche et filtres, Gantt des dates accessibles. | Création depuis un modèle publié, modification du projet, des phases, responsables et livrables. |
| M · APQP-03/04 | Lecture des jalons, check-lists, décisions et signatures disponibles, registre CC/SC/KC et historique des révisions accessibles. | Saisie, revues autorisées et publication des jalons, création et révision des caractéristiques, propagation des références stables. |
| M · PPAP-01/02 | Lecture des dossiers, niveaux, versions, 18 catégories, applicabilité et preuves exactes déjà liées, dans le périmètre lisible. Téléchargement via la fonction sécurisée existante si une version et un fichier sont accessibles. | Création, assemblage automatique, complétude officielle, matrice client/niveau versionnée, justification N/A, association de preuves. Les exemples client restent dans l’aperçu isolé. |
| M · PPAP-03, TRA-04/05 | Lecture séparée des décisions internes disponibles pour la version PPAP explicitement sélectionnée. | Gabarit PSW, génération, vérification, signature, version officielle et audit détaillé. L’aperçu imprime un brouillon non officiel. |
| M · TRA-01/02/03/07/08/09 | Vues FR/EN et indicateurs à partir des données lisibles. | Modèles publiés, référentiel intermodules, contrôles de cohérence, analyse d’impact et KPI transverses complets. |
| S · PPAP-04/05, TRA-06 | Consultation des versions et des documents liés à examiner avant transmission. L’interface distingue le statut documentaire et la décision client. | FAI 1 à 3 en préparation locale. Partage client, suivi et décision, commentaires/réserves persistants, preuve exacte du retour et rapprochement des écarts. |
| S · APQP-05/06 | Parcours projet existants. | Registre des risques et métriques de programme, import des nomenclatures et plans PDF/DXF. |
| V2 · PPAP-06 | | Détection des déclencheurs de nouvelle soumission. |

## RPC et migrations à livrer

- **APQP** · Créer et modifier les projets, instancier les cinq phases depuis un modèle approuvé, éditer les phases et livrables, préparer/soumettre/décider un jalon et créer une identité de caractéristique puis ses révisions. Les signatures proposées sont listées dans M03. Le SQL proposé ajoute le responsable et les dates prévues/réelles, les informations de jalon et les liens composites vers le document et sa version pour les jalons et caractéristiques.
- **PPAP** · Créer transactionnellement le dossier et ses 18 éléments, configurer niveau/applicabilité/justification, associer ou retirer une preuve exacte, calculer la complétude, soumettre à vérification, vérifier/approuver/publier, générer le PSW et lier sa signature et sa version, partager côté client puis enregistrer sa réponse comme objet distinct. Prévoir les lectures d’historique et l’enregistrement versionné des formulaires FAI selon le périmètre retenu.
- **Schéma PPAP** · Ajouter le lien composite dossier–document–version courante, les profils client/niveau versionnés et leur date d’effet, le motif N/A et les objets de décision client associant auteur, date, commentaires, réserves et preuve exacte. Les liens vers PSW, FAI et trace immuable restent à concevoir. Réutiliser les FK composites existantes sur dossiers, éléments et preuves.
- **Workflow commun** · Préparation → vérification → approbation → publication. Contrôler entreprise/site/projet, appartenance active et permission exacte dans chaque transaction. Les décisions de vérification et d’approbation nécessitent deux acteurs habilités distincts. Conserver version exacte, date, auteur, décision et motif dans une trace en ajout seul. Faire valider le protocole de signature, le signataire PSW et la portée de la preuve. La décision client garde un circuit et une provenance distincts.

Le delta M03 est une proposition sous `docs/propositions/`. Valider les modèles, contraintes, règles de reprise, contrats et politiques avant toute migration active.

## RLS et interconnexions

- `projet` est lisible via APQP, plan ou SPC et `produit` via APQP. Un rôle limité à `ppap:R` peut perdre le contexte projet/produit. Arbitrer une lecture PPAP scoppée ou un RPC en lecture. Pour les utilisateurs externes, un partage d’une version ne donne pas automatiquement accès aux données de projet et aux versions de preuve. Valider l’ensemble des métadonnées minimales partagées, le périmètre, l’expiration et la révocation.
- `approbation` est lisible sous la RLS de la version documentaire. L’historique PPAP affiche étape, décision et date lisibles. Les détails d’audit, auteurs exposables, signature PSW et événements client nécessitent un contrat spécifique. La fonction `telecharger-document` doit rester l’autorité pour le téléchargement.

| Source | Contrat à fournir pour le dossier PPAP |
| --- | --- |
| APQP et processus | Identifier la pièce et sa révision, les IDs stables des caractéristiques et leurs versions approuvées, ainsi que le logigramme et les opérations applicables. |
| AMDEC | Lire les versions DFMEA/PFMEA approuvées et leurs liens aux opérations/caractéristiques. Les contrats de la branche AMDEC ne fournissent pas encore l’assemblage PPAP. |
| Plan de surveillance | Lire la version publiée par périmètre, l’origine PFMEA, la révision de caractéristique et les contrôles/moyens effectivement applicables. |
| MSA | Résoudre étude approuvée, moyen, caractéristique, qualification, étalonnage et période de validité à la date du contrôle. Alimenter les preuves MSA et les liens FAI autorisés. |
| SPC | Produire l’étude initiale à partir de la configuration, version du plan et de la caractéristique, fenêtre d’échantillonnage et version du moteur. Figer les résultats et critères client pour la preuve PPAP. |

## Recette serveur restante

- Tester localement la matrice V0.5 avec rôles attribués, comptes révoqués et accès inter-entreprises/sites/projets. Vérifier les partages expirés, les preuves invisibles et le téléchargement avant et après révocation.
- Tester création APQP depuis un modèle, versions immuables, séparation des acteurs, échecs transactionnels, transitions refusées et audit complet.
- Tester la chaîne APQP → PFMEA → plan → MSA/qualification → SPC → PPAP et la stabilité des preuves lorsqu’une révision source évolue.
- Tester les 18 catégories, les cinq niveaux avec un profil client réel, les cas N/A et invalides, les versions concurrentes, le PSW officiel, les trois FAI selon contrat, puis la transmission et la décision client séparée.

## Recette frontend M04.7–M04.8

- `npm.cmd test -- --run` · 45 tests réussis sur 5 fichiers. `npm.cmd run lint`, `npm.cmd run build` et `git diff --check` réussis. Avertissement Vite sur la taille du bundle.
- Prévisualisations locales isolées dans Chromium. APQP : tableau de bord, recherche/filtres, formulaire, cinq phases, Gantt, jalons et registre CC/SC/KC. PPAP : tableau de bord, recherche/filtres, formulaire, 18 éléments, niveaux/exigences, PSW, FAI, puis soumission et historique FR/EN vérifiés à 390, 768 et 1440 px.
- Les opérations serveur, les tests RLS et les contrôles de bout en bout ci-dessus restent à exécuter sur un environnement d’intégration.
