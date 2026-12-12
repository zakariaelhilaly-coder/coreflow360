# Soutenance Q-NEXUS V1.0

## Préparer les deux écrans

- Web. Ouvrir le [Preview vérifié 8e28c10](https://q-nexus-recette-am7ymy2rt-zakariaelhilaly-coders-projects.vercel.app) et se connecter avec le rôle de démonstration Qualité. Sélectionner Atelier Atlas, Client Démo A.
- Android. Utiliser l’AVD AOSP 33 de recette créé sur D: et le compte fictif Opérateur. L’APK de démonstration est signé v2. Le manifeste et son empreinte figurent dans le [rapport](mission-017-livraison.md). Garder le code de déverrouillage et les identifiants dans leur canal local.

```powershell
$tooling = Join-Path ([Environment]::GetFolderPath('UserProfile')) 'OneDrive/Bureau/Q-NEXUS-tooling'
$adb = Join-Path $tooling 'mobile-sdk/android-sdk/platform-tools/adb.exe'
$apk = 'D:/Q-NEXUS-runtime-013/release-v1/Q-NEXUS-v1.0-recette-android.apk'
Get-FileHash -LiteralPath $apk -Algorithm SHA256
& $adb devices -l
# 5560 désigne l’AVD auxiliaire de recette. Vérifier l’identifiant affiché.
& $adb -s emulator-5560 install -r $apk
& $adb -s emulator-5560 shell am start -W -n com.coreflow360.app/.MainActivity
```

## Démonstration connectée en 12 minutes

| Temps | Manipulation | Preuve à montrer |
| --- | --- | --- |
| 0–2 min | Command Center, contexte Atlas, Digital Thread. | Les six Core Tools et le périmètre actif. |
| 2–7 min | Suivre AX-01 de la caractéristique APQP et du contrôle PFMEA jusqu’au Plan prototype. Ouvrir la qualification MSA publiée, l’étalonnage et le sous-groupe SPC. Terminer sur l’élément 7 du dossier PPAP de la chaîne. | Même preuve MSA consommée par la mesure, même version du Plan figée dans l’élément 7. Le biais Atlas de 0,02 est un calcul de recette distinct. |
| 7–10 min | Ouvrir le dossier PPAP historique Safe Launch V1 avec Qualité. Montrer le PSW approuvé, le PDF marqué « SIGNATURE FICTIVE — RECETTE » et son empreinte, puis l’historique des décisions. | Vérification par un autre acteur, intérim avec limites, décision finale et révocation. Garder le PDF privé. Le mandat révoqué reste révoqué. |
| 10–12 min | Android, Plan de surveillance, Contrôles au poste, TOUR-1. Après lecture, couper Wi-Fi et données de l’AVD. Montrer le relevé daté, puis reconnecter et revenir à l’écran. | Qualification à revérifier durant la coupure et relecture après reconnexion. Expliquer pourquoi la lecture privée à froid reste verrouillée. |

Montrer les résultats et pièces déjà acquis. La démonstration ne requiert pas de nouvelle publication, de décision PPAP, de courriel ou de modification d’habilitation.

## Repli hors réseau

Dans PowerShell, lancer le worktree historique de démonstration locale. Il démarre l’environnement et la fixture AX-01 de démonstration sur ce poste. Garder le terminal ouvert pendant la présentation.

```powershell
& 'D:/Q-NEXUS-soutenance-013/scripts/start-soutenance-013.ps1' -NoBrowser
```

Ouvrir [le Command Center local](http://127.0.0.1:4196/espace). Indiquer à l’oral le mode local et réserver les preuves Auth, Edge et PPAP Cloud au rapport et au Preview. Les [limites de conformité](matrice-cdc-v05-livraison.md) distinguent recette sur émulateur, matériel physique et points ouverts.

Repli local vérifié sur le worktree 27f777d. PostgreSQL local à 41 migrations avec AX-01 chargé, calcul MSA synthétique authentifié réussi, puis `/espace` HTTP 200. Les services locaux ont été arrêtés proprement après le contrôle.
