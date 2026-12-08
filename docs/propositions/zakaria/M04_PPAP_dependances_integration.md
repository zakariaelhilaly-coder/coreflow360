# M04.4 — Dépendances d’intégration PPAP

**État : constat sur le dépôt local `feature/apqp-ppap` au 8 décembre 2026.** Ce document décrit les contrats manquants ; il ne propose ni n’active de migration ou de RPC.

## Périmètre vérifié

- **PPAP-01 / TRA-01 / TRA-07 / TRA-09, V0.5 §3.3 et S06**. Consultation bilingue des 18 catégories par version de dossier et des liens vers les versions exactes des preuves. Un élément absent des résultats de lecture est affiché comme non renseigné ou non visible. La couverture n’est calculée que pour une version comportant les 18 enregistrements. Elle compte les éléments applicables avec au moins une version de preuve approuvée ou publiée visible, à l’exclusion des invalidations explicites. Cet indicateur décrit les preuves visibles.
- **PPAP-02 / TRA-08, V0.5 §5.5**. Les cinq niveaux sont présentés comme repères. Le niveau du dossier provient du serveur. Le profil client d’exemple est limité à la prévisualisation ; la configuration versionnée réelle reste à fournir. [Repères de soumission du manuel fournisseur Tenneco, p. 23](https://www.tenneco.com/content/dam/tenneco/doc/pdf/supplier-documents/MRS_PPAP_Guidelines%202025%2007%2002.pdf.coredownload.pdf#page=23).
- **PPAP-03 à PPAP-05 / TRA-04 / TRA-05, V0.5 §4.7 et §6.4**. Le PSW, le partage et la décision client, ainsi que le FAI, restent tributaires de leurs contrats respectifs. Le formulaire de préparation vérifie ses champs localement et la création serveur est désactivée.

## Ce qui existe

- **APQP** : `src/features/apqp/apqp-service.ts` expose `loadAPQP(context)` et lit projets, phases, livrables, jalons, caractéristiques, révisions et produits. Il n’expose pas de contrat versionné de livraison des documents PPAP. Les modèles de données projet ne contiennent pas de nom de projet distinct ; l’interface PPAP présente donc la référence produit et le client, sans afficher l’UUID.
- **Documents** : `document`, `version_document`, `dossier_ppap`, `element_ppap` et `preuve_ppap` sont présents dans les migrations actives. Les lectures du service PPAP réutilisent les politiques RLS. `supabase/functions/telecharger-document/index.ts` implémente un téléchargement authentifié de catégorie `version`; il appelle le RPC existant `autoriser_telechargement(categorie text, objet uuid)` avec le JWT du demandeur et revalide l’accès avant de transmettre le contenu. Le frontend utilise uniquement cette Edge Function, jamais un chemin Storage ni une clé privilégiée.
- Les tables sources AMDEC, plan de surveillance, MSA et SPC existent dans `20261207000200_core_tools.sql`; aucun service frontend d’accès à ces sources n’est présent dans `src/features/amdec/`, `control-plan/`, `msa/` ou `spc/` à la date du constat.
- La migration `20261207000300_services_securite.sql` lie les preuves à une version documentaire dans le même projet, exige une version de preuve approuvée ou publiée à l’association et contrôle la présence des 18 catégories lors de la transition documentaire PPAP concernée. Ces garde-fous encadrent les liens existants ; l’assemblage automatique nécessite les contrats ci-dessous.

## Contrats d’intégration à fournir

| Source | Source de preuve déjà identifiée | Contrat encore nécessaire |
|---|---|---|
| APQP | `caracteristique`, `revision_caracteristique`, `phase`, `livrable`, `jalon` via `loadAPQP` | Lien PPAP vers la version documentaire approuvée pertinente et vers les IDs stables de caractéristique/révision ; préciser la correspondance aux éléments 1, 2, 3, 14–18. |
| AMDEC produit/processus | `etude_amdec`, `risque`, `risque_caracteristique`, `controle_amdec`, versions documentaires | Lectures scoped distinguant DFMEA et PFMEA, identifiant de version approuvée/publiée, révision produit/site et lien vers caractéristiques. Aucun service frontend n’est fourni. |
| Plan de surveillance | `plan_surveillance`, `ligne_controle`, `source_controle`, `version_document` | Lecture de la version publiée et de ses contrôles, provenance PFMEA, caractéristique/révision associée et statut d’applicabilité. Aucun service frontend n’est fourni. |
| MSA | `etude_msa`, `mesure_msa`, `instrument`, `etalonnage` | Lecture de l’étude approuvée, moyen, caractéristique, méthode, résultats, date de validité et décision qualifiée pour l’élément 8 et le contexte des preuves 9/16. Aucun service frontend n’est fourni. |
| SPC | `suivi_spc`, `configuration_spc`, `sous_groupe`, `mesure_spc` | Contrat déterministe d’étude initiale par caractéristique/version de plan, fenêtre de données et version de moteur, avec critères client confirmés et preuve figée pour l’élément 11. Aucun service frontend n’est fourni. |
| Gestion documentaire | `document`, `version_document`; téléchargement via `telecharger-document` et `autoriser_telechargement` | Métadonnées lisibles de preuve reliées à sa version exacte, autorisation par type et périmètre, nom/type de fichier transmis par l’Edge Function, gestion des pièces externes et des erreurs. Aucun lien de version courante de dossier n’est défini. |

## Blocages et conséquences

1. La politique RLS active sur `projet` accorde la lecture via `lit_projet(id, 'apqp')`, `plan` ou `spc`, mais pas `ppap`. `produit` est également lisible via le domaine `apqp`. Un utilisateur ayant seulement `ppap:R` peut donc lire les lignes PPAP mais perdre la lecture du projet/produit nécessaire à son contexte. Ne pas élargir le client pour contourner cette limite ; Zakaria doit arbitrer une politique RLS ou une RPC de lecture scoppée.
2. `element_ppap` ne contient pas de motif de non-applicabilité. Le frontend montre un motif uniquement dans les fixtures; il doit être ajouté et versionné côté serveur avant d’en faire un état métier persistant.
3. Aucun schéma/configuration client versionné n’est disponible pour les exigences niveau × client. L’exemple Atlas n’existe que dans `preview/ppap/`; il n’est jamais retourné par le service de production. Faire valider la gouvernance, les dates d’effet, les niveaux et les règles de révision avant d’ajouter le contrat.
4. Le dossier PPAP n’a pas de clé de version courante. Le frontend ne choisit pas la dernière version par numéro/date et neutralise la couverture agrégée lorsqu’il y a plusieurs versions.
5. Les tables source peuvent avoir des RLS différentes. Chaque intégration doit vérifier entreprise, site, projet, produit, type documentaire, statut approuvé/publié et version exacte côté serveur. Ne pas considérer le lien d’une preuve comme une approbation PPAP ni comme une décision client.

## Décisions à transmettre

- Autoriser la lecture PPAP du projet et du produit sous RLS ou fournir une lecture projet scoped par RPC, sans ouverture inter-entreprise/site.
- Définir les vues/services de preuves des quatre modules Core Tool, leurs colonnes garanties et leurs règles de validité temporelle.
- Définir le motif N/A, l’état de preuve invalide confirmé, la sélection immutable de version et la politique de complétude.
- Confirmer le déploiement de l’Edge Function et l’accès authentifié par rôle. Le code local transmet le nom du fichier dans `Content-Disposition`. L’en-tête n’est pas exposé aux appels cross-origin dans la configuration actuelle, et le frontend utilise le libellé du document comme nom proposé.
- Valider par Zakaria/client la liste de travail des 18 éléments à l’édition AIAG contractuelle. Les repères de niveau frontend restent indicatifs et ne constituent pas une matrice d’applicabilité.

## Recette locale M04.4

- **Réussi** · `npm.cmd test -- --run` (38 tests sur 5 fichiers, suite APQP incluse), `npm.cmd run lint`, `npm.cmd run build` et `git diff --check`. Vite signale un bundle supérieur à 500 kB.
- **Réussi** · Chromium headless à 390, 768 et 1440 px sur l’aperçu isolé. Vues contrôlées : tableau de bord, liste et ouverture d’un dossier, synthèse, catalogue des 18 éléments, preuve dépliée, cinq niveaux et exigences client, formulaire local avec création désactivée. Les contrôles ont vérifié l’absence de débordement de page et de requête Supabase.
- **Non exécuté** · téléchargement sur un environnement authentifié, recette RLS sur des comptes réels et assemblage intermodules de bout en bout. Les références et garde-fous ont été vérifiés dans les sources locales.
