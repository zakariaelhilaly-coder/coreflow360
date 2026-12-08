# Mission 007 — MSA et métrologie

## Lancement

Dans le worktree MSA, exécuter `npm ci` puis `npm run preview:msa`. La prévisualisation répond sur `http://127.0.0.1:4181/` et utilise un atelier d’alésage fictif. Les graphiques de cet exemple utilisent la sortie Python versionnée. Les créations locales et les décisions démontrées restent en mémoire. Le module connecté est accessible à l’espace privé, rubrique MSA, pour les utilisateurs disposant de la permission de lecture.

| CDC | Priorité | Couverture |
|---|---|---|
| MSA-01 | M | Registre, recherche, plages, résolution, échéances, historique, téléchargement du certificat privé et étiquette QR. Le changement de statut est disponible depuis le passeport pour le périmètre site autorisé. Le dépôt de nouveaux certificats requiert encore un parcours administratif. |
| MSA-02 | M | ANOVA et moyenne–étendue en Python. Création d’étude, collecte guidée, import, audit des corrections et analyse officielle conditionnée à la disponibilité du moteur HTTPS. La prévisualisation emploie des résultats précalculés. |
| MSA-03 | M | Accords Cohen et Fleiss, confusion et erreurs conditionnées à la référence. La classe positive est paramétrable dans l’API Python. |
| MSA-04 | S | Biais, linéarité et stabilité via Python, avec collecte et restitution connectées. Les séquences respectent les prérequis documentés. |
| MSA-05 | M | Qualification par instrument, projet, révision, méthode, domaine et date. États structurés avec preuves. Conditions soumises à vérification humaine. |

## Contrats aval

`msa_qualification(p_instrument,p_projet,p_revision,p_methode,p_domaine,p_date)` retourne `status`, `reason`, `automatic`, `evaluatedAt`, les identités instrument/site/projet/révision, la méthode et le domaine, les identifiants d’étalonnage/étude/version, les échéances et restrictions. Pour une nouvelle mesure, le serveur aval peut appeler ce contrat immédiatement avant la transaction métier, puis conserver son résultat avec l’identifiant de contrôle. Un statut conditionnel, un refus, une expiration, un dossier insuffisant ou une exemption nécessitent leur propre traitement explicite. Les anciennes études sans méthode et domaine saisis restent visibles. Elles sont insuffisantes pour qualifier un nouveau contrôle par Smart Gate. Le statut opérationnel courant ne reconstitue pas un statut physique passé. Pour un constat historique, conserver le résultat de l’évaluation originale.

- Plan de surveillance et atelier. Fournir la révision exacte et la méthode de la ligne de contrôle, ainsi qu’un domaine explicitement défini. Conserver la décision et les identifiants des preuves lors du contrôle.
- SPC. Préserver la relation existante de `qualification_sous_groupe` avec l’étalonnage et l’étude exacte. Le contrat Smart Gate peut compléter la preuve transactionnelle du futur parcours.
- PPAP. Référencer une version d’étude approuvée/publiée et les droits de lecture de cette version. Le fil numérique lit les contrôles, les qualifications SPC et les preuves PPAP existants à partir des droits du lecteur. Les liens sont consultatifs et aucune intégration transactionnelle aval n’est ajoutée.

## Limites et données

L’étude sélectionne la caractéristique et l’opérateur à partir de leurs UUID. Le plan guidé de collecte masque les observations précédentes dans ce formulaire et se conserve pendant l’ouverture de la page. Les autres lectures demeurent gouvernées par les droits existants. L’import CSV utilise une virgule comme séparateur. Le premier onglet XLSX doit suivre les mêmes colonnes que le CSV, dans l’ordre `part,operator,trial,value,result,reference,reason`. Un lot accepté est enregistré atomiquement et une correction conserve l’original dans l’audit. Les exports PDF/XLSX fournissent une synthèse et les tableaux statistiques disponibles. Le paramétrage avancé des visuels et le catalogue central des critères restent à compléter.

La lecture caméra dépend de la prise en charge de BarcodeDetector et des autorisations locales. Le QR encode exclusivement le préfixe QNX-MSA suivi de l’identifiant de l’instrument et la recherche reste accessible à la main. La simulation ne produit aucune décision officielle. Les certificats existants sont téléchargés par la fonction documentaire privée et ne sont pas signés côté navigateur.

## Migrations et recette

- `20261209000100` enrichit les instruments et étend la qualification aux critères MSA précis.
- `20261209000200` crée les RPC d’étude, la collecte et ses corrections auditées, la persistance officielle réservée au service, le verrouillage optimiste et les transitions signées.
- `20261209000300` expose un registre borné sans chemin Storage et l’écriture auditée du statut opérationnel.
- `20261209000400` ajoute l’import transactionnel de mesures.
- Le bloc 20261209000500 ouvre les trois analyses complémentaires dans la chaîne connectée.

Le test de recette Cloud emploie les rôles et autorisations réels. La [procédure Quick Tunnel](msa-quick-tunnel.md) permet de tester le moteur Python local avec des études fictives identifiées. Le téléchargement contrôlé utilise la fonction privée existante. Aucun lien public vers un certificat n’est créé.

Les cartes X-barre/R calculent des limites diagnostiques pour 2 à 10 répétitions avec dispersion positive. [Méthode NIST/SEMATECH](https://www.itl.nist.gov/div898/handbook/pmc/section3/pmc321.htm)
