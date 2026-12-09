# Coordination Plan, APQP et Quality Intelligence

La branche `feature/quality-intelligence` est issue de `develop@54e935b`. Le contrat MSA–Plan–SPC est intégré (PR #9). La PR #3 reste la référence pour M05.8B et la PR #8 pour APQP. La recette 010 a chargé leurs candidats uniquement dans PostgreSQL local.

| Ordre réservé | Migration | Responsable de la reprise |
| --- | --- | --- |
| 1 | `20261210000400` contrat | Intégrée dans develop |
| 2 | `20261210000500` Plan | Malak, M05.8B |
| 3 | `20261211000100` APQP | PR #8, recette connectée après Plan |
| 4 | `20261212000100` intelligence | PR 010, revue et recette connectée après confirmation de l’ordre |

Le fil numérique réutilise `source_controle`, les clés de version et la lecture Plan `plan_surveillance_lire` lorsqu’elle est disponible. Ne pas élargir ses droits pour l’intelligence. La vérification du domaine SPC réutilise le résolveur du snapshot Plan publié et préserve le cas historique sans journal. Le fil PPAP consomme uniquement des preuves documentaires accessibles et versionnées.

Pour M05.8B, reprendre les scénarios R01–R06 de M05.8A et publier le candidat Plan avec le numéro réservé. Après coordination, reprendre le [précontrôle 009.5](mission-009-5-msa-plan.md), puis les recettes Auth/PostgREST Plan et APQP avant celle de l’intelligence. Signaler toute évolution de la forme des sources, versions, statuts ou lignes du Plan avant intégration. La PR 010 n’écrit sur aucun module métier.

## Mission 011 — Intégration du Plan dans le Command Center

La PR 011 est empilée sur la PR #10. Le registre de navigation réserve la destination Plan, qui reste invisible en l’absence du module. Dans le candidat combiné, l’activation reprend la route privée /espace/plan, le droit plan:R et le composant ControlPlanWorkspace chargé à la demande avec son contexte et son acteur. Utiliser le paramètre planEnabled de allowedPages seulement quand la route et le composant sont raccordés. Reprendre aussi les droits site modèles et comptes d’APQP après la PR #8.

Après M05.8B, préserver les routes et le nouveau WorkspaceShell lors de la synchro. Rejouer la navigation Plan FR/EN avec RPC indisponible, le refus sans plan:R et les scénarios d’accès Plan du rapport M05.8A. Confirmer séparément la recette Cloud. Les validations 011 sont locales et les versions de migration restent inchangées.
