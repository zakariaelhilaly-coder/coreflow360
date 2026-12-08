# M04.5 et M04.6 — PSW et FAI

**Responsable frontend** Malak. **Branche** `feature/apqp-ppap`.

Le `git fetch origin` a confirmé le même commit de base local et distant (`98551d4`). Les contrats additionnels de `origin/feature/amdec` portent sur l’AMDEC. Les propositions M03 et les migrations actives décrivent le workflow documentaire partagé, sans contrat de génération, d’identification ou de signature PSW ni contrat de préparation FAI.

| Exigence | Périmètre livré | Contrat serveur à valider |
| --- | --- | --- |
| PPAP-03 (M), TRA-04 et TRA-05, V0.5 §4.7 S06 et §6.4 | Préparation bilingue du PSW, identification issue du dossier lisible, notes de résultats et déclaration, références de preuves de la version PPAP explicitement consultée, circuit de validation et impression d’un brouillon. | Gabarit et champs approuvés, lien explicite vers la version PSW générée, génération transactionnelle, transition de vérification, approbation/signature, publication, lecture des traces et téléchargement authentifié. |
| PPAP-04 (S), TRA-01 et TRA-05, V0.5 §3.3 | Trois formulaires de préparation bilingues. La pièce provient du dossier. La révision, les résultats, moyens, écarts et références sont des saisies locales. | Applicabilité et révision EN9102 contractuelles, schéma versionné des trois formulaires, lecture/édition sous RLS et liens traçables vers les versions des sources. |

## Intégration proposée

- **PSW.** Identifier séparément la version exacte du dossier PPAP, le gabarit et le document PSW produit. Le serveur qualifie les résultats et contrôle les preuves applicables avant génération. Le service de vérification et d’approbation impose deux acteurs habilités distincts et lie les décisions à une version immuable. La lecture doit retourner les identités autorisées, dates, décisions et références de trace de la signature PSW. Les traces génériques du dossier PPAP ne permettent pas d’identifier une signature PSW. L’approbation interne et la décision du client restent deux objets distincts.
- **FAI.** Identifier le rapport, sa révision contractuelle, le périmètre et la révision exacte de la pièce. Lier les caractéristiques à leurs révisions APQP, conserver le résultat brut avec unité et tolérances, et relier le moyen à sa qualification MSA et à son étalonnage à la date du contrôle. Lier chaque preuve à sa version documentaire exacte et les écarts à des non-conformités autorisées. Valider les périmètres et l’intégrité des liens côté serveur.
- **Contrôles communs.** Vérifier l’appartenance et les droits dans le périmètre entreprise/site/projet à chaque lecture et mutation. Faire valider la répartition précise de `ppap:C/U/V`, la séparation des acteurs, les règles de rejet et le journal d’audit append-only. Réutiliser le téléchargement documentaire sécurisé après identification d’une version PSW autorisée.

Les saisies locales sont ouvertes aux droits `ppap:C` ou `ppap:U` et restent en mémoire pendant la consultation du même dossier et de la même version. Le changement de version ou la sortie du détail réinitialise le brouillon. Le choix du site de travail n’est pas utilisé comme preuve d’un site de fabrication. La couverture documentaire, les références FAI saisies et les notes de résultat ne déclenchent aucune décision de conformité.

## Recette locale

- **Réussi** · `npm.cmd test -- --run` (42 tests sur 5 fichiers, dont les 6 tests APQP), `npm.cmd run lint`, `npm.cmd run build` et `git diff --check`. Vite signale un bundle supérieur à 500 kB.
- **Réussi** · Chromium à 390, 768 et 1440 px sur l’aperçu isolé. PSW, aperçu imprimable, formulaires FAI 1 à 3, ajout local de lignes et passage en anglais contrôlés. L’aperçu n’a effectué aucune requête Supabase.
- **Réussi** · Impression A4 automatisée dans Chromium. Le PDF de recette contient les deux pages de brouillon, le marquage non officiel et les données du dossier. Les commandes et la navigation de l’application sont exclues.
- **Non exécuté** · Génération, signature et téléchargement d’un PSW officiel, dépôt d’un FAI, lecture authentifiée intermodules et recette RLS sur des comptes réels. Ces parcours dépendent des contrats et de la validation métier ci-dessus.
