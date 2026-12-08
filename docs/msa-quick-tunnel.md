# Recette MSA avec un Cloudflare Quick Tunnel

Le script Windows crée un accès HTTPS temporaire réservé à **q-nexus-test**. Il suppose des études fictives déjà préparées dans ce projet et une session Supabase CLI active. Il ne requiert ni compte Cloudflare ni installation Windows en tant que service. Une exécution interrompt le tunnel au terme de la durée demandée ou à réception du fichier d’arrêt.

```powershell
./scripts/start-msa-quick-tunnel.ps1 `
  -Python 'C:/chemin/environnement/Scripts/python.exe' `
  -Cloudflared 'C:/chemin/cloudflared.exe' `
  -Supabase 'C:/chemin/supabase.exe' `
  -StudyIds '<uuid-etude-fictive>,<uuid-autre-etude-fictive>' `
  -Minutes 10
```

Installer les dépendances dans l’environnement virtuel Python décrit dans le [guide du moteur](../backend/msa-python/README.md). Utiliser le binaire officiel de Cloudflare et vérifier son SHA-256. Garder le port 8181 libre. Le script démarre le processus exclusivement sur `127.0.0.1:8181`, vérifie les refus 401 et 413 et contrôle le chemin HTTPS avant de renseigner les secrets. Le token de 48 octets est généré à chaque exécution. Les processus gérés et les trois secrets temporaires sont supprimés à la fermeture, y compris en cas d’erreur traitée. Une terminaison forcée de Windows ou du processus PowerShell peut empêcher le bloc de nettoyage de s’exécuter. Vérifier alors l’absence des trois secrets MSA et l’arrêt des deux processus avant une nouvelle recette.

La fonction Edge ne transmet au Quick Tunnel que les études autorisées par `MSA_ENGINE_DEMO_STUDIES`. La liste contient uniquement les UUID des études fictives ciblées. L’URL change à chaque exécution. Ce dispositif sert à la recette et à la démonstration. [Documentation Cloudflare Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

## Collecte des méthodes complémentaires

| Méthode | Colonnes et ordonnancement |
|---|---|
| Biais | Une pièce et un opérateur. Référence numérique constante. Répétitions continues à partir de 1. |
| Linéarité | Un opérateur, six observations minimum, trois niveaux de référence numériques distincts minimum. |
| Stabilité | Une pièce et un opérateur. Répétitions continues numérotées dans l’ordre de collecte. |

Les méthodes à mesures numériques emploient l’unité définie pour l’étude. Les graphiques par opérateur présentent les moyennes et les étendues observées. Les limites individuelles de stabilité sont calculées par le moteur.
