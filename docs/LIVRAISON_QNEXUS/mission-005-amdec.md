# Mission 005 · AMDEC

Voir la [recette consolidée et le plan Cloud](mission-005-amdec-recette.md) après finalisation.

La branche `feature/amdec` part de `develop` au commit `41e0f8d`. Références : CDC §3.2, p. 3, V0.5 §5.2 (bibliothèque), §6.1–6.2 (MLD), cas de recette p. 37.

| CDC | Priorité | Réalisation et limites |
| --- | --- | --- |
| AMD-01 · Sept étapes DFMEA/PFMEA | M | Liste et création par projet, périmètre, équipe, structure, fonctions, chaînes de défaillance, risques, actions et synthèse. Historique des versions et lecture des décisions. Une version existante dont le contenu a été enregistré uniquement dans les anciennes tables normalisées n'est pas convertie automatiquement. |
| AMD-02 · 4M et logigramme | M | Arbre éditable avec sélection des opérations et contrôle des cycles. React Flow consulte les nœuds et arêtes du référentiel et permet de sélectionner une opération pour le formulaire. L'édition du graphe industriel reste dans le référentiel. |
| AMD-03 · S/O/D, AP et NPR | M | S/O/D entiers 1–10, NPR indicatif, filtre AP, import JSON et validation en nouvelle version. Une grille validée est nécessaire pour soumettre une version en base. Aucune grille normative n'est livrée. |
| AMD-04 · Actions et recotation | M | Type, responsable autorisé, échéance, preuve textuelle, état et recotation. Comparaison avant/après. Clôture conditionnée par une preuve et une recotation. Les preuves binaires et la consultation d'un journal d'actions individuel ne sont pas incluses. |
| AMD-05 · Bibliothèque et modèles | M | Chaînes réutilisables et modèles DFMEA/PFMEA avec révisions immuables. Les contrôles et les causes sont recopiés avec la chaîne. La provenance relationnelle porte sur la révision de la chaîne source et la référence au modèle est dans le contenu de la version. Le catalogue ne fournit pas d'éditeurs autonomes par type d'entrée. |
| AMD-06 · Mise à jour après écart | S | Suggestions à partir des non-conformités liées aux risques de l'étude et visibles selon RLS. Le traitement d'une réclamation et les notifications automatiques restent hors de ce raccordement. |
| AMD-07 · Excel et PDF | M | Rapport provisoire en XML Spreadsheet lisible par Excel et feuille d'impression PDF. La mise en page du manuel et les formats client doivent être validés à partir des documents de référence. |

Aucune exigence AMD n'est classée V2 dans le CDC.

## Aperçu indépendant

Exécuter `npm run preview:amdec` puis ouvrir `http://127.0.0.1:4179/`. Sélectionner la PFMEA du corps de vanne pour tester le logigramme et le cas de recotation, ou sélectionner la DFMEA du siège. Dans Résultats, soumettre avec Nadia, vérifier avec Yassine, approuver avec Salma, puis publier et ouvrir une nouvelle révision. L'aperçu utilise des données fictives en mémoire. Un rechargement réinitialise la démonstration. Tous les acteurs, droits et états de validation de grille y sont simulés.

Le format JSON de grille contient `{"format":"action-priority-v1","source":"source documentée","entries":[...]}`. Fournir exactement les 1 000 combinaisons distinctes `{"s":8,"o":4,"d":5,"ap":"H"}` sur l'échelle 1–10, avec `H`, `M` ou `L` pour chaque combinaison. Cet exemple décrit le format et ne prescrit aucune priorité. Dans l'application, l'import crée une version en attente. La validation par un gestionnaire de modèles crée une version immuable distincte. En l'absence de grille validée, l'AP reste indéterminée.

## Migrations et sécurité

| Suffixe | Objet |
| --- | --- |
| `00100_amdec_creation` | Création atomique de l'étude, du document, de la version initiale et de la trace d'audit. |
| `00200_amdec_workflow` | Sauvegarde avec jeton de révision, contrôle de session et de droits, verrouillage par version, transitions et séparation des acteurs. |
| `00300_amdec_grilles` | Validation serveur des triplets, import et versionnement des grilles dans le référentiel existant. |
| `00400_amdec_projection` | Projection relationnelle lors de la soumission, vérification du rattachement des caractéristiques et calcul de l'AP côté serveur. Extension des actions. |
| `00500_amdec_bibliotheque` | Nouvelles révisions de chaînes et modèles dans les tables existantes. |
| `00600_amdec_responsables` | Résolution des responsables actifs et affectés au projet. |
| `00700_amdec_catalogue_lecture` | Catalogue filtré par droit et entreprise. Les versions de grille en attente sont réservées aux gestionnaires. |

Le projet et l'entreprise sont dérivés de la version côté serveur. Les écritures sont limitées aux RPC authentifiées. Le brouillon reste modifiable jusqu'à la soumission. La soumission remplit les tables normalisées et les protections d'immutabilité existantes entrent alors en jeu. Les signatures de décision attestent l'action de l'utilisateur authentifié dans Q-NEXUS. Les scénarios SQL utilisent une base jetable et des comptes fictifs. La recette réelle Supabase Auth/PostgREST reste à effectuer après autorisation de déploiement.

## Contrats d'intégration

- **APQP** · Conserver `caracteristique.id` comme identité commune. La fonction et le risque utilisent la révision approuvée ou publiée via `risque_caracteristique.revision_caracteristique_id`.
- **Référentiel** · Utiliser `projet.produit_id` et `processus.id`. Relier la structure aux opérations via `structure_amdec.operation_id` et utiliser les arêtes de `flux_operation`.
- **Bibliothèque** · Copier les valeurs dans le brouillon. La chaîne source reste identifiable par `mode_defaillance.entree_source_id` et `entree_generique.revision`. Les modèles copiés conservent l'identifiant du modèle et réinitialisent les références d'opération, caractéristiques et grilles du projet source.
- **Plan de surveillance** · Lire les contrôles d'une PFMEA approuvée ou publiée. Référencer `controle_amdec.id` et retrouver la version exacte via `risque.version_id`. Le contrôle de provenance existant vérifie ces relations.
- **Cohérence et impacts** · Croiser opération, caractéristiques, risques, contrôles et versions. Les non-conformités visibles peuvent suggérer une révision.

## Recette locale

Exécuter `npm test`, `npm run lint` et `npm run build`. Sur une base jetable, appliquer les migrations dans l'ordre, puis `supabase/seed.sql` et les deux scripts `supabase/tests/database/mission_005_amdec*.sql`. Vérifier notamment les refus anonyme et interentreprises, la suspension, la séparation des acteurs, les conflits de révision, l'immuabilité du contenu et la projection des risques et actions. La grille de recette SQL est fictive et non normative.
