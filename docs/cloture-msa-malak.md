# Clôture collaborative MSA

Base officielle `ec9051b`. Proposition de Malak `807d3ec`. Le moteur Python conserve la responsabilité du calcul publié. Le moteur TypeScript de Malak et les deux jeux indépendants sont utilisés pour la comparaison de recette.

## Réutilisation et collisions

| Proposition de Malak | Adaptation |
|---|---|
| Parc et qualification | Le parc officiel et ses routes existantes sont conservés. Une migration expose une voie de qualification interne pour SPC avec la permission d’acquisition et garde le droit MSA sur la RPC publique. Le contexte continue d’utiliser méthode de mesure, domaine, révision, instrument et date. |
| Certificats et échéances | Réservation nominative sur le bucket privé existant, contrôle des métadonnées et de la taille, finalisation liée à l’instrument, puis utilisation du téléchargement autorisé existant. L’outbox de préparation des échéances est idempotente. Aucun envoi externe activé. |
| Critères | Versionnement différentiel par projet/méthode avec une ligne immuable motivée. Le rattachement à une décision approuvée, les seuils métier et la présentation restent à valider. |
| SQL et workflows | La proposition ajoute des colonnes déjà présentes comme `instrument.unite`, introduit un profil et un domaine privés, et remplace des étapes de publication par un modèle d’approbation différent. Adoption complète différée. Les propositions ne sont pas appliquées en bloc. |
| Recette | Jeux croisé et attributif repris. Les tests de Smart Gate portent sur le contrat réellement appelé dans la transaction, sans reprendre les hypothèses de signatures du candidat. |

## Comparaison statistique

R&R ANOVA avec interaction conservée sur le jeu croisé, 57,735026919 % de variation d’étude, 84,852813742 % de tolérance, ndc 1. Moyenne-étendue, 50,683402998 % et ndc 2 dans les deux moteurs. La variation de tolérance vaut 93,820968477 % avec d₂ arrondi à 1,128 en TypeScript et 93,789441997 % avec la constante intégrée en Python. Les trois dimensions de ce jeu valent 2, ce qui laisse le rapport de variation et ndc inchangés. La convention d₂* et le pooling ANOVA facultatif Python peuvent produire des écarts sur d’autres jeux.

Accord agrégé à la référence 81,25 %, κ de Cohen 0,625. Accord inter sur ce jeu 62,5 %. Le candidat TypeScript présente le Fleiss groupé (5/21) aux niveaux intra/inter. Python rend également la comparaison de Cohen par paires avec marges propres et le Fleiss agrégé inter. Python exige des références complètes lorsqu’elles sont renseignées. TypeScript garde les pièces non référencées dans les accords intra/inter. Ces différences de sortie restent explicites et le moteur officiel n’est pas ajusté pour reproduire les conventions concurrentes.

## Recette restante

Valider le dépôt et la signature du PDF à travers Supabase Storage, le workflow des critères, les domaines versionnés et la vérification des preuves enregistrées tardivement. La migration enregistre une date de dépôt pour les nouveaux étalonnages. Les anciennes preuves gardent leur état historique. Les Quick Tunnels restent réservés aux études fictives autorisées sur `q-nexus-test`.
