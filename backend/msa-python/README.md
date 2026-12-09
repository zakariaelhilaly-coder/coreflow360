# Moteur statistique MSA

Python 3.12. Créer un environnement virtuel, puis installer les versions verrouillées.

```powershell
python -m venv .venv
.venv/Scripts/python -m pip install -r backend/msa-python/requirements.txt
.venv/Scripts/python -B -m unittest discover -s backend/msa-python -v
.venv/Scripts/python -B backend/msa-python/demo.py
```

Définir `MSA_ENGINE_TOKEN` pour le processus avant de lancer `server.py`. Le service écoute sur `127.0.0.1:8181`. Pour un service partagé, utiliser une machine d’équipe et un proxy TLS géré qui transmet uniquement cette route au processus local. Configurer un token aléatoire hors Git, limiter les requêtes simultanées au proxy et garder les valeurs industrielles hors des journaux. L’Edge Function Supabase prend exclusivement la requête statistique normalisée de la base et demande une URL HTTPS et un token dans ses secrets serveur. Le code 503 est attendu en l’absence de ce service.

| Route | Corps et réponse |
|---|---|
| GET /health | Version du moteur |
| POST /v1/analyze | JSON et Authorization Bearer. Réponse `engine` et `result`. Code 422 avec identifiant de validation pour un plan refusé. |

Pour `anova` et `moyenne_etendue`, fournir un tableau `rows` avec `part`, `operator`, `trial`, `value`, et facultativement la **largeur** de tolérance `tolerance`. L’ANOVA exige un plan croisé équilibré avec un minimum de deux pièces, deux opérateurs et deux répétitions. Le modèle conserve l’interaction par défaut. `interactionAlpha` autorise le regroupement explicite de l’interaction non significative dans l’erreur résiduelle. Les composantes négatives sont tronquées à zéro et signalées. La méthode moyenne–étendue utilise les valeurs ordinaires d₂ de la loi normale et n’estime pas l’interaction. Elle peut différer des implémentations employant d₂* ou des tables de facteurs spécifiques.

La contribution est calculée sur les **variances**. La variation d’étude compare les **écarts-types**. Le pourcentage de tolérance vaut six écarts-types divisés par la largeur de tolérance. Une variance ou une tolérance indisponible peut conduire à une sortie indéterminée. Les mesures et la tolérance emploient la même unité. Le ndc utilise le plancher de 1,41 fois le rapport entre les écarts-types pièce et Gage, avec un minimum de 1 lorsque le rapport existe.

Pour `kappa`, remplacer `value` par une catégorie `result`. La `reference` par pièce est facultative et doit être cohérente. Avec une référence présente, `positive` identifie la classe positive. Les accords par paire sont calculés selon Cohen. Le calcul de Fleiss agrège par couple pièce–essai et conserve la dépendance des répétitions dans les données. Le coefficient est descriptif. Les matrices de confusion sont fournies dans le même ordre que leurs étiquettes.

Pour `biais`, fournir `values` et une `reference` constante, avec un intervalle Student sur le biais moyen si la variance est estimable. Pour `linearite`, fournir `rows` de couples `reference` et `value` couvrant au moins trois niveaux. La régression du biais et son intervalle supposent notamment l’indépendance et une variance résiduelle homogène. Pour `stabilite`, fournir `values` en ordre temporel. Les limites individuelles descriptives emploient l’étendue mobile. L’API connectée stocke également les trois analyses complémentaires avec leur ordre et leur référence. La [procédure Quick Tunnel](../../docs/msa-quick-tunnel.md) décrit la recette temporaire avec des études fictives.

## Comparaisons externes

- ANOVA publiée Minitab, conversion des carrés moyens du tableau regroupé. R&R variance 0,09143, contribution 7,76 %, variation d’étude 27,86 %, tolérance 22,68 %, ndc 4. Le jeu fictif brut distinct est également testé contre les sommes de carrés OLS de statsmodels. [Exemple Minitab](https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/measurement-system-analysis/how-to/gage-study/crossed-gage-r-r-study/before-you-start/example/)
- Accord de Fleiss sur la matrice publiée de 10 sujets, 14 évaluateurs et 5 catégories, environ 0,210. [Exemple chiffré Fleiss](https://www.theochem.ru.nl/~pwormer/Knowino/knowino.org/wiki/Fleiss%27_kappa.html)

Les résultats sont des statistiques descriptives. Une décision reste signée selon le workflow et associe une règle, une version et une référence approuvées par l’équipe.
