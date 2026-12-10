# Mission 012 — Mobile, Smart QR et Offline First

La branche `feature/mobile-offline` part de `feature/quality-command-center@3ed8fe1`. La [PR #12](https://github.com/zakariaelhilaly-coder/coreflow360/pull/12) cible la branche de la PR #11. Le Plan M05.8B à 9ad6ac3 et APQP à f6f17c6 ont été chargés uniquement dans un assemblage local. Aucun accès Supabase distant et aucune intégration de PR.

## Audit et livraison

- Android conserve Capacitor 8, le package `com.coreflow360.app` et le nom Q-NEXUS. Java 21, Gradle 8.14.3, minSdk 24 et compile/targetSdk 36. Icônes et splash dérivent du logo existant. La permission caméra est demandée au scan. Le bouton retour repose sur l’historique Capacitor et le clavier utilise le redimensionnement Android. Les insets CSS de Capacitor 8 évitent de superposer le contenu aux barres système. [Configuration Capacitor 8](https://capacitorjs.com/docs/v8/config)
- L’atelier est une route privée projet, autorisée uniquement avec SPC R et C. Il utilise `spc_atelier` pour les sélections et `mobile_preparer_spc` pour la ligne applicable, l’OF, l’instrument, la révision, la fréquence, la méthode, le domaine et la preuve. La migration différentielle `20261213000100` ajoute cette seule projection en lecture après les migrations réservées.
- Le QR MSA `QNX-MSA:<uuid>` utilise le scanner existant, avec repli jsQR local et saisie manuelle. Le QR produit un identifiant validé et reste dans le périmètre de la sélection. Le passeport affiche le verdict, les dates et les restrictions du résolveur Smart Gate. [jsQR 1.4.0, licence Apache-2.0](https://www.npmjs.com/package/jsqr)
- La PWA précache l’enveloppe et les assets publics versionnés. Le worker utilise une liste fermée des assets générés par le build et ignore les requêtes d’API, les requêtes authentifiées et les URL avec paramètres. Les caches de versions précédentes sont supprimés à l’activation du nouveau worker, après libération de l’ancien par les onglets. L’installation web Android ou desktop dépend du navigateur.
- LocalStore v1 fournit les opérations `list` et `save` conditionnelle sur révision. Dexie porte la version web. Le pont local Capacitor v8 porte SQLite sous Android. Le pont est maintenu avec le dépôt, sans plugin SQLite tiers ni dépendance de licence additionnelle. [Plugins natifs locaux Capacitor](https://capacitorjs.com/docs/v8/android/custom-code)
- La file réutilise le payload exact et le service Edge `confirmer-spc`. Le calcul local utilise le moteur TypeScript épinglé. Les signaux provisoires correspondent au point isolé. Les règles de séries restent soumises à l’historique serveur.

## Politique hors ligne

Le profil, la session et les affectations restent vérifiés en ligne par les protections existantes. Le cache de preuve est en mémoire dans l’atelier déjà ouvert. Sa durée proposée est de cinq minutes, réduite à la première expiration de la preuve. Une revalidation Auth en échec peut écourter cette fenêtre. Une validation initiale au réseau est indispensable après redémarrage. La PWA redémarre sur son enveloppe publique si le réseau tombe.

Chaque coffre est isolé par compte, entreprise, site et projet. La phrase secrète utilisateur dérive une clé AES-GCM non persistée via PBKDF2. Android ajoute un chiffrement avec une clé générée dans Android Keystore et désactive la sauvegarde applicative. Les jetons Supabase existants ne servent ni au chiffrement ni à l’ouverture du coffre. La déconnexion et les changements de contexte démontent l’atelier et verrouillent le contenu. Les enregistrements chiffrés restent en quarantaine pour récupération par le même acteur autorisé. Une phrase oubliée exige une procédure de récupération distincte. Les données ne sont pas effacées automatiquement. Une révocation distante peut seulement être constatée au retour du réseau ou lors d’une revalidation qui aboutit.

Les nouvelles opérations stockent leur UUID, le périmètre, la configuration et le Plan exacts, la révision, l’instrument, la preuve, la date, la version du moteur et l’empreinte SHA-256. L’écriture conditionnelle réserve une opération avant envoi. Le transport revérifie l’identité et les droits, puis envoie avec le jeton du bon acteur. Les retries automatiques sont bornés et les conflits et refus restent consultables. La confirmation repose sur le résultat Edge validé et conserve l’UUID de confirmation. Les approbations, publications, réactions et pièces restent dans les workflows connectés. La mutation de réaction SPC existante ne fournit pas de contrat de rejeu UUID pour une file hors ligne.

## Matrice CDC et V0.5

| Exigence | Couverture 012 | Restant |
| --- | --- | --- |
| MOB-01, MOB-02, PDS-05 | Sélection poste/OF autorisée, passeport instrument, ligne applicable, fréquence et réaction SPC | QR poste/OF et raccordement des rappels M05.8B. Valider les formats avec Malak. |
| MOB-03, SPC-01, S03 | Saisie variable/attribut, résultat provisoire, preuve MSA exacte et confirmation Edge | Carte de série hors ligne et recette connectée. |
| MOB-04, SPC-01 | Contrat InstrumentAdapter maintenu et modes existants conservés | Matériel et protocole BLE/USB à valider. SPC-01 est M alors que MOB-04 classe BLE/USB S. Décision attendue sur le matériel et la couverture obligatoire. |
| MOB-05, MOB-06, MOB-09, S04 | Signal provisoire au point, consigne de réaction, lien SPC, alertes et outbox serveur existants | Réactions et justificatifs hors ligne après contrat idempotent. Push, rappels natifs et matériel non déclarés livrés. |
| MOB-08, TRA-05, S07 | File chiffrée durable, reprise navigateur, rejeu, conflit, refus, isolation et cache PWA public | Validation des droits réels et du parcours connecté sur appareil. Autorisation de démarrage privé hors ligne à froid toujours bloquée. |
| MOB-10 | APK debug installé et exécuté sur émulateur Android 33. PWA installée dans Chrome. | Essai sur appareil physique et parcours Auth/PostgREST. |

CDC p. 4–6 et V0.5 sections S03, S04, S07, stockage local et critères de recette.

## R06 à R10 et raccordement

- **R06** — Le chemin mobile réutilise le sélecteur d’applicabilité et la provenance de la ligne. PostgreSQL local couvre les permissions et le contrat Plan. Scénario atelier Auth/PostgREST à rejouer après M05.8B.
- **R07** — Cloisonnement, expiration et reprise testés en navigateur. Le rappel Plan et le cache de consignes de Malak restent dans son module.
- **R08** — Enveloppe PWA récupérée, écran de connexion conservé et file chiffrée inaccessible sans revalidation et déverrouillage.
- **R09** — Refus d’un accès révoqué, configuration/rejeu et reprise après coupure testés localement. La publication V2 avec plusieurs sessions réelles reste à jouer.
- **R10** — La compilation, l’installation et l’essai du pont natif sont vérifiés en émulation. Le parcours connecté FR/EN et l’essai physique restent à jouer.

## Lancement

- Atelier fictif · `npm run preview:mobile` sur [http://127.0.0.1:4185/](http://127.0.0.1:4185/). Choisir le poste e-Drive, la ligne MIC-105 et OF-318, vérifier la qualification et identifier l’instrument. Couper le réseau depuis la démo et enregistrer un sous-groupe. Toute confirmation de la démo est fictive.
- PWA locale · `npm run build`, puis `npm run preview -- --host 127.0.0.1 --port 4186 --strictPort`. Ouvrir une fois en ligne et utiliser le menu d’installation du navigateur. Le navigateur peut redémarrer sur le shell public après coupure.
- Android · Avec `JAVA_HOME` sur Java 21 et `ANDROID_HOME` sur le SDK, lancer `npm ci`, `npm run build`, `npx cap sync android`, puis `android\gradlew.bat -p android :app:assembleDebug`. Installer avec `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`. Le binaire debug généré localement est hors Git. Le build non configuré n’active aucun backend connecté.

## Captures

[Atelier et file hors ligne](screenshots/mission-012/atelier-hors-ligne-390.png) · [Passeport et caméra simulée](screenshots/mission-012/passeport-qr-390.png) · [Reprise de la file en anglais](screenshots/mission-012/synchronisation-390-en.png) · [Démarrage PWA hors ligne](screenshots/mission-012/pwa-hors-ligne-390.png).

[Démarrage natif sur émulateur Android 33](screenshots/mission-012/android-demarrage.png). Le build de test démarre sans configuration Supabase.

## Résultats locaux

- Vitest 85/85 sur 16 fichiers. Le candidat local avec Plan M05.8B et APQP passe 116/116 sur 20 fichiers. Lint et build réussis. L’assemblage maintient les deux avertissements React préexistants du Plan.
- PostgreSQL 17.12 valide la projection mobile, la preuve exacte, le refus anonyme et suspendu, et l’isolation. Les suites M05.8B, MSA, SPC, contrat appliqué puis Plan 20261210000500, APQP et Intelligence passent dans l’ordre réel des migrations. La confirmation, le rejeu de l’UUID et l’outbox sont couverts par les suites SPC existantes.
- Chrome à 390 px valide le passeport et la caméra sur flux virtuel, le refus de preuve manquante ou expirée, la saisie en coupure, le redémarrage du coffre, la confirmation fictive et FR/EN. La démo ne requiert aucun réseau externe.
- PWA installée par Chrome dans un profil isolé. Après redémarrage complet du navigateur et hors réseau, navigation froide vers l’atelier redirigée vers l’écran public de connexion. Les seize fichiers du cache appartenaient à l’application publique. Les sondes de ressources privées et d’authentification sont restées hors cache.
- Capacitor sync et Gradle assembleDebug exécutés séparément et réussis. Le paquet debug est signé, compileSdk 36, targetSdk 36, minSdk 24. APK local sous `android/app/build/outputs/apk/debug/app-debug.apk`, 5 366 924 octets, SHA-256 `4eecb29c4d53617f44847f346299da4a36dd0e9453cbaf06ac86db561755db4d`.

- APK installé sur un émulateur AOSP Android 33 avec WebView 101. La cible CSS Chrome 101 préserve le point de rupture mobile dans le build de production. Le pont SQLite et Android Keystore a réussi l’insertion conditionnelle, le refus d’un doublon et d’une révision périmée, l’isolation des partitions et la relecture après arrêt forcé. L’écran public est resté accessible hors réseau et l’atelier privé est resté bloqué. La recette a utilisé des enregistrements techniques fictifs. Les capteurs physiques, les gestes système et la réconciliation Cloud restent à vérifier.
