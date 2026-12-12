# Candidat de livraison — missions 015 à 017

## Décision de soutenance

**Candidat prêt pour la soutenance. Promotion Production NO GO.** PPAP client et AX-01 sont validés en Cloud sur q-nexus-test. Le parcours PPAP a couvert le partage, le mandat, les décisions intérimaire et finale et la révocation avec le même JWT. AX-01 relie les six Core Tools jusqu’à l’élément 7 PPAP figé. Le PDF historique et les versions publiées sont préservés.

Le [guide de soutenance](soutenance-v1.md) identifie le Preview, l’APK signé, l’ordre des écrans et le repli local. Les sections suivantes conservent la chronologie des campagnes. Le tableau de clôture ci-dessous donne les derniers statuts Android.

| Cas | Résultat final réalisable sur émulateur |
| --- | --- |
| R07 | Cache daté et isolé entre les postes testés avec vraie session Opérateur et coupure Android réelle. Horloge du WebView avancée de 349 secondes durant l’essai du rappel. Une annonce et une échéance échue, puis zéro annonce après acquittement. L’échéance suivante a été relue après réouverture autorisée. Horloge rétablie. Isolation multi-projet et multi-compte du rappel non rejouée sur cet AVD. |
| R08 | Démarrage natif hors réseau vérifié. Après arrêt forcé et avec session existante, pas de consignes privées sans revalidation. Après déconnexion, écran public accessible et aucune consigne. La consultation privée à froid reste une exigence incomplète. |
| R09 | Après reconnexion interrompue, maintien du relevé local signalé obsolète. Au retour réseau final, nouvelle date de lecture et qualification serveur. Révocation de la session dédiée vérifiée, 200 puis 403 avec le même JWT et retrait des consignes de la vue. V2 publiée pendant la coupure et retrait des droits de poste ou d’appartenance non rejoués dans ce scénario. |

Fonctions implémentées et preuves de recette restent distinctes. L’émulateur couvre le démarrage, la navigation FR/EN, le cache à chaud, les changements de réseau et le retour au premier plan. Le scanner sur QR imprimé, le BLE/USB, les gestes et notifications en conditions d’atelier demandent du matériel. La [matrice CDC/V0.5](matrice-cdc-v05-livraison.md) recense les exigences incomplètes.

Les preuves Auth existantes couvrent les vraies connexions par mot de passe, les refus d’accès, le correctif PKCE testé, et l’autorisation de redirection sur q-nexus-test. Le changement de mot de passe via un nouveau courriel reçu dans le navigateur corrigé reste ouvert. Aucun courriel supplémentaire envoyé.

## Historique des campagnes

Composition isolée a4a5e10 sur 10dcc8c, intégrant MSA 66f37cd et PPAP 02ae8d7. Les travaux intégrés de Malak sont des ancêtres de ce candidat.

| Périmètre | Preuve disponible | Reste à valider |
| --- | --- | --- |
| MSA | Biais Atlas de 0,02 persisté en Cloud, révision 3, pilote Vercel. | Extension éventuelle du périmètre du pilote. |
| PPAP-02/03/05, S06 | Habilitations, SHA-256 du PSW privé, séparation des acteurs, décision client mandatée et intérim borné. SQL validé sur les 41 migrations plus le delta. | Recette Auth réelle avec PSW fictif signé après activation contrôlée. |
| AX-01, S01–S06 | Six modules HTTP 200 avec la session Qualité. Inventaire Atlas : deux versions du Plan, deux postes, une étude MSA et une configuration SPC. Chaîne SQL M06.7 acquise. | Corrélation des références Cloud jusqu’à l’élément 7 PPAP. |
| Plan / SPC | Preuves 013 réutilisées, dont R06. | Cas résiduels documentés dans l’audit de reprise, dont concurrence R01, qualification datée R03, suspension active R04 et confirmation d’un domaine incompatible R05. |
| Mobile, R07–R10 / S07 | Tests intégrés locaux. APK M012 historique préservé. | Recette connectée sur appareil, dont démarrage à froid, retrait d’accès, FR/EN et arrière-plan. ADB ne détecte aucun appareil. |

Build et lint réussis, avec deux avertissements existants dans le Plan. Vitest 136/136, Edge 14/14 et Python 11/11. Recette SQL fonctionnelle et sécurité PPAP réussie. Les 41 identifiants Cloud concordent. Seuls les trois fichiers suivants sont nouveaux :

- 20261213001100_ppap_administration_mandats.sql
- 20261213001200_ppap_psw_pdf.sql
- 20261213001300_ppap_decision_client_officielle.sql

## Précontrôle Cloud PPAP

Réserver le créneau exclusif q-nexus-test, vérifier Docker et utiliser une sauvegarde privée actualisée. La procédure réutilise le Pooler, la saisie masquée du mot de passe, la vérification Storage, la restauration jetable et le dry-run limité au delta. Les scripts passent le parseur PowerShell. La sauvegarde actualisée, sa restauration et le dry-run Cloud restent à exécuter.

```powershell
Set-Location -LiteralPath 'D:\Q-NEXUS-livraison-017'
$localTools = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'OneDrive/Bureau'
$cli = Join-Path $localTools 'Q-NEXUS-recette-0131/node_modules/@supabase/cli-windows-x64/bin/supabase.exe'
$pg = Join-Path $localTools 'Q-NEXUS-tooling/pg17-cli/pgsql/bin'
$ca = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'Downloads/prod-ca-2021.crt'
$backup = Join-Path $env:LOCALAPPDATA ('QNexus0131/ppap-017-' + (Get-Date -Format yyyyMMdd-HHmmss))
& $cli link --project-ref vhctztszenvqumicitxm
if ($LASTEXITCODE) { throw 'Échec du lien de recette.' }
New-Item -ItemType Directory -Path $backup | Out-Null
& .\scripts\start-013-final-preflight.ps1 -PpapDelivery -ExclusiveWindowConfirmed -PgBin $pg -Supabase $cli -RootCertificate $ca -BackupDirectory $backup
```

Le précontrôle précède toute application. Après application contrôlée, vérifier les 44 migrations et reprendre les acteurs et cas de scripts/test-015-ppap.sql via Auth/PostgREST. La décision de fusion et de promotion Production reste séparée.

## Preuves complémentaires du candidat 994dc78

- Preview Vercel READY pour 994dc78. Les routes /connexion, /espace/ppap et /health répondent HTTP 200 via la session Vercel autorisée. [Preview protégé](https://q-nexus-recette-d2claec98-zakariaelhilaly-coders-projects.vercel.app)
- R03 rejoué en lecture sur q-nexus-test. Sept sessions distinctes ouvertes, qualification avant échéance et expiration exacte confirmées. La preuve renvoyée ne contient aucune étude MSA applicable.
- APK Android debug issu du build du candidat, construit hors ligne. Fichier local android/app/build/outputs/apk/debug/app-debug.apk, 5 419 582 octets, SHA-256 7459cfeacdbfe14cebf8bfbd15a6e579336318ce2cb670ff8750b1cf1f6ce009. Signature v2 vérifiée, package com.coreflow360.app, minSdk 24 et targetSdk 36. La preuve porte sur le binaire local de démonstration et son manifeste. R07 à R10 connectés sur appareil restent à réaliser.

## Recette Cloud du 12 décembre 2026

Cible q-nexus-test (vhctztszenvqumicitxm), candidat 81a2efc. Le premier pg_dump a subi une coupure SSL du pooler et son archive vide a été écartée. La reprise a sauvegardé la base et les rôles, vérifié les neuf objets Storage et restauré les 41 migrations dans un conteneur jetable. Le dry-run a confirmé les trois seuls fichiers PPAP. Le dernier ALTER TABLE a attendu le verrou d’une transaction de lecture orpheline du premier export. Cette session précise a été identifiée puis fermée. La CLI a déclaré les trois migrations appliquées et VerifyApplied a confirmé les 44 identifiants attendus.

| Parcours | Résultat vérifié |
| --- | --- |
| PPAP Auth | Sept sessions réelles ouvertes. Lecture PSW HTTP 200 pour Qualité sur le brouillon Atlas. Accès hors périmètre, catalogue de mandats sans droit administrateur, lecture et décision client sans mandat refusés. Le parcours positif attend une habilitation chef, un représentant externe et un PSW signé sur une version approuvée. Inventaire Atlas avant recette : un dossier brouillon, aucun PSW, aucun chef de projet ni auditeur affecté. |
| R01 | Deux générations concurrentes sur le même eTag donnent un succès et un conflit 40001. Le plan conserve une ligne de provenance unique. PFMEA inconnue rejetée. |
| R04 | Périmètres des acteurs conformes, lecture anonyme et hors projet refusées, projection opérateur sans preuves privées. Le compte de fixture nommé suspendu est encore actif au niveau profil et appartenance. Son HTTP 200 ne valide pas le cas de suspension. |
| R05 | Deux configurations actives comparables au Plan applicable et aucun domaine incompatible disponible. Le scénario résiduel de confirmation incompatible reste ouvert. La preuve antérieure du refus à l’activation est conservée. |
| AX-01 | Lecture Qualité : deux versions Plan, deux postes, deux études MSA et quatre configurations SPC. Aucun lien d’élément 7 figé sur le dossier Atlas. Le parcours connecté bout en bout reste ouvert. |

Les reçus et archives restent hors dépôt. Aucune promotion Production.

## Préparation des fixtures Cloud

Sur q-nexus-test, une vraie session Qualité a créé le dossier séparé RECETTE FICTIVE 017 AX-01 - PPAP, au niveau 3, via une demande idempotente. Le profil de recette lié au dossier exige la preuve Plan de l’élément 7. Les exemptions des autres éléments sont spécifiques à la fixture. Le PSW a été enregistré en brouillon, révision 1. Les références du dossier et de sa version restent dans le reçu privé local.

Les identités disponibles ne comprennent aucun administrateur de site et aucun représentant client mandaté. L’habilitation, la suspension R04 et la désignation du responsable attendent une session administrateur. L’approbation puis le PDF signé supposent que la preuve Plan soit réellement associée. Pour R05, le garde d’activation refuse de créer la configuration incompatible recherchée et les deux configurations actuelles comparables sont compatibles. Aucune configuration n’a été altérée pour forcer ce cas.

[Matrice CDC/V0.5 et scénario de soutenance](matrice-cdc-v05-livraison.md).

### R05 — Effet d’une nouvelle révision du Plan

Une évolution légitime peut changer le domaine exigé pour les mesures futures. Une ligne de la nouvelle version ne peut pas reprendre une configuration SPC rattachée à l’ancienne. Le serveur contrôle à la confirmation la version de la ligne, la version du Plan portée par la configuration et la version applicable à la date de mesure. La configuration active et son domaine sont immuables.

Une confirmation utilisant l’ancienne configuration après la prise d’effet de la nouvelle version peut donc être refusée pour incompatibilité de contexte. Ce cas ne démontre pas un refus de domaine à contexte inchangé. La nouvelle configuration doit être activée avec le nouveau domaine. Le refus d’un domaine incompatible à l’activation est acquis. Le refus spécifique à la confirmation reste non validé en Cloud, faute de fixture compatible avec les autres préconditions de la confirmation.

### Recette authentifiée des habilitations, du PSW et de R04

- La session Auth de l’administrateur Atlas a été vérifiée par le catalogue de mandats. Le RPC d’administration a affecté puis habilité le chef fictif sur le dossier de recette. Le chef a désigné le responsable Qualité via le RPC métier.
- Le responsable a sélectionné Safe Launch V1, applicable au moment fictif de production du 11 décembre à 01:30 (+01:00). La relecture après soumission a renvoyé cette version exacte avec l’état figé, après prise d’effet de V2. Le contrat Safe Launch est explicite et réservé au profil fictif.
- Le rédacteur Qualité a soumis le PSW, un second acteur Qualité l’a vérifié et un troisième acteur habilité l’a approuvé. Le PDF est dérivé du PSW approuvé et contient une signature visuelle explicitement fictive, sans portée contractuelle. Dépôt et vérification par deux sessions distinctes. Comparaison octet pour octet après relecture et SHA-256 identique : 2295404791df5f8c4a78d8cf05e86a47fc11ddcd00f770617c608cbf36123ebc. Le fichier reste privé.
- R04 : 200 avant la suspension, 403 pendant et 200 après restauration, avec le même JWT. Seule l’appartenance de la fixture fictive a changé, puis a été rétablie.
- AX-01 : la ligne V1 figée lie une révision APQP et un contrôle PFMEA. Le rapprochement des lignes V1 et V2 ne trouve aucun sous-groupe SPC doté d’une preuve MSA. L’instrument du Plan est paramétré en étalonnage seul. La preuve complète avec étude MSA consommée par la mesure reste ouverte.
- Le seul membre externe Atlas existant a une adresse de fixture non distribuable et une identité Auth non confirmée. Le mandat et la décision client positifs nécessitent un représentant externe fictif utilisable via Auth.

Aucune migration et aucune promotion Production.

### Représentant externe et fixture AX-01 dédiée

- Invitation du représentant fictif acceptée par la fonction Edge inviter-utilisateur avec la vraie session administrateur Atlas. L’annuaire retourne une appartenance externe à l’état invite. La confirmation Auth doit être terminée via le courriel de la boîte de recette. Aucune clé d’administration n’a été utilisée pour cette invitation.
- AX-01 dispose maintenant d’un instrument fictif distinct qui exige à la fois étude MSA et étalonnage. Le certificat fictif a été déposé dans Storage privé et l’étalonnage enregistré. Les habilitations temporaires de métrologie ont été retirées. Une étude de biais contient trois observations fictives et un nouveau brouillon Plan conserve la provenance de la PFMEA approuvée. Aucune version historique n’a été modifiée.
- La session Qualité a pu lire la demande de calcul de la nouvelle étude. La fonction analyser-msa a renvoyé HTTP 503 engine_unavailable. Le périmètre du pilote et les protections existantes ont été conservés. La qualification effective, la publication de ce Plan et la mesure SPC consommant la preuve MSA restent à réaliser.
- R05, preuve locale relue : mission_009_4_msa_plan.sql vérifie le domaine figé, le maintien du contrat des Plans historiques, le refus d’une version future et le refus d’un domaine incompatible à l’activation. La confirmation générale est testée séparément dans mission_008_spc.sql. Ces preuves ne constituent pas une confirmation Cloud d’une configuration active incompatible.

### Correctif des liens Auth

PKCE et la détection automatique désactivée restent la configuration du client principal. Les routes Auth acceptent le code de récupération PKCE, les OTP typés et le fragment Supabase de type correspondant. Les callbacks ambigus, incomplets ou signalés expirés sont refusés. La route remplace l’URL avant le traitement asynchrone. Pour le fragment, une instance transitoire vérifie le JWT et renouvelle le jeton de rafraîchissement. La session est installée seulement si les deux réponses vérifiées correspondent au même utilisateur et au même identifiant de session. Le parcours déclenche ensuite le marquage de récupération. Aucune valeur de jeton ne figure dans les journaux applicatifs.

Tests ciblés : 37 réussis, dont fragments invitation et récupération, PKCE, OTP de récupération, expiration, jetons dépareillés et préservation de la session d’un autre utilisateur. Build réussi. Lint réussi avec les deux avertissements historiques du Plan. La validation par un nouveau courriel Auth sur le Preview est distincte de ces tests.

### Réinitialisation Preview et clôture AX-01 connectée

- Auth q-nexus-test : les journaux agrégés des dernières 24 heures ont montré neuf HTTP 429, neuf occurrences du code over_email_send_rate_limit et aucune occurrence de over_request_rate_limit. Le délai de renvoi configuré est de 60 secondes. Le fournisseur d’envoi intégré, lorsqu’il est utilisé, est soumis au plafond Supabase de deux e-mails par heure pour le projet. Aucun nouvel envoi automatique pendant la vérification.
- Seule l’URI exacte https://q-nexus-recette-1491rips1-zakariaelhilaly-coders-projects.vercel.app/reinitialiser a été ajoutée à l’allowlist de q-nexus-test. Le diff avant/après confirme les trois URI précédentes, la confirmation e-mail, MFA et les autres réglages. Le parcours navigateur via un lien fraîchement reçu reste à vérifier après le quota.
- Le 503 de la nouvelle étude provenait du chemin historique hors du pilote Vercel. L’étude fictive AX-01 a été sélectionnée seule sur q-nexus-test pour son calcul. Le biais 0, à la révision 3, a été relu dans PostgreSQL après le HTTP 200. Le périmètre initial du pilote a été rétabli et vérifié par empreinte. La fiche MSA a été soumise, vérifiée et approuvée par des sessions distinctes, puis publiée.
- L’instrument fictif dédié a été rendu disponible via le RPC métrologie, avec restauration du rôle site temporaire. La qualification Auth a retourné la nouvelle étude et son étalonnage exacts. Le Plan prototype dédié a été publié par des acteurs distincts. La configuration SPC a été activée pour son domaine et la mesure fictive de trois valeurs a reçu HTTP 200 en session Opérateur. Le premier payload a révélé que l’ancien ordre de test ne portait pas un UUID RFC. La mesure confirmée utilise l’ordre fictif RFC déjà disponible sur Atlas.
- La relecture SQL relie un sous-groupe à la révision APQP, au contrôle AMDEC, au Plan prototype publié, à l’étude MSA et à l’étalonnage, ainsi qu’à l’élément 7 PPAP figé dans le nouveau dossier. Le dossier historique reste approuvé et lié à Safe Launch V1, avec le même PDF vérifié. La décision client sur le dossier historique reste distincte de la clôture AX-01 et attend une session externe opérationnelle.

[Limites Auth Supabase](https://supabase.com/docs/guides/auth/rate-limits). Aucune migration ni promotion Production.

## Décision de livraison V1.0 — 12 décembre 2026

**NO GO pour la promotion. Candidat et APK disponibles pour la recette.**

| Contrôle | Preuve |
| --- | --- |
| Source applicative | `6389f970fab2e1c657216d52c00539e6bdccf9c0`, branche `test/mission-017-livraison`. [Contrôle Vercel du commit](https://vercel.com/zakariaelhilaly-coders-projects/q-nexus-recette/6XWT6ZFHgiVBDm2mPpaU8mdux3X1). |
| Build et tests | Build Web connecté, lint avec deux avertissements historiques du Plan, 148/148 Vitest, 16 tests Edge MSA et 11 tests Python. Une exécution Vitest à concurrence élevée a dépassé le délai d’un test de connexion. Les 148 tests passent avec deux workers. |
| Sécurité des dépendances | `unzipper 0.12.5` sous ExcelJS. Audit des dépendances de production avec 0 alerte élevée ou critique et 6 modérées ouvertes. |
| Base de recette | 44 migrations distantes concordantes, dans l’ordre du dépôt. Aucune migration appliquée lors de cette vérification. |
| MSA | Le commit `d65dca3` correspond à Edge v16 sur q-nexus-test. Deux études fictives sont configurées simultanément par liste d’UUID exacte. La session Qualité et les refus sans JWT et pour l’Opérateur ont été revérifiés sur v16. La persistance Cloud et l’usage par SPC sont les preuves AX-01 précédentes. |
| AX-01 et R04 | Chaîne des six Core Tools jusqu’à la preuve figée de l’élément 7. R04 200 → 403 → 200 avec le même JWT. Les preuves historiques demeurent référencées ci-dessus. |
| Android | Compilation Gradle offline, paquet `com.coreflow360.app`, signature de recette v2 vérifiée. SHA-256 `1e1c950af5db582d1773d87aad576ad61521aeda9de71bc8308d4f2f3b6ef0b6`. Fichier local `D:/Q-NEXUS-runtime-013/release-v1/Q-NEXUS-v1.0-recette.apk`. ADB ne détecte aucun téléphone. Installation et R07–R10 ouverts. |

Le parcours courriel invitation/réinitialisation attend une preuve de session réelle après réception du lien. Le représentant Atlas a été invité. Le partage, le mandat, les décisions intérimaire et finale et la révocation attendent la session externe. Le PSW approuvé et le PDF vérifié restent les preuves acquises. R05 reste non validé en Cloud au point de confirmation de domaine, avec refus à l’activation acquis. La matrice indique les autres écarts d’exigences obligatoires.

Le déploiement Production de retour arrière est `dpl_BmKBUwWDGjdh4oMAXTtpT37xHRCV` au commit `83f1bc772f33ad1fa33a958e71b8f85b83f0af25`. Attendre la fermeture des contrôles bloquants et une validation finale unique avant fusion ou promotion. Après promotion, vérifier le SHA servi, la connexion, AX-01, PPAP et SPC. En cas de régression critique, restaurer le déploiement identifié et vérifier à nouveau les mêmes accès. Pour le moteur, retirer la configuration de liste ramène au périmètre mono-étude conservé.

[Conformité CDC/V0.5 et scénario](matrice-cdc-v05-livraison.md) · [Guide utilisateur](guide-utilisateur-v1.md) · [Documentation technique](documentation-technique-v1.md) · [Comptes de démonstration](comptes-demonstration-v1.md).


## Auth Preview et decision client PPAP

- A 16 h 51 sur 45c983d, la recuperation a echoue. Les journaux agreges de q-nexus-test montrent deux verifications, aucun echange PKCE et aucune occurrence des erreurs Auth recherchees sur le creneau. Cette observation ne permet pas d'attribuer les requetes a une tentative precise.
- Sur 45c983d, le nettoyage de l'URL supprimait sb_flow_id avant l'echange. Le SDK indexe le verificateur PKCE par ce selecteur et peut echouer localement avant tout appel Auth. Le correctif capture le selecteur et le transmet explicitement. Le formulaire exige toujours la session et le marquage PASSWORD_RECOVERY. Une session active est preservee. Le test par courriel reel demeure ouvert. Aucun nouvel envoi durant ce diagnostic.
- 35 tests Auth cibles, lint et build reussis.
- PPAP Cloud valide avec une vraie session du representant Atlas fictif existant. Mot de passe defini via Auth Admin sur cette seule identite et conserve sous DPAPI. Partage prepare avec la preuve Plan figee, refus 403 avant mandat et lecture 200 apres mandat. Empreinte du PDF historique intacte. Approbation interimaire avec conditions, actions, echeance et quantite 10, puis decision finale approuvee et relue. Apres revocation du mandat, refus 403 avec le meme JWT. Affectation temporaire retiree.
- Auth par courriel et Android restent ouverts. Aucune promotion Production.

[Flux PKCE Supabase](https://supabase.com/docs/guides/auth/sessions/pkce-flow) et [Auth Admin](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid).

## Recette Android du candidat V1.0

Binaire construit depuis le correctif `a94ccb4`, sur la base `82a1754`. JDK 21, Capacitor, Gradle hors ligne, ADB 37.0.3. Android Studio absent des emplacements d’installation et du registre contrôlés. Le SDK, l’émulateur et l’image AOSP étaient disponibles. Un AVD vierge `QNexusV1Recette` a été installé sur D: à partir de l’image existante après un conflit de signature avec l’APK historique de l’ancien AVD. L’ancien AVD et son application ont été conservés.

- Android 13 / API 33 x86_64, WebView 101.0.4951.61, WHPX. Installation et lancement de l’APK debug signés v2 réussis. SHA-256 `434020c537f96ec4b5ee1a49578434798fc4f40c16acee312cc0d8f40ddc2687`. Artefact local `D:/Q-NEXUS-runtime-013/release-v1/Q-NEXUS-v1.0-recette-android.apk`.
- Anomalie reproduite avant correction. Android ne disposait plus de réseau par défaut et la sonde HTTP échouait, mais le WebView affichait `navigator.onLine=true`. Le pont natif transmet maintenant l’état du réseau par défaut. Le hook Auth relance les contrôles serveur lors du retour en ligne. Les contrôles d’accès et le verrouillage à froid restent en place.
- Contrôles automatisés 151/151 Vitest. Lint réussi avec deux avertissements historiques. Build Web de recette, Capacitor sync et Gradle réussis.

| Scénario | Résultat sur émulateur Android et q-nexus-test |
| --- | --- |
| R07 · Cache et rappel | **Partiel.** V1 lue au poste Atlas avec une vraie session Opérateur. Mise en mode avion et coupure Wi-Fi/données. Le relevé reste daté, signalé potentiellement obsolète et la qualification exige une revalidation. Le deuxième poste sans cache affiche zéro consigne. Le retour au poste initial retrouve le relevé exact. Échéance et acquittement du rappel, autre projet et autre compte à couvrir séparément. |
| R08 · Redémarrage à froid | **Bloqué pour la lecture privée.** Arrêt forcé, réseau par défaut absent, redémarrage réussi. La vérification d’accès est affichée et aucune consigne privée n’est révélée. Après déconnexion et démarrage à froid hors réseau, écran de connexion public rendu et aucune consigne affichée. La lecture privée à froid prévue par le scénario attend une conception de l’autorisation hors ligne spécifiquement bornée au Plan. |
| R09 · Reconnexion | **Partiel.** Le même Plan a été relu du serveur à la reconnexion, avec nouvelle date de synchronisation et qualification fraîche. Après la coupure à froid, l’espace connecté est revenu par revalidation et la consigne a été relue en ligne. Sur un second AVD, seule la session de l’acteur fictif dédié a été révoquée via Auth (204). La lecture du poste en session réelle passe de 200 à 403 avec le même JWT. Au retour au premier plan, la consigne disparaît et l’écran signale le refus. Le remplacement V1→V2 par publication concurrente, le retrait du poste et le retrait d’appartenance restent ouverts. |
| R10 · Android FR/EN et cycle de vie | **Base validée sur émulateur.** APK installé, activité lancée à froid, texte et format de date vérifiés en anglais et français. Passage en arrière-plan confirmé, retour à chaud et relecture en français et anglais. Rejeu complet des cas R07–R09 et notifications en application fermée non attestés. |

Qualité d’image de la caméra et comportement du scanner avec un QR imprimé, connexion BLE/USB, gestes sur écran et contraintes d’atelier, notifications et restrictions d’arrière-plan de l’appareil cible demandent un test matériel. L’émulateur apporte une preuve fonctionnelle pour démarrage, navigation, Auth/PostgREST, changement de réseau et reprise de l’activité. Les preuves historiques AX-01, R04 et décision client PPAP restent acquises. Le test Auth par courriel reste ouvert. **NO GO Production.**

[État réseau Android et cycle de vie](https://developer.android.com/develop/connectivity/network-ops/reading-network-state).
