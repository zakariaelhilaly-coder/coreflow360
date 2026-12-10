# M06.7 — Candidat local et démonstration des six Core Tools

10 décembre 2026 · Malak et Aya · échéance vendredi 11 décembre 2026

**Verdict.** La composition locale est prête pour la démonstration et pour une recette connectée autorisée. Le SQL a vérifié une chaîne exacte jusqu’à l’élément 7 PPAP. Les résultats Cloud R01–R06 et la recette Android intégrée restent ouverts. Les 29 migrations présentes sur q-nexus-test sont un état communiqué par Aya. Le dernier rapport Git de précontrôle retrace le dry-run. Aucune opération Cloud n’a été effectuée ici.

## Composition

La branche locale integration/mission-013 a intégré sans conflit la PR #3 actualisée et la sauvegarde M06.6B. Le candidat fonctionnel est 44561c3a318fea765b41cb443bbbeac17e48b88a. Les 15 fichiers du worktree PPAP correspondent à la sauvegarde d86fef1a5c038b18e52e6637e503fa999e393ade. Les worktrees PPAP et Plan sont préservés.

| Référence | État vérifié | SHA |
| --- | --- | --- |
| develop | MSA, SPC et contrat #9 intégrés | 54e935b7eade1cfbad88798fde566cbdd6cb7717 |
| [Plan #3](https://github.com/zakariaelhilaly-coder/coreflow360/pull/3) | Ouverte vers develop. Dernier changement documentaire. | 2002f11dfbc4cc7c23ff8c4bf0608493a4b09dbd |
| [APQP #8](https://github.com/zakariaelhilaly-coder/coreflow360/pull/8) | Ouverte vers develop. | f6f17c6018d6810aedefcbc4eff57ace154b0c82 |
| [Intelligence #10](https://github.com/zakariaelhilaly-coder/coreflow360/pull/10) | Ouverte vers develop. | b85c7ee27e0a74d97129f9e38dd817d56b767cd3 |
| [Command Center #11](https://github.com/zakariaelhilaly-coder/coreflow360/pull/11) | Ouverte vers la branche de #10. | 3ed8fe11a4794ba8a851e5a4239619fc78de9b6d |
| [Mobile #12](https://github.com/zakariaelhilaly-coder/coreflow360/pull/12) | Ouverte vers la branche de #11. | 3a40311e57745f9309e7e693040a2025fb6505e9 |
| [PPAP #13](https://github.com/zakariaelhilaly-coder/coreflow360/pull/13) | Ouverte vers develop. M06.6B reste dans la sauvegarde locale. | c24b3ac16ef0bc36f259922b77be94fcb86e0d1e |

Ordre exécuté : MSA–Plan–SPC 20261210000400, Plan 20261210000500, APQP 20261211000100, Intelligence 20261212000100, Mobile 20261213000100, puis PPAP 20261213000200 à 20261213000800. La branche de précontrôle Cloud n’entre pas dans le candidat.

## PPAP utilisable et décisions restantes

| Parcours | Disponible et vérifié | Reste à valider |
| --- | --- | --- |
| 18 éléments et preuves | Création transactionnelle, profil exact versionné, N/A justifié, références documentaires exactes et complétude serveur. | Les règles de recevabilité propres à chaque client restent contractuelles. |
| Élément 7 | Document et instant représentatif explicites, publication applicable, processus et UUID exacts. Safe Launch exige une exigence explicite du profil exact. La preuve est figée à la soumission. | Aya doit valider le canal de désignation et de révocation du responsable. Un droit ppap:U seul reste insuffisant. |
| Révocation | Test ciblé réussi. Retirer la désignation de recette rend le brouillon incomplet et bloque l’association malgré une session active avec ppap:U. La preuve soumise conserve son UUID et son verdict. Le retrait est audité. | La préparation des désignations par le propriétaire d’une base jetable relève uniquement de la fixture. |
| PSW, FAI et client | PSW versionné, décisions internes distinctes, correction par révision, FAI provisoire, manifeste interne révocable et audit. | PSW signé et élément 18 officiel, FAI normatif et décision client restent bloqués en attente des contrats de signature, de recevabilité et de mandat. |

Aucune correction métier supplémentaire n’a été nécessaire. Seuls le scénario SQL ciblé et le rapport sont ajoutés. [Décisions Malak–Aya](M013_decisions_coordination_aya.md) · [M06.6B](M06_6B_element7_plan.md)

## Démonstration

**Axe de guidage fictif AX-01.** Partir du projet Atlas et de la caractéristique CC-01. Suivre le contrôle PFMEA de diamètre et son opération de tournage. Montrer le Plan V1 au poste TOUR-1 puis V2 au nouveau poste. Expliquer le domaine MSA de MIC-01, l’étude et l’étalonnage conservés. Montrer la configuration et le sous-groupe SPC, puis l’élément 7 PPAP qui garde l’UUID de V1 applicable à sa date de production.

La preuve SQL relie exactement la révision APQP, le contrôle PFMEA, la ligne et la publication Plan, les preuves MSA et d’étalonnage, le sous-groupe et la configuration SPC et la version PPAP soumise. L’assertion exige une correspondance unique. Les données sont fictives et la transaction est annulée.

**Parcours visuel de secours.** Ouvrir l’aperçu Command Center dans la copie de recette, puis la démonstration Plan M05.10. Les aperçus emploient des fixtures séparées et n’illustrent pas une session Auth réelle commune. Présenter le résultat SQL comme preuve de continuité des références.

~~~powershell
$copie=(Get-Content -LiteralPath (Join-Path $env:TEMP 'qnexus-013-overlay-path.txt') -Raw).Trim()
$node='C:\Users\HP\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
Push-Location -LiteralPath $copie
& $node node_modules/vite/bin/vite.js --config vite.command-center-preview.config.ts
Pop-Location
~~~

Ouvrir http://127.0.0.1:4184/espace. Utiliser le lancement M05.10 pour le Plan. Dans le terminal de la démo Plan, **S** affiche le poste, **O** coupe l’API simulée et **V** reconnecte sur V2. L’aperçu PPAP illustre les catégories et les portes d’arrêt. La preuve datée de l’élément 7 se démontre avec le SQL.

## Résultats et R07–R10

- **Nouveau test réussi.** PostgreSQL 17.12 jetable, 39 migrations, Plan et élément 7 avec les assertions de chaîne exacte et de révocation. Journal m067-integration.log dans le dossier du harnais PostgreSQL temporaire.
- **Contrôle Edge réussi.** L’aperçu Command Center ouvre APQP, AMDEC, MSA, SPC, PPAP et Digital Thread sans requête externe. Le Plan utilise sa démo M05.10 séparée. Journal m067-demo-smoke.log dans le dossier de la copie de recette.
- **Acquis de M06.6B réutilisés.** Lint, TypeScript, builds Vite et 130 tests Vitest. Les 238 fichiers du frontend et ses configurations correspondent à la copie validée. Les résultats Cloud et Android sont suivis séparément.

| Scénario | Préparer avec Aya | Résultat ou blocage |
| --- | --- | --- |
| R07 · Rappel et cache | Charger V1 en contexte autorisé, couper, acquitter, rouvrir. Changer de compte, projet et poste. | Edge déjà validé avec API simulée. Sur Android, relever heure, rappel unique, avis de fraîcheur et absence de fuite. |
| R08 · Démarrage privé à froid | Arrêter l’application après téléchargement, couper avant relance et comparer session valide, expirée, autre compte et déconnexion. | L’enveloppe publique démarre selon la recette Mobile antérieure. L’espace privé exige la revalidation réseau. Le résultat attendu en mode privé reste bloqué. |
| R09 · Reconnexion et révocation | Partir sur V1 hors ligne, publier V2 dans une autre session, interrompre puis reprendre. Tester retrait du poste et révocation. | SQL et Edge simulé vérifient l’historique et la mise à jour. Rejouer avec deux sessions réelles et sur Android. |
| R10 · Android FR/EN | Identifier APK, appareil et WebView. Jouer R06–R09 et noter l’état ouvert ou fermé de l’application. | Preuves historiques du socle sur émulateur. Parcours connecté, appareil physique et notifications en arrière-plan restent à vérifier. |

Pour rejouer le SQL, insérer les blocs M06.6B puis M06.7 immédiatement avant le dernier rollback de la suite Plan. Utiliser une base jetable déjà initialisée. [Suite Plan](M05_2_plan_surveillance_test.sql) · [Bloc M06.6B](M06_6B_element7_plan_test.sql) · [Bloc M06.7](M06_7_recette_integree.sql) · [Définitions R06–R10](M05_8A_recette_finale.md)

## Action immédiate

Malak lance l’aperçu et la démo Plan puis répète le fil AX-01 en **20 à 30 minutes**. Aya transmet le résultat R01–R06 et les versions vérifiées. Compter **15 à 30 minutes** pour rapprocher ces résultats. Si Aya confirme des sessions et un appareil utilisables, prévoir **60 à 90 minutes** pour les scénarios connectés R07–R10. Si la cible manque, conserver la démonstration locale et consigner les scénarios bloqués. Aucune publication n’est nécessaire pour la démonstration.
