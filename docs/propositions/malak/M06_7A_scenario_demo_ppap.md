# M06.7A — Démonstration PPAP reproductible

10 décembre 2026 · Atelier fictif **Atlas Mobility**, site **Kénitra**, réducteur électrique **EDR-42**, client fictif **Atlas Motors**. Les noms, pièces, approbations de recette et mesures de ce scénario sont des données de test. La démonstration ne produit aucun document officiel.

## A · PPAP local

### A1 · Aperçu navigateur

Préconditions : dépôt sur `feature/ppap`, dépendances npm du verrou déjà installées, port local 4179 disponible. L’aperçu charge `preview/ppap/preview-data.ts` par le service simulé `preview/ppap/mock-service.ts`. L’alias `no-supabase.ts` désactive le client Supabase.

```powershell
npm run preview:ppap
```

Ouvrir `http://127.0.0.1:4179/`. Sur l’écran de démonstration, annoncer « aperçu local sur données fictives ». Avec **Dossiers PPAP**, ouvrir **PPAP-EDR-42-L3-01** pour le brouillon. Utiliser **PPAP-EDR-42-L4-02** pour montrer le choix explicite entre plusieurs versions. Les statuts préchargés décrivent uniquement le jeu de démonstration.

| ID | Préconditions et étapes | Attendu | Observé, statut et preuve |
| --- | --- | --- | --- |
| A1.1 | Brouillon EDR-42. Ouvrir **18 éléments**, filtrer par statut, puis **Niveaux et exigences**. | Les catégories, preuves et exigences illustratives restent identifiables comme données fictives. | **Exécuté.** Éléments et historique consultés en FR/EN à 390, 768 et 1440 px. Le tableau se défile sur les petits écrans. Chrome et Vitest PPAP. |
| A1.2 | Onglet **PSW**. Renseigner une révision de pièce fictive, ouvrir l’aperçu et exporter. Montrer le bouton de signature désactivé. | Le rendu est un brouillon non officiel. Il n’atteste aucune conformité ni signature. | **Exécuté.** Export PDF A4 du brouillon en FR/EN. Chrome, lecture du PDF et Vitest pour l’action d’impression. |
| A1.3 | Onglet **FAI**. Présenter le rapport `FAI-EDR-TEST`, une matière fictive et le diamètre témoin `12,01 mm` dans les trois formulaires. Passer d’un onglet à l’autre. | Les saisies de démonstration restent en mémoire pendant la consultation. L’impression FAI exige une fiche enregistrée dans l’application. | **Exécuté.** Navigation FR/EN dans l’aperçu. Le PDF FAI a été vérifié séparément sur le composant versionné, avec une fixture de fiche enregistrée, et non sur l’aperçu simple. |
| A1.4 | Onglets **Soumission client** et **Historique et versions**. Montrer les blocages puis sélectionner explicitement une version. | Aucune action d’envoi. Les détails s’appliquent à la version choisie. | **Exécuté.** Navigation Chrome et contrôles Vitest. Aucune requête externe dans les parcours Chrome. |

### A2 · Fonctions PostgreSQL sur une base jetable

Préconditions : PostgreSQL local, base neuve et propriétaire local distinct des acteurs de recette. Charger les migrations de `feature/ppap` dans l’ordre et `supabase/seed.sql`. Utiliser les catalogues Auth et Storage du harnais local, ou une pile locale réservée à la recette. Avec `psql`, pointer explicitement sur la machine de boucle locale et exécuter les fichiers avec `-v ON_ERROR_STOP=1`. Les suites créent leurs sessions synthétiques et annulent leurs scénarios. Pour rejouer au terminal, exécuter dans cet ordre `mission_006_2_ppap_creation.sql`, `mission_006_3a_ppap_profils.sql`, `mission_006_3b_ppap_preuves.sql`, `mission_006_4_ppap_psw.sql`, `mission_006_5a_ppap_fai.sql` et `mission_006_5b_ppap_partage.sql`, dans `supabase/tests/database/`.

Pour une démonstration continue, reprendre les éléments de ces fixtures dans la même base de recette. Préparer une session synthétique par acteur distinct. L’auteur est `qualite-a`, le vérificateur `verification-a` et l’approbateur un autre acteur Qualité du projet A. La suite M06.4 utilise `atelier-a` affecté comme Qualité uniquement dans sa transaction locale. `auditeur-a`, externe avec affectation Auditeur sur le projet A, est le destinataire pressenti. `operateur-a`, `qualite-b` et `suspendu-a` servent aux refus. Le propriétaire prépare les fixtures. Chaque action métier s’exécute sous le rôle `authenticated` avec l’identité du personnage concerné.

| Étape | Données et actions | Résultat attendu | Résultat observé, statut et preuve |
| --- | --- | --- | --- |
| A2.1 | Projet `md5('demo:projet-a')::uuid`, libellé « EDR-42 · Recette M06.7A », niveau 3. Faire deux appels `ppap_creer` avec le même UUID de demande, puis compter les lignes. | Même UUID de version et exactement 18 catégories. | **Exécuté.** Deux connexions, attente du verrou et même UUID. Rapport F01/S05. |
| A2.2 | Pour la seule recette de workflow, publier un profil synthétique avec catégorie 6 à soumettre et les 17 autres déclarées N/A avec motifs de test. Associer l’UUID retourné au brouillon. Lier la version `md5('demo:version-amdec')::uuid` en catégorie 6, la retirer, vérifier la complétude et la relier. | La complétude bascule selon la preuve requise. Le lien conserve l’UUID. Sur des dossiers de test séparés, rendre 7 ou 18 obligatoire pour démontrer leurs gardes. | **Exécuté.** Le scénario continu est devenu incomplet au retrait et complet à la réassociation. Les profils avec 7 ou 18 obligatoire ont été refusés avant soumission. Rapport F02–F04. |
| A2.3 | En brouillon, enregistrer FAI `FAI-EDR-TEST`, matière « Material X » liée à la preuve d’essai et diamètre témoin `12.01 mm`. Renseigner le PSW et sa déclaration de test sans signature. Soumettre sa révision exacte, faire vérifier puis approuver par deux autres acteurs. | La fiche reste attachée à la version soumise. Le PSW atteint l’approbation interne. En cas de double vérification, seule la première décision est enregistrée. | **Exécuté.** Fiche relue, approbation interne obtenue, seconde vérification concurrente refusée. Rapport F04/F06/S05. |
| A2.4 | Préparer sous l’auteur un manifeste qui sélectionne uniquement la catégorie 6 et son UUID de preuve, avec destinataire fictif et expiration future. Relire puis révoquer avec un motif. Réviser ensuite le dossier et relire l’ancienne version. | Aucun droit client accordé. Manifeste et preuve historiques figés, nouvelle version distincte. | **Exécuté.** Rejeux de préparation et révocation concurrents, un événement d’audit par action. Contrat client officiel bloqué. Rapport F05/F07/F08. |

Le profil synthétique de A2.2 sert à isoler le workflow interne. Il ne fixe aucune politique d’applicabilité réelle et n’autorise aucune exemption automatique. Les profils de test bloqués permettent de montrer les éléments 7 et 18 sans modifier les gardes.

## B · Démonstration intégrée à recetter avec Aya

Préconditions : jalons de coordination et ordre de migrations du rapport M06.6A confirmés, composition isolée et comptes de test actifs par périmètre. Valider la date métier et la sélection du document Plan avant la démonstration. Préparer une caractéristique EDR-42 révisée dans APQP, une PFMEA approuvée, un Plan publiable sur le projet, une première publication et une seconde publication à une date d’effet contrôlée. Préparer deux dossiers PPAP, dont un déjà soumis avec preuve exacte. Ne faire aucune action sur une cible distante pendant cette mission. [Contrats et ordre](M06_6A_preparation_integration.md)

| ID | Préconditions et étapes | Attendu | Résultat observé, statut et preuve |
| --- | --- | --- | --- |
| B01 | APQP, PFMEA et Plan disponibles. Publier le Plan puis vérifier l’élément 7 juste avant et à la date d’effet. Essayer absence de publication, deux documents éligibles et un projet différent. | Le résolveur choisit une publication exacte dans le périmètre autorisé. Les cas indéterminés bloquent. | **À exécuter avec Aya.** Conserver les UUID, dates d’effet et verdicts serveur dans la recette commune. |
| B02 | Dossier soumis avec élément 7 figé. Publier une nouvelle version Plan et une nouvelle révision APQP. Ouvrir Digital Thread. | La preuve du dossier historique conserve son UUID. Le graphe sépare impact potentiel, obsolescence de brouillon et source indisponible. | **À exécuter avec Aya.** Comparer la projection du graphe au verdict serveur, puis retirer un droit source et vérifier le masquage. |
| B03 | Command Center intégré. Tester utilisateur PPAP autorisé, sans droit, puis changement d’entreprise/site/projet. Ouvrir l’espace PPAP en FR/EN. | Le lien ouvre l’espace PPAP avec son contexte. L’utilisateur non autorisé ne reçoit ni données ni métadonnées. | **À exécuter avec Aya.** Consigner les routes affichées, les refus et les réponses Auth/PostgREST réelles séparément des résultats A. |
| B04 | Signature officielle, catégorie 18 et mandat client encore en arbitrage. Tenter publication, partage et décision client. | Les actions officielles restent bloquées tant que leurs propres prérequis manquent. | **Gardes vérifiées en A, intégration non exécutée.** Consigner les refus dans la future recette commune. |

La [recette locale](M06_7A_recette_locale_ppap.md) détaille les résultats de la mission et les limites de chaque environnement.
