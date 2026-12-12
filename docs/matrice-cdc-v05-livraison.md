# Matrice de livraison CDC / V0.5

Référence produit d556f4a. Base q-nexus-test à 44 migrations vérifiées. Les niveaux de preuve sont indiqués par scénario : Cloud avec Auth réel, PostgreSQL local, interfaces simulées ou résultat encore attendu.

| Lot | Référentiel | Preuves établies | Écart pour clôture |
| --- | --- | --- | --- |
| APQP et AMDEC | APQP-01 à 04, S01–S02 | Instanciation APQP et versionnement recettés localement. APQP et AMDEC accessibles en Cloud avec Qualité. Chaîne exacte M06.7 locale. | AX-01 connecté doit montrer la même révision et le contrôle PFMEA porté par la ligne du Plan. Registre des risques et imports APQP-05/06 différés. |
| Plan | PDS-01 à 05, S02–S03 | R01 Cloud concurrent, conflit 40001, source unique. R02 publication et séparation des acteurs. R06 projection V1/V2 par poste. | R04 suspension effective en session ouverte. Garder les résultats négatifs existants distincts. |
| MSA | MSA-01 à 05, S03 | Onze tests Python et quatorze Edge sur le candidat. Biais Atlas 0,02 persisté et audité en Cloud. | L’étude biais de démonstration et la qualification utilisée par le Plan sont deux preuves distinctes. Relier une étude applicable au contrôle AX-01. |
| SPC | SPC-01 à 06, S03–S04 | Sept cartes et règles testées. Contrat de domaine à l’activation, confirmation Edge et projection opérateur précédemment recettés. | R05 confirmation avec configuration réellement incompatible. Routage et instruments physiques restent hors validation finale tant que non testés. |
| PPAP | PPAP-02/03/05, S06 | Recette SQL des trois circuits et 44 migrations Cloud. Avec Auth réel, lecture PSW et refus d’accès hors périmètre, de gestion sans droit et de décision sans mandat. | Chef et représentant habilités, PSW approuvé avec PDF portant une signature fictive, vérification distincte, décision d’intérim bornée et preuve historique élément 7. |
| Transverse | TRA-01/02/03/04/05/07, S01/S05 | Les six modules répondent avec Qualité. Command Center et Digital Thread intégrés. AX-01 SQL M06.7 relie les six Core Tools. | Comparer les identifiants exacts de la preuve Cloud AX-01 jusqu’à la version figée, au lieu de juxtaposer les inventaires. |
| Mobile | MOB-04/08/09/10, S07 | APK debug identifié et signé v2. Tests de cache, file durable, isolation et revalidation locale. | R07–R10 connectés sur appareil physique, dont reconnexion V2, retrait d’accès, FR/EN et arrière-plan. |

Sources : [Audit CDC/V0.5](AUDIT_INITIAL_V05.md), [Rapport APQP](mission-009-3-apqp.md), [MSA](mission-014-msa-vercel.md), [SPC](mission-008-spc.md), [Intelligence](mission-010-quality-intelligence.md), [Mobile](mission-012-mobile-offline.md), [Recette Cloud](mission-017-livraison.md).

## Scénario de soutenance

| Temps | Démonstration | Résultat à montrer |
| --- | --- | --- |
| 0–2 min | Ouvrir le Command Center, sélectionner Atlas et ouvrir le Digital Thread. | Périmètre de la session Qualité et passages entre les six modules. |
| 2–5 min | Suivre la révision de caractéristique APQP, le risque PFMEA et la ligne du Plan. Comparer V1 et V2. | Lien de provenance, version applicable par poste et rejet concurrent R01. |
| 5–7 min | Ouvrir le résultat MSA Atlas et l’atelier SPC. | Biais Cloud de 0,02 et preuve de qualification distincte. Expliquer le contrôle de domaine et afficher une configuration existante. |
| 7–10 min | Montrer PPAP, la pièce signée, le contrôle d’empreinte et la décision client si la preuve Cloud positive est disponible. | Version du PSW, acteurs distincts, mandat et limites. À défaut, utiliser la recette SQL locale pour les transitions et afficher explicitement la limite de la recette Cloud. |
| 10–12 min | Montrer le parcours Mobile et la frontière hors ligne. | Référence de l’APK, résultats locaux et contrôles sur appareil réellement réalisés. |

Le repli de soutenance est la démonstration locale avec la fixture AX-01 M06.7. Afficher le mode et le SHA du candidat au début de la démonstration. Distinguer l’audit SQL local, l’inventaire web connecté et la preuve PPAP figée quand elle existe. Le PDF de recette doit provenir de la version approuvée, comporter la mention visible « SIGNATURE FICTIVE — RECETTE » et être conservé dans le canal privé PPAP.

La campagne suivante valide R04 sur le même JWT, l’approbation interne du PSW, le PDF vérifié par un acteur distinct et la preuve Plan V1 figée sur l’élément 7. Voir la section de recette authentifiée dans le rapport de livraison. La décision du client externe et la mesure SPC avec preuve MSA restent ouvertes.

La fixture AX-01 dédiée possède un instrument soumis à MSA, un étalonnage fictif enregistré, une étude avec trois mesures et un brouillon Plan généré depuis la PFMEA. La chaîne Cloud reste incomplète car le moteur officiel renvoie HTTP 503 sur cette nouvelle étude. Le représentant client a été invité par le circuit Edge et attend la confirmation Auth.

AX-01 Cloud est validé sur une chaîne de preuve unique. La nouvelle étude MSA calculée, approuvée et publiée est consommée par le sous-groupe SPC, avec étalonnage. Le Plan prototype applicable est figé comme élément 7 du dossier PPAP distinct. Le dossier signé historique conserve Safe Launch V1. La décision client et la validation navigateur du courriel de réinitialisation restent ouvertes.
