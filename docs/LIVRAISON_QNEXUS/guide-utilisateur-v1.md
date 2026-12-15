# Guide utilisateur Q-NEXUS V1.0

Les données de soutenance Atlas sont fictives. La recette web utilise q-nexus-test. Le candidat et les résultats réels figurent dans le [rapport de livraison](mission-017-livraison.md).

## Se connecter

1. Ouvrir le candidat Preview avec un compte autorisé, puis choisir le contexte entreprise, site et projet.
2. Pour activer un compte invité, ouvrir son lien et choisir son mot de passe. Pour réinitialiser, lancer une seule demande et ouvrir le courriel dans le même navigateur. Une réponse 429 impose de laisser passer le quota d’envoi.
3. Pour la démonstration, demander les accès au responsable de recette. Les identités indiquées ci-dessous désignent des rôles. Les mots de passe restent dans le coffre local.
4. Changer FR/EN dans l’interface. Après une suspension, la session existante doit perdre l’accès aux ressources Atlas.

## Dérouler AX-01

| Profil | Parcours |
| --- | --- |
| Chef de projet | Ouvrir APQP, sélectionner le projet, le produit et la révision exacte de la caractéristique. Lire phases, livrables et jalons. |
| Méthodes | Ouvrir la PFMEA approuvée. Suivre le contrôle vers la ligne de Plan issue de la source. |
| Qualité | Ouvrir le passeport du comparateur fictif, puis afficher l’étalonnage et l’étude MSA applicable. Comparer la révision, l’instrument, la méthode et le domaine. |
| Opérateur | Dans Atelier, sélectionner le poste et l’ordre fictif autorisés. Ouvrir la ligne effective, entrer le sous-groupe et distinguer le statut provisoire de la confirmation serveur. |
| Qualité PPAP | Ouvrir le dossier AX-01 distinct. Relire l’élément 7 et sa version Plan figée. Dans le dossier historique, montrer séparément le PSW approuvé et le PDF de recette dont le SHA-256 a été vérifié. |
| Administrateur, client | Pour la recette PPAP client, l’administrateur mandate un auditeur externe sur la version et le partage exacts. Le représentant se connecte, lit le document, rend une décision intérimaire bornée puis une décision finale. La révocation ferme le partage à la session existante. |
| Équipe | Dans le Command Center et le Digital Thread, utiliser la même révision de caractéristique et suivre les références exactes. |

## Android et hors ligne

Installer l’APK de recette après vérification de son empreinte. Au premier démarrage, se connecter en ligne et synchroniser son périmètre. Une donnée provisoire hors ligne apparaît dans la file et doit garder son statut jusqu’à confirmation. À la reconnexion, l’application revalide la session, le Plan, le moyen et les droits. Ne pas compter une ligne provisoire comme un résultat serveur. Le démarrage privé à froid hors réseau reste soumis à la revalidation de session et au déverrouillage du coffre.

Les tests physiques couvrent R07 cache et rappel, R08 arrêt et redémarrage hors ligne, R09 reconnexion et retrait d’accès, R10 FR/EN et arrière-plan. Relever appareil, version Android, APK, compte, heure et statut de confirmation. L’APK est signé en mode debug pour installation de recette.
