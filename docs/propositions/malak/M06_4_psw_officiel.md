# M06.4 — Préparation et validation interne du PSW

10 décembre 2026 · `feature/ppap` · [PR nº 13](https://github.com/zakariaelhilaly-coder/coreflow360/pull/13) · Reprise de [M06.3B](M06_3B_preuves_ppap.md)

## Exigences et rendu

PPAP-03 (M), CDC p. 5, TRA-04/05, conception V0.5 pp. 16, 24 (S06) et 37. Le CDC demande de générer et signer le PSW selon le workflow autorisé. La décision du client reste distincte de l’approbation interne.

- L’onglet PSW prépare et conserve un état associé à l’UUID exact d’une version du dossier. Le serveur fournit le produit, sa référence, le client, le niveau et l’identité du dossier. Le rédacteur renseigne fournisseur, site, motif, résultats, écarts et déclaration. La révision de pièce et les commentaires sont facultatifs dans ce lot. Les rubriques et longueurs sont des choix d’implémentation à valider avec le futur gabarit officiel.
- La consultation et l’impression FR/EN réutilisent le composant d’aperçu. L’export PDF passe par l’impression du navigateur et affiche **PSW non signé**, le statut, les identifiants, les références autorisées et les décisions internes réellement enregistrées. Le gabarit `qnexus-psw/1` de l’instantané est un format de données applicatif.

## Workflow et sécurité

| Action | Conditions et effet |
| --- | --- |
| Préparer | Session active et `ppap:U` dans le projet exact. Les champs requis et la révision du contenu sont vérifiés côté serveur. Le second enregistrement concurrent d’une même révision est rejeté. |
| Soumettre à vérification | Depuis l’onglet PSW, réutilise `ppap_soumettre` et le contrôle M06.3B. Un dossier profilé doit avoir un PSW enregistré. Le serveur vérifie la complétude, l’identité contractuelle, les champs et les preuves. Le snapshot privé conserve identité, champs, révision, profil exact, horodatage et UUID, libellés, numéros et états des preuves. |
| Vérifier et approuver en interne | `ppap:V` dans le même périmètre. Séparation des acteurs de préparation, de vérification et d’approbation. Un refus doit être motivé. Les décisions réelles utilisent `approbation`, avec un JSON `null` dans la colonne historique obligatoire `signature`. Elles sont journalisées avec acteur et horodatage. |
| Corriger | `ppap:U` ouvre une nouvelle version à partir d’une version courante refusée ou approuvée en interne. Les valeurs préparées sont reprises. Le profil et les preuves sont sélectionnés de nouveau. La version et les décisions antérieures restent consultables. |
| Publier officiellement | Transition PPAP verrouillée côté base tant que la règle de signature n’est pas validée. Le futur service de publication devra attester l’instantané exact, les signataires et les références de signature vérifiées avant le passage à `publie`. |

La migration PPAP `20261213000500` ajoute la persistance privée du PSW, les RPC et un garde sur le workflow documentaire existant. La RLS et les règles de périmètre restent actives. L’export omet les métadonnées des preuves dont le lecteur n’a plus le droit de consultation. Le statut « approuvé en interne » correspond à une décision de workflow. La copie de prévisualisation historique garde ses données de démonstration isolées.

## Arbitrages et dépendances

- Avec Aya, confirmer le gabarit officiel, les signataires, leurs délégations, le mécanisme de signature, la liaison cryptographique ou documentaire à l’instantané, les conditions de validité et les preuves à conserver. L’export navigateur constitue un rendu de préparation ou de revue interne.
- Une preuve obligatoire manquante, obsolète ou liée à un Plan dont le contrat daté manque continue à bloquer la soumission. Lorsque la catégorie 18 exige le PSW officiel, une autre pièce ou une approbation interne ne la satisfait pas. L’ordonnancement entre la signature du PSW et la soumission du dossier reste à décider avec Aya. Les dossiers historiques conservent leurs liens.
- La recette Auth/PostgREST réelle, la signature, la publication officielle et la validation du gabarit restent à réaliser. Le Plan, le FAI et le partage client sont hors de ce lot.

## Vérifications

- PostgreSQL 17.12 sur base jetable avec catalogues Auth et Storage de test. Les 32 migrations et 9 suites ont réussi. La recette M06.4 couvre les champs obligatoires, les droits et l’isolation, les preuves absentes ou obsolètes, les éléments 7 et 18, les décisions séparées, le refus motivé, la publication bloquée, l’immuabilité et la correction. Les suites de création PPAP, profils, preuves, AMDEC, MSA et SPC ont été rejouées.
- Deux courses à connexions PostgreSQL indépendantes ont été exécutées. Le second enregistrement a attendu le verrou avant le refus `40001`. La seconde décision de vérification a attendu le verrou puis a été refusée avec `23514`. Une seule décision a été enregistrée.
- Vitest, 75 tests dans 13 fichiers, dont 33 tests de l’espace PPAP. Les tests FR/EN inspectent le rendu imprimable versionné et simulent l’appel à l’impression. Aucune impression physique ni validation d’un fichier signé.
- Oxlint, compilation TypeScript, builds Vite de production et de prévisualisation PPAP, et `git diff --check` réussis. Vite conserve ses avertissements sur les bundles de plus de 500 kB et la directive React. Aucun test Auth/PostgREST ni déploiement sur Supabase distant.
