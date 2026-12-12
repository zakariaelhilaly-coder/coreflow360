# Décisions

## Mission 013 — M06.6B

- La production représentative fixe l’instant métier. Le document Plan est choisi explicitement. Production est le type par défaut. Toute exception est liée au profil client exact. La désignation du responsable reste distincte des permissions PPAP applicatives. [Décisions Malak–Aya](docs/propositions/malak/M013_decisions_coordination_aya.md)

## Branche `feature/ppap` — M06.7A

- L’approbation interne exercée en recette conserve ses décisions de workflow. Les PDF de démonstration portent leurs mentions de brouillon ou de FAI provisoire. La recette combinée et les gardes des actions officielles restent liées aux décisions d’intégration identifiées en M06.6A. [Recette locale](docs/propositions/malak/M06_7A_recette_locale_ppap.md)

## Branche `feature/ppap` — M06.6A

- La date métier PPAP et la sélection du document Plan restent à valider. Le choix explicite parmi les documents éligibles est une proposition. Le verdict PPAP doit rester la référence de complétude et les liens Digital Thread servent à l’analyse d’impact. [Rapport M06.6A](docs/propositions/malak/M06_6A_preparation_integration.md)

## Branche `feature/ppap` — M06.5B

- Les manifestes préparés sont internes et ne créent aucun droit documentaire. La décision client possède un contrat append-only distinct, verrouillé tant que le mandat et la transmission officielle ne sont pas validés. [Rapport M06.5B](docs/propositions/malak/M06_5B_partage_client.md)

## Branche `feature/ppap` — M06.5A

- Le FAI est conservé par version PPAP et figé par le workflow du dossier. Les références documentaires et APQP sont explicites. Le FAI provisoire ne compte pas comme preuve PPAP. [Rapport M06.5A](docs/propositions/malak/M06_5A_fai_en9102.md)

## Branche `feature/ppap` — M06.4

- Le PSW partage le workflow documentaire de sa version PPAP. Les décisions internes restent traçables sans signature. La publication et la recevabilité du PSW en catégorie 18 attendent le contrat officiel. [Rapport M06.4](docs/propositions/malak/M06_4_psw_officiel.md)

## Branche `feature/ppap` — M06.3B

- Une révision approuvée ou publiée plus récente du même document rend le lien obsolète en brouillon. Les états sont immuables après la vérification. La visibilité est évaluée selon les droits actuels du lecteur. [Rapport M06.3B](docs/propositions/malak/M06_3B_preuves_ppap.md)

## Branche `feature/ppap` — M06.3A

- Les profils publiés sont propres au projet, au client et au niveau. L’association version documentaire-profil est figée. Les deux catégories de preuves obligatoires entrent dans la complétude documentaire. Les N/A nécessitent une justification. [Rapport M06.3A](docs/propositions/malak/M06_3A_profils_ppap.md)

## Branche `feature/ppap` — M06.2

- Le rejeu d’une création PPAP est indexé par acteur et UUID de demande. Les droits sont revérifiés à chaque essai.
- Le niveau seul ne détermine pas l’applicabilité. Le nouveau brouillon conserve les 18 catégories en attente et le workflow bloque la vérification. [Rapport M06.2](docs/propositions/malak/M06_2_creation_ppap.md)

## Historique

| Décision | Conséquence et preuve |
|---|---|
| Moteur Python officiel pour le MSA | Les jeux et le moteur TypeScript de Malak servent à la comparaison. Les écarts d₂ et κ restent documentés dans la [PR #6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6). |
| Référence SPC figée en phase II | L’activation crée une version. Le serveur recalcule la surveillance avec la configuration applicable et sépare signal statistique et hors-spécification. Voir la [PR #5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5). |
| Smart Gate transactionnel | La confirmation appelle le résolveur privé MSA et s’appuie sur les preuves historiques. Une décision conditionnelle bloque le parcours normal jusqu’à validation de la politique applicable. |
| Reprise documentaire courte | `CURRENT_MISSION.md` oriente la reprise, `PROJECT_STATE.md` résume l’état vérifié, `TASKS.md` suit les actions et `DECISIONS.md` conserve les arbitrages. Les détails de conception et de recette restent dans `docs/` et les PR. |
| Recette distante sur q-nexus-test uniquement | Worktree dédié, cible vérifiée avant chaque commande distante. Vérifications SQL avec rollback et comptes HTTP temporaires. Voir le [rapport 009.1](docs/mission-009-1-recette-msa-spc.md). |
| Vérification Realtime de bout en bout | Attendre le signal de disponibilité Postgres Changes avant la confirmation Edge et corréler l’événement au même UUID. Le tunnel MSA est limité à une étude fictive et nettoyé après le test. |
| Workflow APQP différentiel | Conserver les identifiants intermodules, versionner les modèles et révisions, et sérialiser les écritures projet avec jeton de révision. Une attestation de session trace la décision sans automatiser son approbation. |
| Planification par modèle | Les poids répartissent les jours calendaires au-delà du minimum de cinq. Les jalons et livrables sont instanciés depuis les données du modèle. Aucun lien de dépendance n’est déduit de l’ordre des phases. |
| Contrat MSA–Plan | Une règle de qualification commune. Les droits Plan restent sur les entrées Plan. Le domaine SPC est comparé au snapshot applicable. |


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Malak a confirmé la coordination et la réservation du numéro Plan 20261210000500, entre le contrat 20261210000400 et APQP 20261211000100. Les PR #3 et #8 restent ouvertes.

## Mission 010

La simulation est en lecture seule. Les données insuffisantes limitent le score. Les gates métiers gardent leur autorité. Migration 20261212000100 après Plan et APQP. [Rapport](docs/mission-010-quality-intelligence.md).

## Mission 011

Recherche sur les contextes autorisés et la projection du projet actif. Entrée privée chargée après authentification. Le vrai Plan seul active sa route. [Rapport](docs/mission-011-command-center.md).

## Mission 012

Fenêtre de saisie hors ligne proposée de cinq minutes dans une session déjà vérifiée. Démarrage privé à froid bloqué. LocalStore v1 conserve la mesure chiffrée jusqu’à réconciliation. [Rapport](docs/mission-012-mobile-offline.md).

**Plan M05.8B.** La qualification appelle le résolveur privé MSA et le contrôle à la confirmation SPC réutilise l’accesseur de domaine utilisé à l’activation. Une qualification conditionnelle continue à bloquer les décisions Plan. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md)

- [Recette APQP 009.5](docs/mission-009-5-apqp.md).

## Mission 009.6

- Synchronisation APQP sur develop 54e935b. Migration Plan 20261210000500 avant APQP 20261211000100. [Rapport et recette à poursuivre](docs/mission-009-6-preparation-apqp.md).

## Candidat de livraison 017

Composition MSA et PPAP sur test/mission-017-livraison. Pilote Vercel limité à Atlas et sauvegarde actualisée avant le delta PPAP. [Rapport](docs/mission-017-livraison.md)

12 décembre 2026 · q-nexus-test vérifié à 44 migrations après le delta PPAP. R01 concurrent validé. Recette PPAP positive, suspension R04, confirmation R05 incompatible et preuve AX-01 figée à compléter. [Rapport](docs/mission-017-livraison.md)

## Livraison V1.0

Le périmètre Vercel MSA est une liste explicite d’études autorisées. Son absence conserve le réglage précédent et une liste vide bloque le routage. La promotion reste NO GO tant que les contrôles bloquants figurent dans le rapport. [Recette](docs/mission-017-livraison.md).
