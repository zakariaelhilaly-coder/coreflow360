# Mise en service permanente du moteur MSA

Préparation pour un hôte Linux d’équipe approuvé. Le moteur reste sur `127.0.0.1:8181` et utilise Python 3.12, le code du candidat validé et `backend/msa-python/requirements.txt`. Aucun hôte ni secret Cloud modifié.

## Hôte et proxy

1. Installer chaque version dans un dossier propre sous `/opt/qnexus-msa/releases/<sha>`, créer son environnement virtuel et installer les dépendances du dépôt. Faire pointer `/opt/qnexus-msa/current` vers la version à tester. Le compte de service `qnexus-msa` a uniquement les accès nécessaires en lecture.
2. Placer `MSA_ENGINE_TOKEN` dans le gestionnaire de secrets ou dans `/etc/qnexus-msa/engine.env` avec droits de lecture limités à l’administration. Utiliser un token aléatoire de 32 caractères au minimum. Éviter les arguments de ligne de commande et les journaux de corps HTTP.
3. Superviser le moteur avec l’unité suivante. Le terminateur TLS d’équipe relaie uniquement `POST /v1/analyze` sur l’URL HTTPS stable, conserve le Bearer et limite la taille du corps à 2 000 000 octets et la concurrence selon les capacités de l’hôte. Conserver `GET /health` pour la supervision locale.

```ini
[Unit]
Description=Q-NEXUS MSA Python
After=network.target

[Service]
User=qnexus-msa
Group=qnexus-msa
WorkingDirectory=/opt/qnexus-msa/current
EnvironmentFile=/etc/qnexus-msa/engine.env
ExecStart=/opt/qnexus-msa/current/.venv/bin/python -B backend/msa-python/server.py
Restart=on-failure
NoNewPrivileges=true
PrivateTmp=true
ProtectHome=true
ProtectSystem=strict

[Install]
WantedBy=multi-user.target
```

## Acceptation et retour

- Vérifier la santé locale, le certificat et la réponse de refus sans jeton sur l’URL stable. Depuis un client interne, vérifier un calcul fictif correspondant aux résultats de référence du moteur. Garder les mesures et le token hors des traces.
- Après validation, configurer dans les secrets Edge de `q-nexus-test` l’URL HTTPS complète de `/v1/analyze` et le même `MSA_ENGINE_TOKEN`. Vérifier un recalcul officiel de recette via une vraie session Auth, de la fonction Edge au moteur. Corréler le résultat et l’audit sans exposer les données.
- Conserver la version précédente de l’hôte et le jeu URL/token précédent dans le gestionnaire de secrets. En cas d’échec, revenir à cette version et à sa configuration, puis vérifier la santé et le parcours Edge.

[Contrat et dépendances du moteur](../backend/msa-python/README.md)

## Option sans carte pour la recette

Render annonce un service web Docker gratuit sans carte. Il se met en veille après 15 minutes sans trafic. Un démarrage à froid peut dépasser les 15 secondes de délai Edge. Avant une recette, appeler `/health` et attendre HTTP 200. Cette option convient à la démonstration sur données fictives et n’offre pas une disponibilité continue. [Offre Docker](https://render.com/hosting/docker) · [Limites Free](https://render.com/docs/free)

Sur l’espace Render autorisé, créer un service web Docker Free et sélectionner la branche `test/mission-013-1`. Utiliser `backend/msa-python` comme contexte de build et `Dockerfile.render` comme Dockerfile dans ce contexte. Définir le health check `/health`, le port `10000` et `MSA_ENGINE_TOKEN` dans les secrets du service. Le proxy du conteneur publie uniquement `/health` et `/v1/analyze`, conserve le Bearer et garde Python en écoute sur la boucle locale. Le proxy n’enregistre pas les requêtes.

Après déploiement, prendre l’URL HTTPS stable de Render, vérifier la santé et le refus sans token, puis renseigner cette origine et le même token dans les secrets Edge de `q-nexus-test`. Sélectionner une étude fictive analysable du projet Atlas. Le contrôle `./scripts/check-0132-sessions.ps1 -MsaStudy <UUID>` ouvre une vraie session Qualité et exige une réponse d’analyse Edge réussie. Les résultats du moteur restent hors Git.

Le build local a atteint l’installation des dépendances puis Docker Desktop a signalé que son stockage BuildKit était en lecture seule. L’image et le calcul Cloud restent à valider sur l’hôte. Aucun service ni secret distant créé.
