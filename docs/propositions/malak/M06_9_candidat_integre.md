# M06.9 · Candidat intégré et finitions PPAP

Le [candidat GitHub](https://github.com/zakariaelhilaly-coder/coreflow360/tree/integration/mission-013) a été publié au commit `f9a3972c0d03530dcb518203f52848d8251d736a`. La référence distante et le suivi local ont été vérifiés. Le lot PPAP ci-dessous prolonge ce candidat dans le worktree local d’intégration. Les worktrees PPAP et Plan ont été préservés.

## PPAP

| Sujet | Résultat local | Décision restante avec Aya |
| --- | --- | --- |
| Responsable PPAP et élément 7 | L’ajout exige le mandat explicite du dossier ainsi que les autorisations actives. La recette vérifie le refus après retrait du mandat et la conservation de la preuve figée. L’interface retire les options périmées si le mandat disparaît, si le Plan devient invisible ou si le serveur refuse l’accès. Le lien conserve l’UUID publié applicable à la date de production, y compris dans la recette Safe Launch avec profil exact. | Désigner l’autorité existante qui peut émettre et révoquer le mandat. Définir comment documenter la désignation, la portée projet et dossier et son motif. Le droit `ppap:U` ne constitue pas un mandat. |
| PSW et élément 18 | Les transitions internes séparent les acteurs et conservent les versions exactes. L’élément 18 reste bloquant lorsque la signature est exigée. | Confirmer l’autorité qui mandate le signataire fournisseur, le format de signature accepté par le client, la preuve de vérification de la pièce et l’étape où son UUID exact est associé à l’élément 18 avant l’envoi. |
| Décision client | La migration locale `20261213000900` borne la décision à `approved`, `interim_approval` et `rejected` et exige un motif de rejet. L’absence de décision représente l’attente. La relation existante conserve le destinataire, le projet et la version exacte de soumission. Toute insertion reste bloquée. | Confirmer l’autorité qui mandate le représentant client, la portée et la révocation par soumission, le canal de décision et les champs contractuels d’approbation intérimaire pour restrictions, quantité ou délai et actions restantes. |

Références de décision et preuves historiques. [Coordination Aya](M013_decisions_coordination_aya.md) · [Élément 7](M06_6B_element7_plan.md) · [PSW](M06_4_psw_officiel.md) · [Partage client](M06_5B_partage_client.md)

## Validation

- Vitest PPAP, **43/43**, dont trois régressions avec réponses RPC simulées et le parcours de sélection de l’élément 7 en FR/EN.
- PostgreSQL **17.12 jetable**, **40 migrations**, données de recette et **4 suites réussies**. La suite composée Plan + M06.6B + M06.7 vérifie la chaîne des six Core Tools, les références exactes, Safe Launch et la révocation. Les trois autres suites vérifient le PSW, le partage client et les nouveaux codes. Ces derniers sont exercés sur une table temporaire qui reprend les contraintes. Le test vérifie séparément le refus sur la vraie table. Au premier passage, le nouveau test attendait le mauvais SQLSTATE pour le déclencheur existant. L’assertion corrigée attend `23514` et `ppap_client_mandate_pending`.
- TypeScript, lint, build Vite de production et `git diff --check` réussis. Le lint conserve deux avertissements dans le Plan. Le build signale la taille du paquet ExcelJS et une directive d’une dépendance.
- Aya indique que les 29 migrations Cloud du lot Plan sont vérifiées et que R01–R06 attendent des sessions dédiées. Les essais Auth/PostgREST réels, l’APK et l’appareil physique restent à exécuter. Les tests SQL utilisent des catalogues Auth et Storage minimaux sur la base jetable.

## Soutenance et R07–R10

Sur Atlas **DÉMO FICTIVE**, suivre l’axe AX-01 et la révision CC-01 depuis APQP, puis le contrôle PFMEA de diamètre, la publication Plan V1 au poste TOUR-1, la qualification et l’étalonnage de MIC-01, le sous-groupe SPC et l’élément 7 PPAP aligné sur la version V1 applicable à la date de production. Montrer la V2 et vérifier que l’UUID déjà figé dans le PPAP reste celui de V1. Utiliser les aperçus visuels M06.8 et la preuve de jointure SQL de M06.7 pour relier ces étapes.

| Scénario | Démonstration locale et essai restant |
| --- | --- |
| R07 | Afficher V1 au poste, couper la connexion et vérifier un seul rappel ainsi que la fraîcheur et l’isolation du cache. Réutiliser la preuve Edge avec API simulée, puis rejouer sur Android. |
| R08 | Relancer hors réseau après chargement, avec session valide, expirée et autre compte. Le démarrage privé reste soumis à la revalidation de session. |
| R09 | Rester sur V1 hors ligne, publier V2 sous une deuxième session, reconnecter et vérifier la mise à jour ainsi que le retrait du poste et des droits. Les résultats SQL et Edge simulé existent. Rejouer avec deux sessions dédiées. |
| R10 | Consigner version de l’APK, appareil, WebView, langue et état de l’application. Exécuter les cas mobiles avec de vraies sessions et relever les rappels en arrière-plan séparément. |

Malak peut répéter la démo locale en **20 à 30 min**. Prévoir **60 à 90 min** de recette connectée après la disponibilité des deux sessions dédiées et de l’appareil. Les circuits officiels PPAP dépendent des décisions ci-dessus. Les commandes de lancement et les critères détaillés sont dans les rapports précédents. [Démonstration intégrée](M06_7_recette_finale_integree.md) · [Recette Plan](M05_8A_recette_finale.md)
