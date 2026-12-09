# Mission 008 — SPC Intelligent

Base SPC `b21347e`. Clôture MSA sur `ec9051b`, avec propositions de Malak lues à `807d3ec`. Les branches Plan, AMDEC et APQP-PPAP ont été comparées à `049ed1b`, `0c76c52` et `7460e27`. Les migrations SPC reprennent les entités du socle et ses triggers de révision, de contexte, de qualification et d’outbox.

## Recette du CDC et de la conception V0.5

| Exigence | Priorité | Parcours livré | Recette et écart |
|---|---|---|---|
| SPC-01, PDS-04, MSA-05, S03 | M | Saisie atelier, sélection plan/OF et confirmation de l’instrument, import d’un sous-groupe CSV/XLSX, contrôles serveur de contexte et Smart Gate | SQL local sur opérateur, refus, preuve conservée et appartenances. Instrument USB/BLE et navigateur authentifié réel à recetter. |
| SPC-02, S04 | M | Sept cartes, phase I, configuration figée en phase II, limites ponctuelles pour p/u, carte de dispersion des variables | Oracle Python et Vitest. Les limites normalisées de la phase I sont établies par défaut, sans procédure de purge de causes spéciales. |
| SPC-03, S04 | M | Quatre règles Western Electric et huit Nelson, fenêtre et version traçables | Vitest et scénario de décalage Chrome. Règles de zones appliquées aux séries principales variables. |
| SPC-04, S04 | M | Alerte, accusé, réaction, validation distincte, clôture, outbox dans la même transaction | Tests SQL locaux. Routage push/e-mail, délais réels, escalade et délivrabilité à recetter avec la configuration d’équipe. |
| SPC-05 | M | Cp/Cpk/Pp/Ppk, normalité asymptotique et histogramme | Jeux déterministes. Indices descriptifs en présence de signaux ou de non-normalité. |
| SPC-06 | S | Annotations outil, lot, réglage, corrections motivées, historique en ajout seul | Tests SQL locaux de correction et relecture. |
| MOB-04 | S | Contrat d’acquisition brute USB/BLE extensible | Protocole, pilote et validation physique à arbitrer selon V0.5. |
| MOB-08/09 | M | UUID, empreinte et conflit, revalidation au serveur, reprise du même UUID dans la session | Persistance hors ligne, mobile natif, reconnexion après redémarrage et médias à recetter. |

La référence de phase I associe plan publié, révision exacte, taille nominale, carte, moteur et domaine MSA. Vingt sous-groupes sont requis au point d’entrée d’activation. La publication suivante du même suivi exige un motif de comparabilité. Le graphique connecté sélectionne une configuration historique et sépare l’état du flux de la série.

## Conventions statistiques

- X̄-R utilise la moyenne des étendues et `d₂(n)` tabulé pour n=2..10. La dispersion est estimée par R̄/d₂. La carte R utilise l’écart type d₃σ et une limite basse bornée à zéro.
- X̄-S utilise S̄/c₄ pour n=2..1000. Le facteur c₄ équivaut à la formule Gamma. La dispersion de S vaut σ√(1−c₄²). La moyenne du sous-groupe est normalisée par σ/√n.
- I-MR utilise les écarts absolus entre deux individus successifs et d₂(2)=1,128. Une interruption coupe l’étendue mobile et les règles de séquence.
- p et np utilisent une loi binomiale et le taux pondéré par l’exposition. Pour p, l’effectif du point fixe les limites. np exige un effectif constant. c et u utilisent une approximation de Poisson. c exige une opportunité constante et u rapporte le nombre de défauts à l’exposition. Les limites physiques sont bornées à zéro et, pour p/np, au maximum possible.
- Le contrôle des limites utilise des comparaisons strictes. Les règles de séquence exigent des positions contiguës et une dispersion positive. Seul le dépassement de limite est appliqué aux dispersions et cartes attributaires dans l’évaluation partagée. Contrôler l’indépendance, l’homogénéité et les événements rares avant d’interpréter les approximations à trois sigmas.
- Cp/Cpk utilisent σ intra et Pp/Ppk l’écart type échantillonnal global. Avec une seule spécification, seul Cpk/Ppk est défini. Une dispersion nulle donne un résultat indéterminé. Les valeurs hors spécification sont conservées séparément des signaux SPC.
- L’histogramme utilise des classes de largeur constante et inclut le maximum dans la dernière classe. Jarque–Bera utilise une approximation χ² à deux degrés de liberté à partir de 50 observations non constantes. Une p-valeur élevée n’établit pas la normalité.
- Oracles calculés indépendamment en Python stdlib. Pour les données de test variables, X̄-R donne σ=2,3626698169 et LSC=16,0922641644. X̄-S donne σ=2,2567583342 et LIC=8,0911799048. I-MR donne σ=1,7730496454. Les LSC p/np/c/u du jeu valent 0,2423024947 / 9,7434164903 / 11,7082039325 / 0,25.

## Contrats et invariants

- `confirmer-spc` vérifie le JWT, valide les entrées, lit l’instantané et calcule avec `packages/spc-engine`. Seul le rôle de service appelle les RPC d’écriture. Le commit vérifie à nouveau session, appartenance et droit, sérialise la configuration, compare l’empreinte de l’historique et réévalue la qualification MSA dans la transaction. Les décalages d’instantané sont retentés. Une entrée horodatée antérieure au dernier groupe est refusée pour éviter un changement implicite de la chronologie opérationnelle.
- `coreflow_private.msa_qualification` devient commun en présence de la migration MSA `20261209000600`. Le parcours SPC peut appeler le chemin interne avec son droit d’acquisition. Le registre MSA conserve ses droits propres. L’absence du service interne, l’instrument différent de la ligne et les décisions non automatiques bloquent la confirmation. L’autorisation conditionnelle explicite reste un raccordement à définir avec Qualité.
- `spc_atelier` expose les suivis, preuves statistiques déjà confirmées, contrôles applicables et l’historique dans un projet autorisé. Realtime observe les nouveaux sous-groupes du suivi avec actualisation périodique en complément. Les preuves PPAP peuvent référencer le résultat synchronisé, sa version de moteur, sa configuration et ses indices hors spécification. L’assemblage PPAP de ces preuves reste à raccorder.
- Root Cause Explorer remonte les liens existants de la ligne de contrôle aux risques et contrôles PFMEA visibles, classés AP H/M/L. Les hypothèses conservent leur provenance et n’établissent pas la cause du signal. La création de suggestion de révision ou d’écart reste à raccorder au workflow d’équipe.
- Les corrections individuelles laissent la mesure originale et le résultat émis en place. La valeur corrigée entre dans les fenêtres des confirmations suivantes et invalide tout instantané de calcul pris avant sa correction. Le replay montre la correction et son motif.
- L’import vise un seul sous-groupe. La configuration n’active aucun envoi externe. La recette SQL locale emploie les migrations réelles avec des schémas Auth et Storage minimaux, sans Supabase hébergé.

## Démonstration

`npm.cmd run preview:spc` ouvre http://127.0.0.1:4182/. Toutes les données sont fictives. Virtual Factory propose une graine, la vitesse, le décalage, la dispersion et neuf scénarios. Le décalage brutal produit un signal Nelson sur X̄-R. Le scénario d’instrument non qualifié produit un rejet de simulation. Le graphe illustre la chaîne OP20 → plan → PFMEA. Process Replay navigue jusqu’au premier signal visible. Le simulateur de coûts utilise volume, taux observé saisi/taux estimé, rebut, retouche et arrêt.

## Statut avant intégration

Lancer la recette Auth, PostgREST, Realtime, synchronisation après coupure, écritures concurrentes avec plusieurs sessions réelles, et tests de stockage sur `q-nexus-test` en conservant les autres missions. Vérifier l’ordre socle → MSA → SPC et le contrat de la ligne de Malak sur un environnement de recette. Aucun changement n’est appliqué à `coreflow360-dev`.

## Exécutions locales

- Vitest, 57 tests dans 10 fichiers. Oracle SPC Python, sept cartes et indices de référence.
- Lint et build Vite passés. Avertissements de taille de bundle existants.
- Chrome, 1920 / 1440 / 768 / 390 px. Sept cartes, FR/EN, décalage brutal, premier signal et blocage simulé. Les requêtes de la démonstration restent sur le serveur local.
- SQL embarqué, migrations combinées avec données fictives et tests Smart Gate, isolation, idempotence, conflit, instantané périmé, outbox, réaction et correction.

Le plan de surveillance a avancé à `449f052` pendant la mission. La lecture de sa proposition confirme `ligne_controle.id` et son sélecteur `coreflow_private.plan_publication_applicable(document,date)`. SPC utilise ce sélecteur dès qu’il est installé pour respecter la prise d’effet, y compris lors de l’activation d’une référence. Les plans historiques sans journal restent compatibles avec le socle. La proposition de Malak est restée dans son dossier et sa branche.

Références de calcul consultées. [NIST · Shewhart variables et surveillance](https://www.itl.nist.gov/div898/handbook/toolaids/pff/pmc.pdf) · [Minitab · règles de causes spéciales](https://support.minitab.com/en-us/minitab/help-and-how-to/quality-and-process-improvement/control-charts/supporting-topics/basics/using-tests-for-special-causes/) · [JMP · convention Nelson pour la règle 8](https://www.jmp.com/content/dam/jmp/documents/en/support/jmp18/quality-and-process-methods.pdf#page=73)

La base native PostgreSQL 17.12 jetable a également passé les suites SQL SPC et MSA. Sur deux connexions concurrentes, la seconde a attendu le verrou de configuration, refusé son instantané périmé avec `40001` puis réussi après relecture. Deux confirmations concurrentes du même UUID ont retourné le même résultat avec un seul événement outbox. Le parcours combiné a passé le lint, le build et 63 tests Vitest. La fonction Edge a passé `deno check`. Les quatre captures de recette sont disponibles dans le dossier local `Q-NEXUS-tooling/screenshots`.
