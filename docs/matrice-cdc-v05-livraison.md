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
| Mobile | MOB-04/08/09/10, S07 | APK debug identifié et signé v2. Tests de cache, file durable, isolation et revalidation locale. | R07 et R09 partiels sur émulateur avec Auth réelle. R08 bloqué à froid. R10 FR/EN et retour au premier plan vérifiés sur AOSP 33. |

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

## Inventaire complet des exigences du CDC

Chaque ligne reprend un identifiant des six pages du CDC. M est obligatoire, S souhaitable, V2 reporté. Le niveau de preuve apparaît dans la dernière colonne.

| ID | Priorité | Exigence et état de preuve |
| --- | --- | --- |
| APQP-01 | M | Création à partir d’un modèle et instanciation locale des phases et livrables. Les six modules sont accessibles en Cloud. |
| APQP-02 | M | Phases, échéances, responsables et Gantt couverts par la recette APQP. |
| APQP-03 | M | Jalons, check-list et séparation des décisions testés. Attestation applicative et portée contractuelle à distinguer. |
| APQP-04 | M | Révisions CC/SC/KC et rattachement exact démontré sur AX-01 Cloud. |
| APQP-05 | S | Avancement et retards disponibles. Registre des risques programme différé. |
| APQP-06 | S | Import complet de nomenclature et plans PDF/DXF différé. |
| AMD-01 | M | DFMEA/PFMEA à sept étapes intégrées. Provenance du contrôle PFMEA attestée sur AX-01. |
| AMD-02 | M | Arbre 4M relié aux opérations du logigramme de référence. |
| AMD-03 | M | S/O/D, priorité d’action et NPR testés. Le client doit fournir ses grilles approuvées. |
| AMD-04 | M | Actions, preuve textuelle et recotation testées. Preuves binaires individuelles hors de cette preuve. |
| AMD-05 | M | Modèles et chaînes réutilisables versionnés, provenance conservée. |
| AMD-06 | S | Suggestions d’écarts liées aux risques visibles. Circuit complet de réclamation partiel. |
| AMD-07 | M | Export lisible par Excel et impression PDF. Gabarits officiels et client restent à valider. |
| PDS-01 | M | Génération PFMEA, source exacte et concurrence R01 validées en Cloud. |
| PDS-02 | M | Quatre types et workflow R02, dont critère Safe Launch, recettés. |
| PDS-03 | M | Contrôles obligatoires et preuve immuable sur la version publiée, recettés dans le parcours Plan. |
| PDS-04 | M | Qualification MSA et étalonnage exacts consommés par la mesure AX-01 Cloud. |
| PDS-05 | M | Projection Cloud R06 vérifiée. Cache et rappel sur appareil physique restent ouverts. |
| MSA-01 | M | Parc, échéances, passeport et dépôt de certificat privé recettés pour la fixture AX-01. |
| MSA-02 | M | ANOVA, moyenne–étendue, %R&R et ndc contrôlés par les tests Python et l’interface. Le pilote Cloud cible des études autorisées. |
| MSA-03 | M | Kappa et accord contrôlés par les tests de référence et l’interface. |
| MSA-04 | S | Biais validé en Cloud. Linéarité et stabilité couvertes côté moteur. |
| MSA-05 | M | Smart Gate, échéance et preuve exacte AX-01 vérifiés. Confirmation incompatible R05 Cloud ouverte. |
| SPC-01 | M | Mesure clavier et confirmation Cloud prouvées. Acquisition instrument et recette Android physique ouvertes. |
| SPC-02 | M | Sept cartes et limites vérifiées dans la suite du moteur. |
| SPC-03 | M | Règles Western Electric et Nelson configurables, testées localement. |
| SPC-04 | M | Alerte, réaction et outbox testées. Livraison e-mail et mobile en temps réel non attestée. |
| SPC-05 | M | Capabilité, normalité et histogramme couverts par la suite statistique. |
| SPC-06 | S | Annotations et corrections motivées versionnées, testées localement. |
| PPAP-01 | M | Création des 18 éléments, profils, statuts et preuves versionnées. Élément 7 Cloud figé. Assemblage automatique de toutes les catégories non attesté. |
| PPAP-02 | M | Niveaux 1–5, règles propres au profil et complétude serveur. Profil fictif AX-01 testé. |
| PPAP-03 | M | PSW approuvé et PDF à signature visuelle fictive vérifié par un autre acteur. Validité d’une signature contractuelle client non attestée. |
| PPAP-04 | S | FAI provisoire. Formulaires officiels EN9102 et édition contractuelle à qualifier. |
| PPAP-05 | S | Mandat, intérim, final et révocation testés localement. Recette positive Cloud du représentant externe à finaliser. |
| PPAP-06 | V2 | Déclencheurs automatiques de nouvelle soumission différés. |
| TRA-01 | M | Référentiel et chaîne de références exactes AX-01 Cloud validés. |
| TRA-02 | M | Contrôles de cohérence et verdicts versionnés, tests de projection et chaîne AX-01. |
| TRA-03 | M | Digital Thread et simulateur d’impacts testés. Mise à jour par workflow source et liens réels disponibles. |
| TRA-04 | M | Séparation, attestations auth et audit prouvés. Qualification juridique d’une signature électronique à convenir. |
| TRA-05 | M | Versionnement, audit et immuabilité vérifiés par la preuve Plan et PSW. |
| TRA-06 | S | Liens entre écarts et éléments du référentiel partiels. Import de réclamations complet ouvert. |
| TRA-07 | M | Command Center connecté, projection qualité et tableaux de bord testés. |
| TRA-08 | M | Modèles APQP et AMDEC, grilles et profils client versionnés. Validation des gabarits de chaque donneur d’ordres ouverte. |
| TRA-09 | M | FR/EN et maintien de la langue au retour au premier plan vérifiés sur AOSP 33. Appareil physique non couvert. Arabe prévu en V2. |
| TRA-10 | V2 | Assistant IA différé. |
| TRA-11 | V2 | Module formation différé. |
| MOB-01 | M | Sélection poste et OF disponible. Scanner le QR poste/OF sur l’appareil cible reste à valider. |
| MOB-02 | M | R07 partiel sur AOSP 33 avec vraie session. Relevé daté et qualification à revérifier hors ligne. Un poste différent sans cache ne réaffiche pas les consignes. Échéance et acquittement non rejoués sur Android. |
| MOB-03 | M | Mesure provisoire puis confirmation SPC Cloud. Validation du parcours et de la carte sur Android en attente. |
| MOB-04 | S | Contrat d’acquisition instrument. BLE/USB et capteurs non qualifiés. |
| MOB-05 | M | Signal et consigne SPC disponibles. Parcours de réaction natif complet à vérifier. |
| MOB-06 | M | Contrat de médias annotation et note vocale hors ligne incomplet. Parcours appareil complet non validé. |
| MOB-07 | S | Consultation de détail et consignes partielle. Ensemble des instructions et étalons visuels à qualifier. |
| MOB-08 | M | AOSP 33 confirme le signal hors ligne, le cache Plan dans une session ouverte et la relecture serveur au retour réseau. Lecture privée à froid bloquée par la revalidation. Révocation de session sur un second AVD validée (200 → 403 avec le même JWT, consigne masquée). Publication croisée V2, retrait du poste et retrait d’appartenance restent à vérifier. |
| MOB-09 | M | Alertes et outbox côté serveur. Push natif non validé. |
| MOB-10 | M | Installation, lancement à froid, FR/EN et retour depuis l’arrière-plan vérifiés sur émulateur. Gestes, capteurs et conditions d’atelier restent à qualifier sur appareil. |

### Correspondance V0.5

| Séquence | Couverture actuelle |
| --- | --- |
| S01 | Contexte Auth, périmètres et tests de suspension R04. Le nouveau flux courriel exige sa validation réelle dans le navigateur. |
| S02 | APQP/AMDEC/Plan et provenance exacte validés sur AX-01. |
| S03 | Qualification MSA datée et confirmation d’un opérateur Cloud. Démarrage et acquisition Android à compléter. |
| S04 | Moteur, cartes, réaction et outbox. Notifications e-mail et push non attestées. |
| S05 | Digital Thread et impacts versionnés, chaîne Cloud AX-01 vérifiée. |
| S06 | PSW et élément 7 vérifiés. La décision positive du représentant externe reste à recetter sur une session réelle. |
| S07 | R07 et R09 partiels sur émulateur, R08 privé à froid bloqué, parcours R10 de base vérifié. Voir la recette Android intégrée. |

Sources : [CDC](CDC-%20Application%20web%20et%20mobile%20de%20digitalisation%20des%20Core%20Tools.pdf), [V0.5](CoreFlow360_Dossier_conception_V05.pdf), [AMDEC](mission-005-amdec.md), [APQP](mission-009-3-apqp.md), [SPC](mission-008-spc.md), [Android](mission-012-mobile-offline.md), [preuves intégrées](mission-017-livraison.md).
