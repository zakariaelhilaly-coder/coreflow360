# Décisions

| Décision | Conséquence et preuve |
|---|---|
| Moteur Python officiel pour le MSA | Les jeux et le moteur TypeScript de Malak servent à la comparaison. Les écarts d₂ et κ restent documentés dans la [PR #6](https://github.com/zakariaelhilaly-coder/coreflow360/pull/6). |
| Référence SPC figée en phase II | L’activation crée une version. Le serveur recalcule la surveillance avec la configuration applicable et sépare signal statistique et hors-spécification. Voir la [PR #5](https://github.com/zakariaelhilaly-coder/coreflow360/pull/5). |
| Smart Gate transactionnel | La confirmation appelle le résolveur privé MSA et s’appuie sur les preuves historiques. Une décision conditionnelle bloque le parcours normal jusqu’à validation de la politique applicable. |
| Reprise documentaire courte | `CURRENT_MISSION.md` oriente la reprise, `PROJECT_STATE.md` résume l’état vérifié, `TASKS.md` suit les actions et `DECISIONS.md` conserve les arbitrages. Les détails de conception et de recette restent dans `docs/` et les PR. |
| Recette distante sur q-nexus-test uniquement | Worktree dédié, cible vérifiée avant chaque commande distante. Vérifications SQL avec rollback et comptes HTTP temporaires. Voir le [rapport 009.1](docs/mission-009-1-recette-msa-spc.md). |
| Vérification Realtime de bout en bout | Attendre le signal de disponibilité Postgres Changes avant la confirmation Edge et corréler l’événement au même UUID. Le tunnel MSA est limité à une étude fictive et nettoyé après le test. |

| Contrat MSA–Plan | Une règle de qualification commune. Les droits Plan restent sur les entrées Plan. Le domaine SPC est comparé au snapshot applicable. |


## Mission 009.5 — 9 décembre 2026

- Assemblage local des PR #9, #3 et #8 validé. Coordination et numéro Plan confirmés. Recette Cloud reportée.
- Rapport et prochaine action dans [la recette 009.5](docs/mission-009-5-msa-plan.md).
- Malak a confirmé la coordination et la réservation du numéro Plan 20261210000500, entre le contrat 20261210000400 et APQP 20261211000100. Les PR #3 et #8 restent ouvertes.

**Plan M05.8B.** La qualification appelle le résolveur privé MSA et le contrôle à la confirmation SPC réutilise l’accesseur de domaine utilisé à l’activation. Une qualification conditionnelle continue à bloquer les décisions Plan. [Rapport Plan](docs/propositions/malak/M05_8B_finalisation.md)

## Mission 013.1 — Précontrôle Cloud du Plan

Le dry-run est conditionné à un historique exact de 27 versions et à la vérification de la sauvegarde. Les archives et preuves Storage sont conservées hors Git.

[Rapport 013.1](docs/mission-013-1-precontrole-cloud.md)

Conserver la sauvegarde existante. Le dry-run reste conditionné aux preuves Storage et de restauration complète.

Restauration sur l’image Supabase PostgreSQL 17 dans un conteneur local sans réseau, avec montage de l’archive en lecture seule.

Le reçu Storage privé atteste les neuf correspondances de tailles et d’ETags et conserve les SHA-256 pour les contrôles ultérieurs.

Le dry-run 013.1 valide l’ordre contrat MSA–Plan puis Plan de surveillance. Réutiliser les sauvegardes et tests validés si leur couverture reste valable au moment de l’activation. L’application requiert une autorisation distincte et une revérification dans le créneau exclusif. [Procédure 013.2](docs/mission-013-2-activation-plan.md)

Autorisation 013.2 reçue. La tête Plan `2002f11` ajoute un rapport local puisé dans les scénarios existants. Le candidat et les deux migrations validés restent identiques.

Le dry-run 013.2 confirme l’ordre contrat puis Plan. Lancer l’application pendant le créneau exclusif uniquement après vérification de la liste affichée par la CLI et confirmation interactive.

L’activation des deux migrations est vérifiée sur `q-nexus-test`. La fusion de la PR #3 attend les preuves Auth/PostgREST et une autorisation distincte.

Réutiliser la recette SQL M06.7 de Malak sur le SHA correspondant. Réserver la recette Cloud aux sessions Auth réelles et dissocier les validations de fusion et de déploiement.

Le rapport M06.9 couvre le candidat à 40 migrations. La configuration Vercel de recette est reprise sur une branche de livraison distincte. Les 11 migrations attendent une sauvegarde actualisée et une autorisation explicite d’application.

Reporter le second poste et R06 après l’ouverture du parcours APQP. Présenter une autorisation unique avec SHA final, liste des migrations, sauvegarde actualisée et dry-run vérifié.

Le lot final `c1d7bca` contient douze migrations à précontrôler, dont le responsable PPAP habilité. Auth Admin utilise un User-Agent non navigateur, `apikey` et un GET obligatoire avant création.

La preuve Atlas vérifie une qualification liée à l’étalonnage. Une qualification complète avec étude MSA applicable reste un cas de recette séparé.

L’application est clôturée après double confirmation des 41 migrations. Garder l’aperçu Vercel actuel jusqu’à vérification du candidat intégré sur le projet existant.

Render Free est préparé pour les calculs MSA fictifs de recette. Réveiller le service avant le test Edge. Une disponibilité continue nécessite une autre formule ou un hôte d’équipe.
