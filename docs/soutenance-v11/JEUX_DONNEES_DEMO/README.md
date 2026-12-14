# Jeux fictifs

Les dossiers phase-i et phase-ii contiennent des CSV sans en-tête. Chaque fichier contient un seul sous-groupe de trois mesures en mm séparées par des points-virgules, compatible avec l’import SPC unitaire. La Phase I fournit 25 sous-groupes. La Phase II fournit 15 sous-groupes dont le 10ᵉ présente un déplacement net, à confirmer seulement sur une configuration officiellement activée. Le fichier R&R est une feuille de travail pédagogique de 10 pièces × 3 opérateurs × 3 répétitions, prévue pour une saisie guidée. Il ne constitue pas un fichier d’import MSA validé. Aucun de ces CSV ne vaut reçu de confirmation.

## Calcul indépendant sur la phase I

Avec 25 sous-groupes de trois valeurs, la moyenne globale vaut 12,000200 mm et l’étendue moyenne 0,006000 mm. Avec A₂ = 1,023, D₃ = 0, D₄ = 2,574, les limites de référence sont 11,994062 / 12,006338 mm sur X̄ et 0 / 0,015444 mm sur R. Les limites serveur coïncident à 0,000003 mm près. Le léger écart sur R provient de la précision des constantes.

Pour des spécifications de 11,95 à 12,05 mm, d₂ = 1,693 donne Cp ≈ 4,703 et Cpk ≈ 4,684. L’écart type global échantillonnal de 0,004037 mm donne Pp ≈ 4,128 et Ppk ≈ 4,112. Ce calcul porte sur les données de référence Phase I. Le sous-groupe 10 de Phase II donne X̄ = 12,040 mm, au-delà de la limite de contrôle, avec les trois mesures dans les spécifications. Deux signaux ont été produits par le moteur.

SG-10.xlsx contient la même ligne que phase-ii/SG-10.csv. Éviter de reconfirmer cette mesure en soutenance sauf si l’objectif est de montrer le flux de saisie et l’apparition d’un nouvel événement.