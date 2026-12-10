# M06.5B — Préparation du partage PPAP et décision client

10 décembre 2026 · `feature/ppap` · [PR nº 13](https://github.com/zakariaelhilaly-coder/coreflow360/pull/13)

## Contrat livré

Le CDC p. 5 et la conception V0.5 §3.3 classent PPAP-05 en S. Ils demandent un espace de partage sécurisé et le suivi de la décision du client. La séquence S06 distingue l’approbation interne de la décision client. Le dépôt ne fixe ni mandat, ni nomenclature des décisions client, ni protocole de transmission et de consentement.

- La migration `20261213000700_ppap_partage_client.sql` permet de préparer, consulter et révoquer un manifeste interne par UUID exact de version PPAP. Une préparation exige une version courante en vérification ou approuvée en interne, sans refus, un PSW figé et des exigences documentaires satisfaites. Les blocs d’éléments 7 et 18 et le caractère provisoire du FAI restent en vigueur.
- Le manifeste est constitué par sélection explicite. Il fige les catégories et versions visibles que le profil demande de soumettre et dont le statut de preuve est recevable dans l’instantané de la version. Les preuves à conserver sont exclues. Les libellés et numéros sont conservés pour l’audit. La lecture remasque les métadonnées d’une pièce devenue inaccessible.
- Lecture sous `ppap:R` interne, préparation et révocation sous `ppap:U` interne, avec session et appartenance actives. Le destinataire pressenti est un externe actif disposant de l’affectation Auditeur/client sur l’entreprise, le site et le projet exacts. Il s’agit d’un filtre de préparation, à distinguer de la qualification du mandat. Le lot n’attribue aucune affectation.
- Une expiration future est requise. La préparation, l’expiration et la révocation sont distinctes. Le serveur journalise la préparation et la révocation effectives. Un même UUID de demande et une charge identique retrouvent le manifeste, et une révocation répétée ne duplique pas l’audit.
- L’onglet **Soumission client** affiche en FR/EN la version, l’état, le destinataire, les pièces visibles et les blocages. L’interface de lecture des décisions est distincte de l’historique des approbations internes.

## Publication et décisions officielles

Aucun enregistrement n’est créé dans `partage_document`. Le mécanisme commun couvre une version, un destinataire et une expiration, et l’éligibilité documentaire est vérifiée à chaque téléchargement. Il ne démontre pas le mandat client ni la recevabilité d’une soumission PPAP. Aucune URL ni aucun chemin de stockage n’est retourné. Il reste à établir une projection client limitée au futur manifeste effectif et à vérifier les droits existants des comptes externes.

La décision client est modélisée en ajout seul dans une table privée distincte. Le contrat lie la ligne à l’UUID de préparation, à la version, au projet et à l’acteur destinataire, avec date, valeur de décision, motif et éventuelle version de preuve. L’insertion est verrouillée en base tant que l’émission officielle, le mandat et les règles de décision ne sont pas établis. L’approbation interne et les comptes rédacteurs ne créent aucune décision client.

À confirmer avec Aya avant activation : signature et publication du PSW, exigences d’exhaustivité du manifeste, preuve de mandat ou de consentement, catégories de décisions et circonstances où le motif ou une pièce justificative sont requis. Aucun partage réel, ajout d’accès client ou envoi de notification dans ce lot.

## Recette locale

| Vérification | Résultat |
| --- | --- |
| Vitest | 80 tests réussis sur 80 dans 13 fichiers, dont les parcours FR/EN de préparation, blocage, révocation, erreur et lecture de décisions sur données de test. |
| PostgreSQL 17.12 jetable | 34 migrations de la branche, données synthétiques et 11 suites réussies. RLS active sur les 69 tables publiques. La suite M06.5B couvre les droits, l’isolation, le manifeste exact, le masquage, l’expiration, le rejeu, l’immuabilité, le refus d’une décision et l’audit. |
| Concurrence PostgreSQL | Deux connexions ont rejoué la préparation puis la révocation. Chaque rejeu retrouve le résultat initial et l’audit conserve un seul événement par action. |
| Vérifications statiques et compilation | Lint, TypeScript, builds Vite application et aperçu PPAP, `git diff --check` réussis. Vite a signalé des tailles de blocs et une directive du runtime React. |
| Auth/PostgREST et partage effectif | Essais non exécutés. La recette SQL utilise le rôle `authenticated`, des sessions et des claims synthétiques. L’interface teste la projection de décision avec une réponse de test. La base interdit toute insertion de décision client. |
