# M06.2 — Candidat MSA et métrologie

Responsable Malak. Branche `feature/msa`, base `b080771`.

## Périmètre et contrats

| Exigence | Candidat |
| --- | --- |
| MSA-01 | Parc par site, fiche et recherche, édition motivée avec jeton de concurrence, enregistrement des étalonnages et certificats privés. Une fois un moyen référencé, ses attributs métrologiques sont figés. Une correction de désignation reste possible. Tableau des échéances avec horizon d’affichage ajustable. Mise en file idempotente distincte du tableau. |
| MSA-02 | Études croisées aux variables, mesures, calcul partagé, tableaux, composantes, cartes X̄/R, graphiques pièce et opérateur et interaction. |
| MSA-03 | Études attributives avec références par pièce, accords intra/inter et à la référence, Kappa, compteurs et graphiques. |
| MSA-04 | Biais, linéarité et stabilité souhaités en V1. Lot différé jusqu’à validation du lot obligatoire. |
| MSA-05, PDS-04, S03 | Résolveur commun par date et domaine explicite, avec preuve historique et décision bloquante. Les points d’entrée Plan et SPC restent à raccorder. |
| TRA-01 à TRA-05, TRA-09 | Révisions APQP, rôles par périmètre, historique et audit, signatures externes vérifiées et interface responsive FR/EN. |
| PPAP-01, S06 | Référence à la version exacte d’une étude approuvée ou publiée pour l’élément 8. L’assemblage automatique reste à raccorder. |

Le CDC §3.4 et la conception V0.5 §2.1, S02/S03/S05/S06, §5.3, §§6.1 et 6.3 et §§7–8 fixent le périmètre. Le service de calcul de référence est TypeScript partagé pour cette proposition. V0.5 prévoit Python et laisse son repli TypeScript à valider. Ce choix conserve un seul moteur déterministe pour l’aperçu et le calcul serveur. L’équipe doit le confirmer avant publication.

## Calculs reproductibles

Le contrat `StudyInput` prend une méthode, des observations identifiées par pièce, opérateur et répétition et, aux variables, une tolérance optionnelle. La version du moteur est `1.0.0`. Le résultat enregistre la méthode, les effectifs, la tolérance, les sorties détaillées et les diagnostics. L’enveloppe serveur est liée au jeton de la version étudiée et au profil choisi. La tolérance est calculée côté serveur depuis `USL − LSL` quand les deux limites existent et que l’unité de l’instrument correspond à celle de la révision APQP.

**Variables.** Le protocole candidat est croisé, équilibré et non destructif, avec au moins deux pièces, opérateurs et répétitions. Répétitions numérotées de 1 à 10 et au plus 10 000 observations. Les absences, doublons et valeurs non finies bloquent le calcul. L’application emploie des mesures comparables dans une unité commune. Elle suppose des erreurs indépendantes à variance constante pour les estimations et des distributions approximativement normales pour l’interprétation des cartes. Le protocole et ses hypothèses relèvent de la vérification qualité.

- **ANOVA.** Avec `p` pièces, `o` opérateurs et `r` répétitions, le modèle conserve l’interaction pièce × opérateur. Les estimations de variance sont `MSrésidu`, `(MSopérateur − MSinteraction)/(p×r)`, `(MSinteraction − MSrésidu)/r` et `(MSpièce − MSinteraction)/(o×r)`. Les estimations négatives sont ramenées à zéro. Le tableau conserve sommes des carrés, degrés de liberté et carrés moyens.
- **Moyenne-étendue.** `EV = R̄/d₂(r)`, `AV² = max(0, [Ropérateurs/d₂(o)]² − EV²/(p×r))`, `PV = Rpièces/d₂(p)`. Les étendues des opérateurs et des pièces utilisent leurs moyennes marginales. Cette version utilise le `d₂` normal tabulé, arrondi à trois décimales, sur tout le calcul. Les variantes avec correction `d₂*` pour un nombre fini d’étendues donneront des valeurs différentes. La convention métier devra être vérifiée avec AIAG MSA 4e édition et RM13003 avant adoption. Le domaine couvert est de 2 à 10 pièces et opérateurs pour cette méthode.
- **Indicateurs.** La variance R&R est la somme des variances de répétabilité et de reproductibilité. La variance totale ajoute la composante pièce à pièce. La contribution est le ratio des variances. La variation d’étude est `100 × σRR / σtotal`, et le pourcentage de tolérance `600 × σRR / (USL − LSL)`. Le `ndc` est le maximum de 1 et de la troncature de `1,41 × σpièce / σRR` lorsque le rapport est estimable. Variation totale nulle ou non finie bloque le calcul. Un R&R nul laisse le `ndc` indéterminé et empêche une interprétation automatique.
- **Cartes.** Les limites X̄ sont `moyenne générale ± 3R̄/(d₂√r)`. Les limites R sont `R̄ × (1 ± 3d₃/d₂)`, avec borne basse ramenée à zéro. Les points représentent les cellules pièce–opérateur et sont classés par identifiants. Ces cartes servent au diagnostic du système de mesure.

**Attributs.** Les catégories sont nominales. Le plan complet doit posséder au moins deux pièces, deux opérateurs et deux essais. L’accord intra-opérateur est la proportion de pièces avec unanimité entre répétitions d’un opérateur. L’accord inter-opérateurs est la proportion de couples pièce–répétition avec unanimité entre opérateurs. Ces deux niveaux affichent le Kappa de Fleiss à partir des accords par paires et des marges groupées. L’accord à la référence compte les classifications concordantes parmi les évaluations avec référence. Son Kappa de Cohen compare les marges des classifications et de la référence, par opérateur et en agrégat. Pour cet agrégat descriptif, il n’y a ni intervalle de confiance ni inférence d’indépendance des répétitions. Les pièces sans référence restent dans les accords intra/inter. Elles sont exclues uniquement de l’accord à la référence et comptées séparément. Une référence contradictoire pour la même pièce bloque le calcul. Avec attente d’accord égale à 1, le Kappa est indéterminé. Les effectifs par catégorie rendent visible le déséquilibre.

| Jeu indépendant de recette | Résultats attendus | Tolérance absolue |
| --- | --- | --- |
| `tests/reference-data/msa-crossed.json` | Jeu construit à la main en mm avec quatre cellules de moyenne 10, 12, 16 et 24, chacune avec perturbations ±1. ANOVA calculée par décomposition orthogonale des contrastes, sommes des carrés 162 / 50 / 18 / 8, variances 2 / 8 / 8 / 36. R&R **57,735027 %**, tolérance **84,852814 %**, ndc **1**. Moyenne-étendue calculée séparément à partir de R̄=2 et des étendues marginales 5 et 9. R&R **50,683403 %**, tolérance **93,820968 %**, ndc **2**. | `10⁻⁹` sur les sorties continues, égalité sur les effectifs et le ndc. |
| `tests/reference-data/msa-attribute.json` | Décomptes indépendants sur quatre pièces et deux opérateurs. Intra A **75 %**, κ **7/15**. Intra B **50 %**, κ **0**. Inter **62,5 %**, κ **5/21**. À la référence **13/16** soit **81,25 %**, κ **5/8**. Les marges globales de la référence sont égales. | `10⁻⁹` sur les sorties continues, égalité sur les effectifs. |

Les jeux construits couvrent les modèles choisis. Une comparaison supplémentaire à des études industrielles de référence et aux configurations normalisées reste un critère de validation de V0.5.

Sources de calcul et de vérification. [NIST · Gage R&R](https://www.itl.nist.gov/div898/handbook/mpc/section4/mpc4.htm) · [Minitab · tableaux R&R](https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/measurement-system-analysis/how-to/gage-study/crossed-gage-r-r-study/methods-and-formulas/gage-r-r-table/) · [Minitab · constantes d₂ et d₃](https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/control-charts/how-to/variables-charts-for-subgroups/r-chart/methods-and-formulas/estimating-sigma/) · [Minitab · Kappa](https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/measurement-system-analysis/how-to/attribute-agreement-analysis/attribute-agreement-analysis/methods-and-formulas/kappa-statistics/)

## Profils, décision et qualification

`msa_profil` stocke un profil approuvé, immuable et révisable par ajout, par projet et par méthode. La configuration est alimentée depuis un canal de confiance côté serveur, avec acteur qualité habilité. Aucun seuil métier de production n’est fourni. Les clés de critères disponibles sont `maxPercentRR`, `maxPercentTolerance`, `minNdc`, `minReferenceAgreement` et `minReferenceKappa`. Le résultat en l’absence de profil, le résultat indéterminé ou un jeu attributif sans références complètes est **non évalué**. L’interprétation ne crée aucune décision qualité.

Une vérification et une approbation nécessitent deux acteurs habilités distincts de l’auteur et une preuve de signature vérifiée en amont, liée à l’étude, l’étape, l’acteur et au jeton. La table privée `msa_signature` est alimentable uniquement par le service de confiance. Le certificat de signature ou le service tiers à utiliser et le parcours de provisionnement sont à valider. Les boutons appliquent l’enveloppe déjà vérifiée. Le schéma sépare la décision qualité signée du contenu scientifique figé dès soumission. La reprise d’une étude refusée ou approuvée ouvre une version avec version source et motif.

`coreflow_private.msa_qualification(site, projet, instrument, revision, methode, date, contexte)` attend une clé de contexte canonique fournie par le module appelant, par exemple une référence d’usage validée associant poste et opération. La décision est bornée par un domaine versionné validé par Qualité et la révision exacte. Le résolveur choisit la dernière preuve de la **méthode demandée**, bloque les périmètres ambigus, contrôle la date d’approbation et la date d’enregistrement du certificat, et renvoie `allowed`, état, motif, références exactes, restrictions et borne de validité. Il bloque conservativement les données héritées dont la date d’enregistrement de l’étalonnage n’est pas démontrée. La qualification conditionnelle exige une décision signée, une interprétation évaluée et une règle explicite dont les restrictions correspondent au contexte validé. Une exception d’applicabilité nécessite aussi un domaine motivé.

| Appelant | Adaptation à appliquer lors de l’intégration |
| --- | --- |
| APQP | Réutiliser la révision approuvée, les limites et l’unité. Un changement de révision déclenche l’analyse d’impact et la revalidation du domaine. |
| Plan | Transmettre la méthode et la clé d’usage dans le contrat de ligne. Appeler le résolveur commun aux dates du workflow, avec date d’effet pour une publication programmée. Contrôler `allowed` et conserver sa preuve contextualisée dans le candidat Plan. Remplacer par le même résolveur le contrôle parallèle de `verifier_version`. |
| SPC | Appeler le résolveur dans la transaction de confirmation avec l’instrument réellement utilisé, la configuration applicable, la date de mesure et le contexte autorisé. Adapter `verifier_qualification` à la preuve du résolveur et à la décision signée M06.2. Garder les références déjà figées. Enregistrer les refus et conflits, et borner le cache S03 par une durée de revalidation approuvée et la borne de la preuve. |
| PPAP | Utiliser `version_document_id` approuvée ou publiée et l’élément 8 du dossier. Le statut de la preuve PPAP suit son workflow propre. |

La politique sur les études déjà approuvées avant l’introduction du candidat, la durée du cache, le traitement des preuves enregistrées tardivement, les domaines et règles conditionnelles doivent être validés avant raccordement. Les branches Plan et AMDEC restent indépendantes.

## Exécution locale et recette

Le frontend parle aux RPC de la base et à `msa-calculer`. La fonction vérifie la session, lit l’instantané autorisé via le JWT, calcule sans persistance intermédiaire puis confie l’enregistrement à une RPC réservée au service avec contrôle de l’acteur et du jeton. Les clés privilégiées restent côté serveur. L’aperçu navigateur travaille sur les mesures saisies et ne crée ni preuve ni résultat persistant.

Utiliser une base Supabase locale jetable avec ses migrations et son seed. Appliquer les deux fichiers hors du répertoire des migrations. La recette entoure ses données fictives et les preuves factices de test d’une transaction annulée.

```powershell
psql "$env:QNEXUS_MSA_TEST_DB" -v ON_ERROR_STOP=1 -f docs/propositions/malak/M06_2_msa.sql
psql "$env:QNEXUS_MSA_TEST_DB" -v ON_ERROR_STOP=1 -f docs/propositions/malak/M06_2_msa_test.sql
```

Pour une recette HTTP, servir localement `msa-calculer` et `telecharger-document`, utiliser une session affectée au projet et configurer Vite sur cette instance locale. Le certificat passe par une réservation temporaire et un dépôt privé limité au chemin réservé. La finalisation vérifie l’objet et ses métadonnées PDF. Un dépôt orphelin reste privé et requiert une purge côté service sur réservations expirées. La vérification du contenu côté serveur et l’intégration Storage réelle restent à recetter.

`msa_echeances(interval)` prépare un événement d’échéance par certificat et étape avec une clé idempotente, sur l’étalonnage applicable. L’horizon du dashboard n’active aucune notification. Un planificateur, le routage par site, la prise en charge des notifications métrologiques et les canaux restent à configurer et à tester.

La recette SQL couvre notamment les accès, l’étalonnage, le calcul réservé au serveur, les signatures requises, les transitions, le réétalonnage, les preuves historiques, l’élément 8 et l’outbox. Elle nécessite Docker/Supabase local ou une base PostgreSQL de recette avec les schémas Auth et Storage. Le poste de travail ne fournit pas de moteur local exploitable pour cette exécution et la récupération temporaire de PGlite a échoué sur la résolution DNS du registre npm. Les validations navigateur ont utilisé des réponses locales de recette à 390, 768 et 1440 px en FR et en EN.

La suite `npm.cmd test -- --run` a passé 50 tests, y compris les suites APQP et PPAP. Le lint, la compilation et la vérification des espaces de fin de ligne ont réussi. Vite signale un bundle principal au-delà de 500 kB. Les vérifications SQL, de signature et de stockage sur une instance Supabase locale restent à exécuter avant la publication.
