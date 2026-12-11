# AX-01 — Recette connectée à coordonner avec Malak

Utiliser uniquement les références du projet Atlas de recette. Distinguer le jeu AX-01 du rapport M06.13 et le Plan Safe Launch effectivement créé pendant R01–R05. Le second a une référence SPC activée et une preuve d’étalonnage sans étude MSA applicable. Pour montrer une preuve MSA complète et le lien PPAP 7, valider les fixtures AX-01 avec Malak avant de considérer la chaîne connectée comme prête.

| Fixture à confirmer | Preuve attendue |
| --- | --- |
| Projet Atlas, AX-01 et révision CC-01 | Projet, produit, révision et opération exacts dans APQP. |
| PFMEA et Plan | Contrôle de diamètre approuvé, V1 applicable au premier poste, V2 au second poste. Conserver localement les identifiants de versions, lignes, postes et l’heure d’effet serveur. |
| MSA et SPC | Moyen fictif MIC-01, étude applicable, étalonnage et domaine attendus. Configuration et sous-groupe issus du Plan publié. |
| PPAP 7 | Preuve liée à V1 à la date de production. Après bascule à V2, la preuve déjà figée garde son UUID V1. |

Deux sessions séparées suffisent au parcours opérateur et publication. L’opérateur vérifie le cache hors ligne et les rappels (R07), le démarrage à froid et les sessions (R08), la reprise avec V2 et le retrait des droits (R09). Malak relève les versions APK, Android et WebView, FR/EN et état de l’application sur l’appareil (R10). Reprendre les assertions M06.13 et joindre uniquement un bilan expurgé. Les circuits officiels PPAP restent soumis aux arbitrages consignés.

Le relevé privé `%LOCALAPPDATA%/QNexus0131/ax01-atlas-references.json` est prêt. Il répertorie les deux versions du Plan Cloud, les deux postes, les deux études Atlas et les quatre configurations SPC visibles. R06 confirme la bascule réelle avant/après pour ce Plan. Vérifier avec Malak quelles références relient exactement le produit AX-01, l’étude MSA applicable et l’élément 7. Affecter les accès test nécessaires via l’administration Q-NEXUS et transmettre les références non publiques par le canal d’équipe autorisé.
