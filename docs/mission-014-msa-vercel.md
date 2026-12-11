# Mission 014 — Moteur MSA sur Vercel Functions

Base `10dcc8c`, branche `feature/msa-vercel-engine`. La fonction réutilise le gestionnaire HTTP et le moteur Python existants. Aucun changement métier dans `msa.py`, aucun changement au serveur local ni à la fonction Supabase `analyser-msa`.

## Contrat et protection

Les réécritures explicites `GET /health` et `POST /v1/analyze` précèdent la règle SPA. La seconde correspond au chemin construit par Edge. L’accès direct à la fonction Vercel passe par les mêmes contrôles. La requête conserve le JSON, le Bearer côté serveur et la limite du moteur de 2 000 000 d’octets. Le cache est désactivé et le moteur ne journalise ni les mesures ni les identifiants d’accès. Une configuration sans token d’au moins 32 caractères refuse l’analyse. La limite de quatre analyses concurrentes s’applique à chaque processus, en complément des contrôles de la plateforme.

## Hobby et preuves locales

| Contrôle | Résultat |
| --- | --- |
| Runtime | Vercel Python 3.12. Hobby est réservé à l’usage personnel non commercial, à vérifier avant utilisation hors recette académique. |
| Dépendances | Les 10 roues Linux x86-64 Python 3.12 du verrou ont été téléchargées et leurs SHA-256 PyPI contrôlés. NumPy 2.3.5, SciPy 1.16.3 et Statsmodels 0.14.6 ont des roues compatibles. Les dépendances totalisent 256,4 Mo décompressés pour une limite Python de 500 Mo. Ce chiffre exclut la couche Vercel et ne constitue pas une mesure du bundle effectivement déployé. |
| Mémoire et durée | La documentation Hobby indique jusqu’à 2 Go et 1 vCPU avec Fluid Compute. Le maximum de la plateforme dépend de Fluid Compute. La fonction est configurée à 15 s et Edge abandonne sa requête après 15 s, réseau inclus. |
| Statistiques et HTTP | 11 tests Python réussis. Résultat JSON identique au moteur de référence pour les six méthodes via le chemin Edge et les alias de la fonction. Les contrôles scientifiques existants et `compare_malak.py` réussissent. Tests de refus Bearer, mauvais type, taille excessive, plan invalide et surcharge réussis. |
| Latence | Sur Windows local, premier appel après création d’un nouveau processus Python : 23,90 s, 19,25 s et 20,90 s. Trente appels chauds : médiane 14,0 ms, maximum 61,9 ms. Le démarrage local dépasse le budget Edge. La latence froide Hobby reste à mesurer avant toute bascule. |

[Runtime Python](https://vercel.com/docs/functions/runtimes/python) · [Limites des fonctions](https://vercel.com/docs/functions/limitations) · [Vercel Hobby](https://vercel.com/docs/plans/hobby)

Le lint et le build TypeScript/Vite réussissent avec les avertissements connus. Le premier passage Vitest parallèle a produit deux échecs de temporisation dans App.test.tsx. Le rejeu ciblé donne 21/21 à la fois sur le candidat 10dcc8c et sur cette branche. La suite complète avec deux workers réussit, 133/133. Les fichiers React, le serveur Python local et les fichiers Supabase sont inchangés.

## Preview isolé et validation Edge

1. Créer ou utiliser uniquement le déploiement **Preview** de `feature/msa-vercel-engine` sur le projet Vercel `q-nexus-recette`. Vérifier son SHA dans Vercel et ne pas promouvoir l’alias Production. Définir `MSA_ENGINE_TOKEN` avec un token aléatoire propre à cette branche, dans le périmètre Preview uniquement. Ne pas utiliser le préfixe `VITE_`.
2. Vérifier que l’origine Preview sera joignable par Edge et que sa protection Vercel ne bloque pas le Bearer du moteur. Garder les protections du projet existant. Si un Preview protégé exige un mécanisme supplémentaire, suspendre la validation Edge jusqu’à décision sur le canal autorisé. Vérifier la route applicative et un asset statique en plus des routes moteur.
3. Depuis PowerShell local, lancer la commande suivante avec l’origine exacte du Preview. Le jeton se saisit en mode masqué. Le script mesure le premier appel suivi de cinq appels chauds, vérifie la santé et le refus sans Bearer. Lancer la mesure froide sur une instance dont le démarrage est attesté par Vercel, puis comparer au budget Edge de 15 s. Un premier appel seul ne prouve pas une instance froide.

```powershell
Set-Location -LiteralPath 'D:\Q-NEXUS-msa-vercel'
& 'D:\Q-NEXUS-runtime-013\python-env\Scripts\python.exe' -B .\scripts\check-msa-vercel-preview.py 'https://<origine-preview-exacte>.vercel.app'
```

4. Après autorisation distincte, sauvegarder la configuration moteur courante de `q-nexus-test` dans le gestionnaire de secrets, puis utiliser l’origine Preview et le même token dans `MSA_ENGINE_URL` et `MSA_ENGINE_TOKEN`. Lancer un recalcul via une vraie session Qualité sur une étude fictive Atlas analysable. Vérifier le retour `engine` et `result`, la persistance officielle de l’analyse et le maintien des refus. Réutiliser le mode `-MsaStudy` de `check-0132-sessions.ps1` dans le worktree de recette. Restaurer la configuration précédente en cas d’échec.

## Preuves du Preview 1054093 et passage protégé

Mesures communiquées pour le Preview validé au commit `1054093`. Santé HTTP 200. Analyse sans Bearer HTTP 401. JSON invalide avec Bearer HTTP 422. Biais de 0,1 HTTP 200. Démarrage à froid attesté à 3,339 s. Les quatre appels suivants ont pris 0,250247 s, 0,241328 s, 0,359501 s et 0,257596 s. Ces cinq mesures sont inférieures au délai Edge de 15 s.

Pour un Preview protégé, utiliser deux paramètres serveur dans le périmètre de recette, uniquement après validation et autorisation :

- `MSA_VERCEL_PREVIEW_ORIGIN` contient l’origine HTTPS exacte du déploiement Preview MSA, vérifiée dans le projet Vercel `q-nexus-recette` au SHA attendu. Utiliser l’URL du déploiement, sans chemin, paramètre ni port personnalisé. Ne pas utiliser un domaine Production ou un alias de branche mutable.
- `MSA_VERCEL_BYPASS_SECRET` est facultatif. Le fournir dans le gestionnaire de secrets serveur, sans l’inscrire dans une URL, un fichier ou une trace. [Automation Bypass Vercel](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)

La fonction Edge ajoute le header uniquement lorsque l’origine finale du moteur correspond exactement à l’origine autorisée et au format d’un Preview `q-nexus-recette-*.vercel.app`. Toute redirection est refusée par le transport. Le tunnel historique conserve son filtre d’études et le Bearer, sans recevoir le header Vercel. Le JWT utilisateur et les données de l’étude restent soumis aux RPC existantes, dont la vérification de révision à l’enregistrement.

```powershell
node --experimental-vm-modules --test supabase/functions/analyser-msa/index.test.mjs
```

Résultat local : 12/12. Le module réel est exécuté avec Auth, RPC et transport simulés. Les tests couvrent l’origine exacte, l’autre Preview, Production, le domaine ressemblant, le port différent, le paramétrage absent ou invalide, le tunnel, HTTP, les identifiants URL, le rejet de redirection, les refus JWT/RLS simulés et le conflit de révision. La validation Auth → Edge déployée → Preview protégé reste à faire sur étude fictive après autorisation.

## Mise en service de la v8 sur q-nexus-test

Aya a confirmé la v8 au commit `eb38544`. Le statut GitHub Vercel est vert. Sur le Preview exact, la route HTTPS /health renvoie 302 sans accès Automation Bypass.

1. Avant toute écriture, conserver les valeurs précédentes des quatre paramètres dans le coffre local et relever ceux qui sont absents. Relever les empreintes Supabase pour vérifier un éventuel retour arrière.
2. Sur le Preview exact, vérifier la santé avec le header Automation Bypass, le refus sans Bearer et un calcul fictif avec le token existant. Refuser les redirections.
3. Sous Edge Functions → Secrets du seul projet `vhctztszenvqumicitxm`, définir MSA_ENGINE_URL et MSA_VERCEL_PREVIEW_ORIGIN sur https://q-nexus-recette-edijkqcu0-zakariaelhilaly-coders-projects.vercel.app. Fournir MSA_ENGINE_TOKEN et MSA_VERCEL_BYPASS_SECRET via les champs sécurisés. Conserver les autres paramètres, dont l’allowlist du tunnel.
4. Appeler la v8 comme Qualité sur une étude fictive Atlas analysable. Relire l’étude et comparer l’analyse persistée à la réponse Python. Vérifier aussi le refus sans JWT et le refus d’un acteur authentifié hors périmètre.
5. En cas d’échec, restaurer les valeurs depuis le coffre, retirer uniquement les paramètres précédemment absents et comparer les empreintes.

Rerun local Edge : 12/12. Budget de 15 000 ms et refus des redirections au niveau transport. Disponibilité derrière le bypass, persistance réelle et expiration effective d’un appel lent restent à vérifier.

Bascule suspendue : une valeur de la configuration précédente est indisponible dans le coffre local. Aucun secret Cloud modifié. La recette réelle est en attente d’un retour arrière reproductible.

## Activation indépendante et retour arrière

Cette procédure remplace la bascule décrite plus haut. Conserver les paramètres historiques. Configurer MSA_VERCEL_PREVIEW_ORIGIN (origine exacte), MSA_VERCEL_ENGINE_TOKEN (Bearer indépendant), MSA_VERCEL_BYPASS_SECRET et MSA_VERCEL_STUDY_ID (UUID de l'étude fictive Atlas). Sur q-nexus-test uniquement, définir MSA_VERCEL_ENABLED=true après vérification du Preview et de l'étude. Définir MSA_VERCEL_ENABLED=false pour revenir au moteur historique. Une erreur Vercel termine la requête sans nouvel appel moteur ni écriture du résultat.

Tests Edge locaux : 14/14. Les contrôles incluent la séparation des jetons, la portée par étude et l'absence de repli après timeout.

## Preuves de la bascule Atlas

- Le connecteur Supabase confirme analyser-msa v9 ACTIVE, avec JWT obligatoire, sur vhctztszenvqumicitxm. Le code déployé est celui de fc128d0.
- Le Preview exact répond HTTP 200 sur /health via Vercel CLI authentifiée.
- Avec les identités privées du coffre DPAPI, check-014-atlas.ps1 a confirmé l’étude Atlas autorisée, la session Qualité, la méthode biais et la révision 3. Le mode par défaut est en lecture.
- Depuis un PowerShell local, utiliser scripts/enable-014-atlas.ps1. Ce lanceur accepte des SecureString ou propose une saisie masquée. Il vérifie le Preview avant l’écriture, configure uniquement les paramètres indépendants sur q-nexus-test, contrôle les refus et la persistance, puis désactive Vercel en cas d’échec. Les valeurs passent par un canal Windows en mémoire limité au compte courant. La CLI réutilise sa session locale. Le bypass existant est lu dans le coffre DPAPI.

### État de la recette

Le bypass existant a été vérifié sur le Preview exact, puis sauvegardé dans le coffre DPAPI local. L’origine, le bypass et l’étude Atlas autorisée ont été configurés sur q-nexus-test avec MSA_VERCEL_ENABLED=false. La v9 renvoie 401 sans JWT et 403 à la session Auth réelle Opérateur. La session Qualité a lu l’entrée biais à la révision 3. Les paramètres historiques sont exclus des écritures.

Le token moteur est sensible et l’API Vercel ne le rend pas lisible après création. Depuis le terminal Windows qui détient le token :

```powershell
& 'D:\Q-NEXUS-msa-vercel\scripts\enable-014-atlas.ps1'
```

Pour un token déjà présent en SecureString, utiliser -EngineToken $b. Le calcul distant et sa relecture nécessitent cette saisie locale. Le timeout a été simulé en local.

### Recette Cloud Atlas réussie

Le 11 décembre 2026 à 23:53:37 (Casablanca), la session Qualité a exécuté l’analyse biais Atlas de révision 3 sur q-nexus-test via analyser-msa v9 et le Preview Vercel protégé. Aya a confirmé HTTP 200, le refus sans JWT et le refus Opérateur. Une lecture indépendante de PostgreSQL confirme le biais persisté de 0,02, la méthode biais, le moteur q-nexus-msa/1.0.0 et l’événement d’audit de la même révision. Le correctif 55bedc9 envoie un objet JSON vide pour vérifier le refus de validation 422. Les paramètres moteur historiques ont été préservés. Le budget de 15 s reste couvert par le scénario de timeout simulé.
