# Parcours Zakaria

SPC puis Atelier. Ouvrir un CSV unité. Expliquer la séparation phase I / phase II et l’exigence d’un Plan applicable. Séparer web, émulateur et matériel.

Voir le [guide commun](../GUIDE_MANIPULATION_SOUTENANCE.md) et la [recette](../RAPPORT_RECETTE_DEMO.md).

## Android

APK debug signé v2, construit depuis le candidat fcf10be, conservé hors Git sur le PC de soutenance.

~~~powershell
$sdk = "$env:USERPROFILE/OneDrive/Bureau/Q-NEXUS-tooling/mobile-sdk/android-sdk"
$apk = 'D:/Q-NEXUS-runtime-013/ui-v11/Q-NEXUS-v1.1-soutenance-fcf10be.apk'
Get-FileHash -LiteralPath $apk -Algorithm SHA256
& "$sdk/platform-tools/adb.exe" devices -l
& "$sdk/platform-tools/adb.exe" -s emulator-5562 install -r $apk
& "$sdk/platform-tools/adb.exe" -s emulator-5562 shell am start -W -n com.coreflow360.app/.MainActivity
~~~

Empreinte attendue : C81E244B0C44379CDBD618B60F9BF0E36F00DB3A89D602BD6A1B480A5199CA8E.

Préparer une session OPÉRATEUR valide en ligne avant le passage hors connexion. Pour une démonstration garantie du graphique et des deux alertes, garder l’onglet SPC du Preview ouvert.