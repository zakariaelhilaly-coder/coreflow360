# AMDEC · Recette et déploiement

Cette fiche complète [la mission initiale](mission-005-amdec.md). Les migrations AMDEC sont à ce jour des candidates au déploiement. Les types TypeScript ont été complétés localement et seront à régénérer depuis le schéma Cloud après mise en service.

| CDC | Priorité | État de recette et périmètre |
| --- | --- | --- |
| AMD-01 | M | Édition en sept étapes, versions, décisions séparées et publication. Une ancienne version sans instantané est lisible avec toutes ses données normalisées. Sa conversion en brouillon modifiable n’est pas automatisée. |
| AMD-02 | M | Arborescence 4M et logigramme React Flow issu des opérations et flux du référentiel. |
| AMD-03 | M | Contrôles S/O/D, NPR optionnel dans le moteur, calcul AP par grille validée et immuable. Aucune grille normative fournie. |
| AMD-04 | M | Responsable affecté, échéance, recotation, journal append-only et preuves privées. Les évènements d’action et d’échéance sont préparés dans l’outbox. Envoi et traitement du cycle de livraison à raccorder. |
| AMD-05 | M | Révisions indépendantes des modes, effets, causes, contrôles et actions. Copie avec références exactes dans les tables normalisées. Modèles DFMEA/PFMEA versionnés et applicables sur un brouillon vide. |
| AMD-06 | S | Création d’une non-conformité liée à un risque approuvé et poste du site, puis suggestion visible selon RLS. Les réclamations clients restent dépendantes d’une source dédiée. |
| AMD-07 | M | XLSX et PDF téléchargeables, avec paramètres de présentation et mise en page provisoire. Les formats du manuel et des clients restent à fournir. |

## Audit des migrations

| Migration | Invariants et points de recette Cloud |
| --- | --- |
| 00100 | Projet, site et produit dérivés côté serveur. Création et audit atomiques. Vérifier les rôles réels et la matrice locale d’affectation. |
| 00200 | Verrou de version, révision optimiste, intégrité des relations et gel après soumission. Auteur, vérificateur et approbateur distincts. Tester les appels simultanés PostgREST et la révocation de session. |
| 00300 | Triplets complets, version de grille allouée sous verrou d’entreprise et validation distincte. L’autorité métier reste responsable de la provenance de la grille. |
| 00400 | Projection atomique avant soumission dans le MLD V0.5. Les risques et contrôles gardent la version exacte. Le plan pourra utiliser le contrôle via le risque et la version approuvée. La caractéristique reste la même entité APQP, liée par sa révision. |
| 00500 | Bibliothèque et modèles existants réutilisés, révision suivante allouée sous verrou d’entreprise. Provenance conservée. |
| 00600 | Responsables résolus parmi les utilisateurs et appartenances actifs affectés au projet ou au site. |
| 00700 | Catalogue borné au périmètre de l’entreprise du projet, grilles en attente réservées aux gestionnaires. |
| 00800 | Différences action avant/après et évènements idempotents enregistrés dans la même transaction. Le consommateur devra revalider version, échéance, destinataire actif et état juste avant livraison. |
| 00900 | Réservation limitée à une action d’un brouillon, chemin généré côté base, lecture par Edge Function après contrôle. Vérifier les métadonnées et le comportement du client Storage lors de l’insertion réelle. Prévoir le rapprochement des réservations expirées avec les objets orphelins. |
| 01000 | Lecture des anciennes tables par RLS. Aucun remplissage destructif. Le miroir historique expose les faits d’origine, y compris les données qui n’ont pas d’équivalent exact dans le formulaire récent. |
| 01100 | Entrées publiées selon le type et la famille DFMEA/PFMEA, sans écrasement d’une révision antérieure. |
| 01200 | Écart lié à un risque normalisé d’une version approuvée ou publiée et à un poste actif du site, avec droits AMDEC et écart. |

## Plan de mise en service Cloud

1. Faire relire les migrations et la fonction `telecharger-document`. Confirmer le projet de développement, le plan de sauvegarde, la configuration Storage et la méthode de restauration disponible. Identifier le commit de l’application et de la fonction précédemment déployées.
2. Depuis le workspace lié au projet explicitement vérifié, comparer l’historique local et distant. Préparer une sauvegarde PostgreSQL et un inventaire des objets privés. Vérifier la fenêtre et le point de restauration. Confirmer que la sauvegarde SQL ne remplace pas la sauvegarde des objets Storage. Exécuter `supabase db push --linked --dry-run` et contrôler la liste exacte des versions.
3. Après accord explicite et pendant une fenêtre convenue, appliquer uniquement les migrations attendues puis déployer la version correspondante de `telecharger-document`. Vérifier la disponibilité des fonctions et régénérer les types générés depuis le schéma réel.
4. Recetter avec des comptes fictifs dans deux entreprises et plusieurs sites et projets. Vérifier le cloisonnement, les écritures concurrentes, le circuit à trois acteurs, le calcul AP à partir d’une grille de recette dans un environnement dédié et la cohérence des lignes projetées. Pour Storage, tester le dépôt autorisé, l’expiration de la réservation, le refus de lecture directe, le téléchargement autorisé via Edge, le refus interentreprises et la suspension avec JWT encore valable. Refaire une recette de non-régression sur les catégories version, pièce jointe et certificat.
5. En cas d’incident, interrompre l’accès au module concerné et restaurer la version précédente de l’application et de la fonction si compatible. Préférer une correction SQL ascendante pour préserver les écritures postérieures. Si une restauration est indispensable, restaurer d’abord dans un projet distinct, vérifier l’intégrité et le rapprochement base/objets, faire valider les écritures à réconcilier, puis décider de la bascule. Éviter toute réinitialisation et toute suppression de données sur le projet partagé.

## Données d’ancienne version

La recette de mise à niveau part des cinq migrations du socle avec leurs données fictives normalisées avant les migrations AMDEC. Comparer les lignes de structure, risques, contrôles et actions avant et après, en excluant pour ce contrôle les nouvelles colonnes d’action. La lecture historique n’ajoute pas de valeur par défaut qui pourrait changer la signification des anciennes données. Toute stratégie de conversion vers un nouveau brouillon doit traiter les champs et les liens anciens sans modifier la version source.
