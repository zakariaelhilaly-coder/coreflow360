# Mission 015 — Circuits PPAP officiels

Base intégrée 10dcc8c. Trois migrations différentielles : 20261213001100, 20261213001200 et 20261213001300. Les 41 migrations historiques restent intactes.

- **Habilitations** — l’administrateur habilité sélectionne un dossier du site et accorde ou révoque l’habilitation du chef de projet depuis l’administration. Le chef mandaté désigne ensuite un responsable autorisé depuis le dossier. Une révocation retire également le mandat Plan aval sans altérer les preuves historiques.
- **PSW** — le circuit interne reste celui de Malak. Sur une version approuvée, déposer le PDF signé par le canal convenu. Le serveur garde les octets privés et calcule leur SHA-256. Un vérificateur distinct du déposant télécharge le document et atteste la conformité de la signature et de la version exacte affichée. Le contrôle est une vérification humaine consignée. Il ne revendique pas de validation cryptographique PAdES. L’activation du partage officiel exige un PDF vérifié.
- **Représentant client** — le partage existant fige version, destinataire, pièces et échéance. L’administrateur accorde le mandat. Le lien de soumission demande une session et le serveur revalide le mandat à chaque lecture et décision. Après révocation ou expiration, le partage devient inaccessible au représentant. L’approbation intérimaire requiert conditions, actions et limite de quantité ou de temps. Le rejet est motivé. La décision finale et l’historique sont immuables.

## Vérifications locales

Les trois migrations et scripts/test-015-ppap.sql ont passé sur une copie PostgreSQL 17 jetable des 41 migrations et des données fictives AX-01. Le scénario couvre l’administrateur de site, le chef habilité, les refus de mandat, la séparation déposant/vérificateur, le rejet d’une empreinte différente, le refus du tiers, l’intérim borné, la décision finale et la révocation. Le harnais SQL reproduit les sessions locales et prépare une version interne déjà approuvée pour ces contrôles.

Vitest : 136/136, dont trois tests des nouveaux formulaires. Build réussi. Lint réussi avec deux avertissements préexistants dans le Plan de surveillance. Recette Cloud PPAP et vérification d’un PDF métier signé restent à réaliser.
