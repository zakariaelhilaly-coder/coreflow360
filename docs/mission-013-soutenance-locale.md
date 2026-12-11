# Soutenance Q-NEXUS — Windows hors connexion

Base validée `83f1bc772f33ad1fa33a958e71b8f85b83f0af25`. La branche `test/soutenance-013` contient seulement le lanceur et les adaptations d’aperçu. Aucun environnement distant n’est nécessaire.

## Démarrer

Sur le poste préparé, garder PowerShell ouvert durant la présentation.

```powershell
Set-Location -LiteralPath 'D:\Q-NEXUS-soutenance-013'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\start-soutenance-013.ps1
```

Ouvrir [Command Center](http://127.0.0.1:4196/espace) et utiliser le menu latéral pour APQP, AMDEC, Plan, MSA, SPC, PPAP et Digital Thread. Entrée dans la fenêtre du lanceur arrête les processus qu’il a créés. Le lanceur réutilise le cluster D: déjà préparé. Pour créer une autre base fictive, fournir un répertoire vide distinct avec `-Runtime`. Adapter `-Tooling` et `-Dependencies` uniquement si les prérequis sont à un autre emplacement. `-DatabaseOnly` prépare et vérifie la base puis s’arrête. `-NoBrowser` laisse l’ouverture manuelle.

## Données et portée

- PostgreSQL 17 natif sur `127.0.0.1:55483`. Les 41 migrations sont inscrites localement après exécution. Le harnais minimal Auth/Storage et le seed sont exclusivement fictifs. La base conserve le scénario SQL AX-01 de Malak, y compris le lien de l’élément 7 avec le Plan applicable.
- Le Plan affiche un instantané de la base locale, via les RPC SQL existantes, en lecture seule. Les cinq autres Core Tools et le Command Center/Digital Thread utilisent leurs démonstrations existantes. Présenter la chaîne de données cohérente AX-01 avec la preuve SQL. Les écrans de démonstration autonomes conservent leurs propres fixtures.
- Python MSA tourne sur `127.0.0.1:8181` avec un jeton de processus aléatoire. Le lanceur vérifie sa santé et un calcul réel de biais sur mesures fictives. L’écran de démonstration MSA conserve ses propres données. Les appels Auth, Edge et Storage Cloud sont hors de ce parcours local.
- Edge headless a rendu les huit écrans avec la résolution des noms externes bloquée. Aucune requête HTTP externe ni exception de page observée. La boucle locale reste nécessaire.

## Docker

Le client joint Docker Desktop 29.10.1. La lecture du stockage containerd a renvoyé une erreur d’entrée/sortie, après un build signalant un système de fichiers BuildKit en lecture seule. C: avait environ 1 à 2 Mio libres et D: suffisamment d’espace. La démonstration utilise D: avec PostgreSQL et Python natifs. Aucun prune, reset, déplacement de disque Docker ni suppression de données exécuté. La configuration Render est mise en pause pour cette soutenance.
