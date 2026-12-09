# Mission 009.4 — Contrat MSA–Plan et activation SPC

Base `develop@b1ffa58`. Contrat du candidat de Malak `feature/control-plan@91c4bb7` (PR #3).

```sql
coreflow_private.msa_qualification_plan(
  p_instrument uuid, p_projet uuid, p_revision uuid,
  p_methode text, p_domaine text, p_date timestamptz
) returns jsonb
```

Le point d’entrée conserve le JSON MSA existant avec le contexte demandé et les références de preuve. Les signatures publiques MSA et internes SPC sont conservées. Les trois entrées utilisent le même résolveur. Le chemin Plan exige une session active, la lecture Plan et un instrument du site avec une révision approuvée ou publiée du projet. Les RPC Plan conservent leurs contrôles U/V pour la qualification explicite et les décisions. La lecture atelier utilise le droit Plan R. Aucun droit MSA R n’est ajouté et les rôles API ne peuvent exécuter les entrées privées. Les motifs et restrictions restent ceux du MSA, y compris les décisions conditionnelles.

## Raccordement destiné à Malak

1. Appliquer les migrations existantes de `develop`, puis `20261210000400_msa_plan_contract.sql`. Appliquer ensuite le candidat M05.7 devenu migration selon la numérotation coordonnée. Le contrat peut être installé avant le Plan.
2. Conserver l’appel dynamique de `coreflow_private.plan_qualification` à la signature ci-dessus. Transmettre méthode et domaine normalisés, date d’évaluation, instrument réel et révision exacte. Comparer le contexte retourné comme dans M05.7. Conserver le refus pour une qualification conditionnelle.
3. Pour un sous-groupe, le trigger Plan peut lire `coreflow_private.plan_domaine_msa_applicable(p_ligne uuid, p_date timestamptz) returns text` depuis sa fonction privée. Cet accesseur retourne le domaine normalisé de l’unique ligne source du snapshot publié et applicable. Il retourne NULL pour un document historique sans journal de publication. Une publication suivie avec un domaine absent ou ambigu provoque `23514`. L’activation SPC utilise déjà cet accesseur, puis refuse un domaine différent en `23514`.
4. Garder les preuves et versions existantes. La migration ne met à jour aucune ligne métier.

## Recette

PostgreSQL local jetable 17.12. Appliquer les migrations de la branche, le seed fictif et le SQL M05.7. Exécuter `supabase/tests/database/mission_009_4_msa_plan.sql`. La suite Plan de Malak avec son double doit être jouée avant l’installation du vrai contrat. La nouvelle suite utilise le vrai résolveur et le candidat Plan.

Résultats locaux : suite M05.7 avec double, contrat réel, suites MSA 007 et clôture, et SPC 008 réussies. Le contrat réel couvre lecture Plan sans MSA R, U/V conservés, isolation, session révoquée, dates, conditionnel, publication historique et domaines absent, différent ou ambigu. Auth/PostgREST sur la cible de recette reste à coordonner.
