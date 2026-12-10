# M06.3A — Profils d’exigences client PPAP

10 décembre 2026 · Branche `feature/ppap` · Suite de [M06.2](M06_2_creation_ppap.md) · [PR nº 13](https://github.com/zakariaelhilaly-coder/coreflow360/pull/13)

## Exigences

PPAP-02 (M), CDC p. 5 et conception V0.5 pp. 16, 24 et 37. Choisir un niveau de 1 à 5 et appliquer les exigences spécifiques du client. La séquence S06 demande de distinguer les preuves disponibles, manquantes et non applicables et de conserver leurs versions documentaires exactes. La migration PPAP `20261213000300` suit la création M06.2 et les numéros relevés dans les branches distantes.

## Parcours

- Dans **Profils client**, sélectionner le projet et le niveau. Saisir la référence de la source contractuelle et une décision explicite pour chacune des 18 catégories. Les décisions disponibles sont « preuve à soumettre », « preuve à conserver » et « non applicable ». Toute décision N/A exige une justification. Un champ peut préciser le document ou l’exigence attendu.
- Publier une version ou consulter une version historique. La création d’une nouvelle version part du dernier profil publié et requiert une nouvelle saisie de la référence contractuelle. Le serveur refuse une publication concurrente fondée sur une version périmée.
- Dans **Niveaux et exigences** du dossier, sélectionner et associer une version exacte du profil du même projet, client et niveau. L’association est définitive pour cette version documentaire. Le serveur retourne les preuves recevables sur le total attendu et identifie chaque catégorie manquante. Un dossier incomplet reste en brouillon. La transition réussie ouvre la vérification interne, distincte d’une soumission au client.
- La publication d’un profil successeur conserve les exigences, justifications, preuves liées et complétude des dossiers antérieurs. Les dossiers historiques de l’ancien socle restent lisibles. Leur mise en conformité relève d’un chantier distinct si elle est demandée.

## Contrat et décisions à valider

| Sujet | Choix de ce lot |
| --- | --- |
| Périmètre | Profils rattachés au projet pour respecter l’entreprise, le site et le projet. Le libellé client provient du projet et est figé dans le profil. Le partage d’un même profil entre plusieurs projets du même client reste à arbitrer. |
| Droits | Lecture sous `ppap:R`. Publication, association et passage à la vérification sous `ppap:U`. Session et appartenance active revérifiées à chaque action. Les tables privées ont la RLS active et les écritures directes restent fermées. |
| Complétude documentaire | Une preuve approuvée ou publiée, liée précisément et issue du même projet, satisfait chaque catégorie « à soumettre » ou « à conserver ». Les références au dossier lui-même sont exclues. Les N/A justifiés ne comptent pas dans le total attendu. Confirmer avec l’équipe le cas d’un profil dont les 18 catégories sont N/A et les critères de recevabilité détaillés par catégorie. |
| Règles métier | Les décisions d’applicabilité proviennent du contrat client. Le logiciel rapproche les catégories et preuves documentaires versionnées. L’évaluation du contenu des exigences libres relève de la vérification interne. |
| Historique | Profil publié et association figés. Les protections M06.2 et les déclencheurs existants restent actifs. Les changements de profil sur une future révision du dossier restent à définir dans le workflow PPAP. |

L’assemblage et l’ajout des preuves, le raccordement exact à la version publiée du Plan, le PSW, le FAI et la recette Auth/PostgREST Cloud restent hors de ce lot. Les preuves déjà liées par le socle restent utilisables.

## Vérifications locales

- PostgreSQL 17.12 jetable, catalogues Auth et Storage de test. 30 migrations et 7 suites réussies, dont création M06.2, profils M06.3A, les suites MSA et sa clôture, SPC, AMDEC et son workflow. Les scénarios PPAP vérifient les cinq niveaux et les 18 catégories, les décisions N/A, les droits et l’isolation, les motifs et preuves versionnées, le blocage puis la soumission, le rejeu et l’historique.
- La recette SQL vérifie le vrai garde de transition et utilise des références approuvées de la graine. Les tests de l’interface emploient le service simulé pour vérifier les parcours FR/EN, la sélection historique et le blocage de l’action lors d’un dossier incomplet.
- Vitest : 69 tests dans 13 fichiers, dont 27 tests de l’espace PPAP. Oxlint, compilation TypeScript, builds Vite de production et de prévisualisation PPAP, et `git diff --check` réussis. La compilation a abouti avec un seul vérificateur TypeScript après un manque de mémoire lors des premiers essais. Vite signale des bundles de plus de 500 kB et une limite concernant la directive du compilateur React.
- Le worktree Plan reste à `9ad6ac363bfd224ff6ddcfa32336ec3e452f763c`. Aucune migration ni vérification Auth/PostgREST n’a été lancée sur Supabase distant.
