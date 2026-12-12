# Revue visuelle Q-NEXUS V1.1

La branche feature/ui-ux-v11 part de c7d8a94. Cette première livraison couvre les tokens CSS, la navigation et le Command Center. La revue des interfaces internes aux six modules suit la validation de ce lot.

- La palette officielle est centralisée dans src/index.css. Les composants partagés l’appliquent aux surfaces, accents, alertes, focus, bordures et textes. Le nom et le logo existants sont conservés.
- Les six cartes utilisent les mêmes autorisations et routes que la navigation. Les KPI et l’avancement réutilisent les projections existantes. Un score est affiché lorsque les contrôles applicables sont mesurés. Aucun historique de tendance n’est ajouté.
- Le graphique SPC affiche jusqu’à 30 points confirmés de la configuration choisie, avec les limites déjà calculées par le serveur. Le tableau de bord utilise la RPC existante en lecture sur le projet autorisé. Les essais avec la session Opérateur Atlas ont confirmé des configurations avec zéro, un ou deux points. Le premier essai sur Android a révélé des identifiants PostgreSQL valides dont les bits de version ne respectent pas le format UUID RFC strict. Le validateur de présentation accepte ce format PostgreSQL, avec test de régression. Le backend, les migrations et les règles métier sont inchangés.
- Les activités sont tirées des objets datés de la projection autorisée. Elles ne représentent pas un audit exhaustif.

## Captures de revue

Les trois captures utilisent la fixture historique du Preview local. Elle sert uniquement à comparer la mise en page. Le graphique SPC affiche son état vide hors connexion, sans série fabriquée.

[Avant V1.0, bureau FR](screenshots/ui-v11/avant.png) · [Après V1.1, bureau FR](screenshots/ui-v11/apres.png) · [Après V1.1, 390 px EN](screenshots/ui-v11/apres-mobile.png)

Démarrage local avec npm run preview:command-center puis http://127.0.0.1:4184/espace. Le Preview Vercel de branche utilise le parcours normal et les permissions de recette.

## Contrôles

153 tests Vitest réussis en série, dont deux tests ciblés pour la nouvelle carte SPC. La première exécution parallèle a reproduit le délai intermittent du test de connexion déjà observé en V1.0. Le lint conserve les deux avertissements historiques du Plan. La vérification Chromium a confirmé six cartes, six indicateurs, le rendu FR/EN et l’absence de débordement à 390 px.

Validation visuelle attendue sur le Command Center avant extension du périmètre.

## Revue de la maquette validée

La deuxième itération reprend la composition approuvée. Navigation nuit avec sélection corail et silhouette d’atelier, barre supérieure menthe et turquoise, bannière photo locale et six cartes entièrement colorées. À 1366 px, la comparaison a conduit à remettre les commandes du header sur une seule ligne et à resserrer KPI et cartes. À 390 px, la recherche passe en icône avec son libellé accessible.

Le visuel de fabrication est une image générée pour Q-NEXUS, stockée en WebP dans le dépôt, environ 65 Ko. Le diagramme d’avancement calcule la part de contrôles conformes parmi les contrôles mesurés. Le nombre de conformes et d’écarts est affiché. Les contrôles absents ou inapplicables ne sont pas comptés. Dans Atlas, les captures montrent 22 contrôles conformes sur 27 mesurés. Les courbes de tendance de la maquette ne sont pas renseignées faute d’historique vérifié.

Les prises de vue utilisent le build Web et la même vraie session Qualité sur q-nexus-test avant et après. Les six cartes étaient accessibles et la configuration SPC sélectionnée contenait une mesure confirmée réelle de recette. Le graphique affiche les limites même avec cette unique mesure. L’alias de connexion de la version précédente est remplacé par le libellé de rôle dans les captures publiées.

| Vue | Avant b6c0761 | Après |
| --- | --- | --- |
| 1920 × 1080 FR | [Capture](screenshots/ui-v11-maquette/avant-1920.png) | [Capture](screenshots/ui-v11-maquette/apres-1920.png) |
| 1366 × 768 FR | [Capture](screenshots/ui-v11-maquette/avant-1366.png) | [Capture](screenshots/ui-v11-maquette/apres-1366.png) |
| 390 px EN | [Capture](screenshots/ui-v11-maquette/avant-390.png) | [Capture](screenshots/ui-v11-maquette/apres-390.png) |

La validation concerne le shell, les composants partagés et le Command Center. Les écrans métier conservent leurs parcours et attendent la validation de ce premier périmètre avant une refonte spécifique.
