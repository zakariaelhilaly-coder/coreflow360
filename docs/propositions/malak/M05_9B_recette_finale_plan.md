# M05.9B — Recette finale technique locale du Plan de surveillance

10 décembre 2026 · Q-NEXUS · PDS-01 à PDS-05 · [PR nº 3](https://github.com/zakariaelhilaly-coder/coreflow360/pull/3)

**Conclusion.** Recette exécutée et réussie pour le SQL local et la recette web Plan avec API simulée. La validation d’intégration finale reste ouverte faute de sessions Auth/PostgREST réelles et de recette Plan sur Android. L’activation Cloud reste bloquée par les prérequis du précontrôle et la décision d’Aya.

## Référence et état Git

- Départ sur le worktree Plan au SHA 9ad6ac363bfd224ff6ddcfa32336ec3e452f763c. Le SHA est identique sur feature/control-plan, origin/feature/control-plan et la PR nº 3, ouverte vers develop.
- Départ avec un seul fichier non suivi dans ce worktree, M05_9A_reprise_cloud.md. Son empreinte SHA-256 vérifiée est F74430BDEFEA2EEE0048CC95582D6BA521947B2BD5F5062AB9C978040CC6ADE5. Aucun fichier suivi modifié. À la fin, le présent rapport s’ajoute à la liste des fichiers non suivis.
- Worktree principal toujours sur feature/ppap. Sauvegarde backup/malak-ppap-m06-6b toujours à d86fef1a5c038b18e52e6637e503fa999e393ade. Worktree d’intégration conservé à 8447942e207ef2fac1b30f42513207fdf9edec2c. Aucune bascule, fusion, publication ou opération Supabase Cloud.
- Seul fichier créé dans le worktree Plan : ce rapport. Les copies de construction, scripts et journaux de recette sont dans le répertoire temporaire Windows.

## Matrice PDS

| Exigence | Preuve rejouée | Conclusion et reste à vérifier |
| --- | --- | --- |
| PDS-01 · Génération depuis la PFMEA | R01. Le workflow AMDEC réel fournit les contrôles de prévention et de détection. La génération conserve l’opération 4M et l’UUID exact de la révision APQP. Révision absente, ambiguë ou brouillon et source hors périmètre refusées. Rejeu idempotent et test de verrou sur deux connexions. | **Vérifié en SQL local.** Rejouer R01 via Auth/PostgREST et conserver les identifiants de provenance. |
| PDS-02 · Types et workflow | R02. Prototype, pré-lancement, production et Safe Launch. Critère de sortie Safe Launch, transitions, refus motivé, séparation des acteurs, révision, archivage et immuabilité. | **Vérifié en SQL et par tests d’interface.** Recetter les rôles réels. Confirmer la portée de l’attestation de workflow au regard de TRA-04 et le traitement des publications historiques. |
| PDS-03 · Lignes complètes | R02. Moyen, fréquence, taille d’échantillon, réaction, méthode et domaine MSA sont contrôlés aux étapes prévues. Références invalides ou tierces refusées. Un rollback après sauvegarde réussie restaure l’instantané précédent et l’audit. | **Vérifié en SQL et par tests d’interface.** Vérifier les codes d’erreur API et l’égalité entre l’instantané autorisé et la projection au poste. |
| PDS-04 · Qualification et étalonnage | R03–R05. Vrai résolveur privé MSA, contrôles datés, expiration, réétalonnage, refus, preuve insuffisante et historique. La qualification conditionnelle reste bloquante. Cohérence du domaine avec SPC vérifiée sous les contrats existants. | **Vérifié en SQL local**, sous les droits Plan. Rejouer le tuple daté via les RPC et confirmer la politique des qualifications conditionnelles avant tout changement. |
| PDS-05 · Publication au poste | R06. Version effective, poste retiré et projection minimale en SQL. R07/R09. Cache chiffré IndexedDB, rappel au premier plan, rechargement, V2, historique et purge sur refus dans Edge avec réponses simulées. | **Partiellement vérifié.** R06 via Auth/PostgREST et R07–R10 dans l’environnement mobile cible restent à clore. |

Sources des critères et des preuves : [scénarios M05.8A](M05_8A_recette_finale.md) · [finalisation M05.8B](M05_8B_finalisation.md) · [suite SQL Plan](M05_2_plan_surveillance_test.sql).

## PostgreSQL 17.12

Base jetable de boucle locale. Les 29 migrations de la branche et le seed ont été chargés dans l’ordre. Le contrôle a trouvé 70 tables publiques protégées par RLS sur 70. Les rôles, politiques et fonctions applicatives sont réels. Les rôles Auth, claims et catalogues Storage proviennent du harnais de recette. Les données sont fictives.

Sept suites ont réussi : Plan M05.2, contrat 009.4, MSA 007, clôture métrologie, SPC 008, AMDEC 005 et workflow AMDEC prolongé jusqu’à la génération Plan. Deux courses entre connexions PostgreSQL distinctes ont confirmé l’attente de verrou, le retour 40001 côté écriture périmée et la conservation de l’unique écriture gagnante. Un rejeu avec le jeton courant a gardé le brouillon identique. Un essai supplémentaire a enregistré une modification dans une transaction, l’a observée depuis cette transaction puis a vérifié qu’un rollback restaure exactement le brouillon et annule l’audit de cette écriture. Aucun changement de migration.

## Auth/PostgREST et interface

- **API réelle non exécutée.** Aucun service Auth/PostgREST joignable en boucle locale sur les ports usuels contrôlés, ni moteur Docker ou Podman disponible dans l’environnement. Une base PostgreSQL embarquée était disponible pour la recette SQL. Elle ne fournit ni émission de session ni passerelle HTTP.
- Les cinq RPC ciblées pour la reprise sont plan_surveillance_lire, plan_surveillance_qualifier, plan_surveillance_creer, plan_surveillance_action et plan_surveillance_poste. Les profils autorisé, sans plan:R, autre entreprise, autre site ou projet, session révoquée, poste retiré et écritures concurrentes restent à exercer à travers la vraie API. Le SQL couvre déjà les refus de droits et de périmètre ainsi que les verrous.
- **Automatisé.** 38 tests Vitest réussis dans trois fichiers, couvrant les deux suites Plan et la navigation App. TypeScript, build Vite et lint Plan réussis. Lint signale deux avertissements React préexistants dans control-plan-workspace.tsx. Vite signale la taille de certains blocs et une directive du runtime React.
- **Edge et API simulée.** Le build exact du Plan a été joué à 390, 768 et 1440 px, en FR et EN. Le navigateur a vérifié l’affichage du publié, l’absence de consignes quand la réponse est vide, les erreurs réseau et de périmètre, le chiffrement du cache IndexedDB, le rappel unique, son acquittement et le rechargement avec contexte déjà autorisé. V2 remplace V1 comme état courant et V1 reste dans l’historique autorisé. Sur 403 et déconnexion, les consignes disparaissent et le cache concerné est purgé. La simulation a aussi vérifié le cloisonnement entre postes et projets ainsi qu’entre comptes.
- Le premier essai Edge s’est arrêté sur un ancien libellé attendu (« Étalonnage expiré »). Le harnais temporaire attend désormais « Preuve expirée », libellé de ce SHA. Le rejeu complet a passé. Aucun défaut du produit n’a nécessité une correction.
- **Android.** Aucun émulateur ou appareil utilisable n’a été détecté dans cette session. R10 n’a pas été exécuté. La PR nº 12 documente une construction, une installation et un essai du socle sur émulateur Android 33. Cette preuve antérieure ne valide pas le parcours Plan connecté. Notifications en arrière-plan ou application fermée non testées.

## R06 à R10

| Scénario de M05.8A | Préconditions et résultat attendu | Résultat et preuve |
| --- | --- | --- |
| R06 · API et atelier | V1 publiée, V2 programmée et sessions distinctes. Lire le poste avant, à et après date d’effet. Vérifier le retrait du poste et l’absence de doublons. | **SQL réussi.** La suite Plan démontre le sélecteur exact, la bascule au nouveau poste et la projection opérateur. Edge démontre le rendu avec une réponse simulée. Auth/PostgREST réel en attente. |
| R07 · Navigateur et Android | Contexte déjà autorisé, V1 téléchargée. Couper le réseau, attendre et acquitter le rappel, puis rouvrir et changer de poste, projet ou compte. | **Edge réussi avec API simulée et IndexedDB réelle.** Un seul rappel, acquittement local, ancienneté et qualification à revérifier, cache cloisonné. Android non exécuté. |
| R08 · Android hors réseau à froid | V1 téléchargée, arrêt forcé, réseau coupé avant le redémarrage. Comparer session valide, expirée, autre compte et déconnexion. | **Bloqué.** La revalidation réseau du profil et des affectations reste une condition d’entrée dans l’espace privé. Le test Edge après rechargement autorisé relève de R07. Le constat historique Mobile confirme le démarrage de l’enveloppe publique. |
| R09 · Reconnexion et révocation | Couper sur V1, publier V2 depuis une autre session, interrompre puis reprendre la relecture. Rejouer poste retiré et appartenance révoquée. | **Partiel.** Edge a retrouvé V1 après rechargement interrompu, rendu V2 à la reconnexion, conservé V1 en historique, neutralisé le rappel V1 et purgé le cache après refus. SQL couvre le retrait à la borne et l’isolation serveur. La chaîne réelle avec deux sessions Auth et la répétition Android restent à exécuter. |
| R10 · Android FR/EN | Synchroniser Capacitor, compiler et installer. Jouer R06–R09 avec de vraies sessions, relever versions Android/WebView et distinguer application ouverte et fermée. | **Non exécuté.** La synchronisation M05.6 et les preuves historiques sur émulateur Mobile sont disponibles. La recette intégrée Plan sur émulateur et sur appareil physique reste à faire. |

## Préparation et minimum avant soutenance

1. **Démonstration locale.** Utiliser le SHA vérifié, les données fictives et la recette Edge. Présenter distinctement les contrôles PDS validés en SQL et les réponses API simulées. Garder R08 et le parcours Android comme limites constatées.
2. **Recette réelle.** Provisionner avec Aya une pile Auth/PostgREST isolée et des comptes fictifs d’entreprise, site et projet distincts. Rejouer R01–R06 et R07/R09 avec V1/V2, refus et révocation, puis R10 sur un build Android identifié. Consigner séparément émulateur et appareil physique.
3. **Activation si requise.** Vérifier la cible, l’accès PostgreSQL existant autorisé, le créneau exclusif et une sauvegarde réellement restaurée et contrôlée. Confirmer le registre et le dry-run autorisé contenant seulement 20261210000400 puis 20261210000500 si elles sont encore manquantes. Le dry-run local M05.9A ne vaut pas vérification Cloud. Aya reste responsable de toute éventuelle activation.
4. **Dépendances.** Conserver le contrat MSA–Plan–SPC livré par Aya avant la migration Plan. Conserver le cache de consignes Plan et la file Mobile SPC séparés selon leurs contrats. Confirmer le traitement hors réseau à froid, l’attestation et le périmètre poste avec l’équipe. Le lot n’ajoute aucune permission ni mécanisme de synchronisation.

[Précontrôle Cloud M05.9A](M05_9A_reprise_cloud.md) · [Contrat MSA–Plan 009.4](../../mission-009-4-msa-plan.md) · [Branche Mobile et preuves d’émulation](https://github.com/zakariaelhilaly-coder/coreflow360/pull/12).

## Traces locales de recette

- qnexus-m055b-native-pg/m059b-plan.log
- qnexus-m055b-native-pg/m059b-rollback.log
- qnexus-m059b-recette-b6f0a538a7594cd396bab1f85fb23671/vitest-plan.log
- qnexus-m059b-recette-b6f0a538a7594cd396bab1f85fb23671/edge-final.log
- qnexus-m059b-recette-b6f0a538a7594cd396bab1f85fb23671/web-build.log
