# Proposition à valider — RPC APQP et PPAP (M03)

**Statut :** proposition locale pour revue de Zakaria. Aucun SQL n’a été appliqué à une base locale ou distante. Le fichier SQL associé contient le delta de schéma proposé ; les signatures RPC sont des contrats de conception, pas encore du SQL exécutable. Ne pas ajouter ces fichiers aux migrations exécutables avant validation des décisions ci-dessous.

## Vérifications du socle

- Les migrations `20261207000100` à `20261207000500` donnent aux clients authentifiés des lectures filtrées par RLS. Les droits de mutation des tables sont révoqués pour `authenticated`; seul `service_role` reçoit les privilèges directs.
- Le catalogue RBAC définit `apqp`: Chef `RCUV`, Qualité `R`, Atelier `R`, Auditeur `R*`, Consultant `R*`. Il définit `ppap`: Qualité `RCUV`, Chef `R`, Auditeur `R*`, Consultant `R*`. `coreflow_private.autorise(...)` permet de contrôler le contexte et les droits depuis un RPC `SECURITY DEFINER`.
- Les triggers `journaliser` inscrivent déjà les mutations des tables en audit append-only. `revision_caracteristique` est immuable dès `approuve` ou `publie`.
- Le workflow générique est porté par `document`, `version_document`, `approbation`. L’approbation d’une version exige une vérification et une approbation acceptées par deux utilisateurs habilités distincts. Le trigger contrôle également le type du document PPAP.
- Le schéma APQP actuel n’a pas de RPC d’écriture. `projet` ne porte pas de responsable ou d’échéance. `phase`, `livrable` et `jalon` n’ont pas de dates réelles. `jalon.signature` est un JSON opaque sans lien vers le workflow générique.
- PPAP n’a pas de RPC d’écriture. L’exigence client par catégorie/niveau, la décision client et la version courante du dossier ne sont pas conservées. Les contraintes composites actives lient déjà le dossier à son document/projet, les éléments à leur version/projet et les preuves à leur élément/projet ainsi qu’à la version documentaire/projet. Ne pas reproposer ces FK ; le lien dossier-version doit en revanche relier explicitement la version au document du dossier. Les preuves doivent aussi être autorisées et visibles dans le périmètre métier. Les 18 éléments sont vérifiés à l’approbation, mais aucune fonction ne les crée ni n’associe les preuves.

## Contrat de sécurité proposé

Expose des fonctions `public.*` avec `SECURITY DEFINER`, `SET search_path = ''`, exécution accordée uniquement à `authenticated`, et refus de toutes les mutations directes. Chaque RPC doit :

1. Rejeter une session absente (`auth.uid() is null`).
2. Résoudre entreprise/site/projet depuis les lignes existantes, sans faire confiance à un identifiant de périmètre envoyé seul par le client.
3. Appeler `coreflow_private.autorise(...)` avec le module (`apqp`/`ppap`) et l’action exacte (`C`, `U`, `V`).
4. Vérifier l’appartenance active et que chaque responsable proposé est membre actif et affecté au même site/projet.
5. Effectuer la mutation complète dans une transaction ; ne jamais donner `service_role` au navigateur.
6. Laisser les triggers d’audit enregistrer les valeurs avant/après. Ajouter un motif obligatoire aux commandes mutantes et relier ce motif au journal (voir delta ci-dessous).

### RPC APQP proposés

| RPC | Action / invariants |
|---|---|
| `apqp_creer_projet(site, produit, client, modele, responsable, debut, echeance, motif)` | `apqp:C` sur le site ; produit, site et modèle dans la même entreprise ; responsabilité affectée ; crée le projet et les phases 1–5 dans une seule transaction. Le modèle doit être publié/autorisé et figé. |
| `apqp_modifier_projet(projet, champs, motif)` | `apqp:U` dans le projet ; liste blanche de champs ; protège les clés de périmètre et l’historique. |
| `apqp_modifier_phase(phase, responsable, debut, echeance, debut_reel, fin_reelle, statut, motif)` | `apqp:U` ; confirme que la phase appartient au projet autorisé ; contrôle dates et responsable. |
| `apqp_creer_ou_modifier_livrable(projet, phase, livrable?, responsable, echeance, date_reelle, statut, motif)` | `apqp:C` à la création, `apqp:U` à la modification ; vérifie le couple phase/projet ; pas de déplacement inter-projet. |
| `apqp_creer_ou_modifier_jalon(projet, phase, jalon?, checklist, decision_proposee, commentaire, reserves, echeance, motif)` | `apqp:C/U` ; checklist validée côté serveur ; crée ou met à jour uniquement un brouillon ; crée sa version de document `apqp` liée au jalon. |
| `apqp_soumettre_jalon(jalon, motif)` | `apqp:U` ; fige le snapshot du jalon et fait passer la version à `verification`. Toute correction après soumission crée une nouvelle version. |
| `apqp_decider_jalon(jalon, etape, decision, signature, motif)` | `apqp:V` ; acteur forcé à `auth.uid()` ; insertion append-only dans `approbation`; étape d’approbation distincte de la vérification, deux acteurs distincts ; la décision go/réserve/stop n’est publiée qu’après validation finale. |
| `apqp_creer_caracteristique(projet, reference, donnees_revision, motif)` | `apqp:C` ; crée l’identité stable et la révision 1 brouillon ; valide CC/SC/KC, nominal/LSL/USL, unité et variable/attribut. |
| `apqp_creer_revision_caracteristique(caracteristique, donnees, motif)` | `apqp:U` ; verrouille l’identité, incrémente le numéro, conserve les révisions approuvées/publiées et interdit la modification d’une révision figée. Chaque révision est liée à une version de document `apqp` et passe par le workflow commun. |

Pour faciliter l’audit, proposer `motif` obligatoire sur les RPC et une mise à jour rétrocompatible de `coreflow_private.journaliser()` qui utilise `current_setting('coreflow.audit_motif', true)` lorsque la ligne ne contient pas déjà `motif`/`justification`. Le RPC fixe ce paramètre avec `set_config(..., true)` avant les écritures ; aucune valeur de motif du client ne doit servir à contrôler une permission.

## Delta de schéma APQP proposé

- `projet`: `responsable_id` FK `utilisateur`, `debut_prevu`, `echeance`, `debut_reel`, `fin_reelle`.
- `phase`: conserver `debut`/`echeance` comme prévisionnels et ajouter `debut_reel`, `fin_reelle`.
- `livrable`: ajouter `date_reelle`.
- `jalon`: ajouter `date_reelle`, `commentaire`, `reserves text[]`, `decision_proposee` et un lien composite vers la version de document (`version_id, projet_id`). Garder `decision` et `signature` comme résultat final uniquement, alimentés après approbation.
- `jalon`: ajouter aussi `document_id`; lier le triplet version/document/projet pour empêcher de pointer vers un document d’un autre jalon. Une validation serveur impose `document.type = 'apqp'`.
- `caracteristique` et `revision_caracteristique`: relier l’identité stable à un `document_id` APQP et chaque révision à une version de ce même document (FK composite incluant projet/document). La nouvelle révision débute en `brouillon`; l’approbation met à jour son statut sans rouvrir l’historique.
- `dossier_ppap`: ajouter un lien versionné vers la version active, avec une FK composite `(version_id, document_id, projet_id)` vers `version_document`. Ne pas réajouter les FK actives de périmètre sur `dossier_ppap`, `element_ppap` ou `preuve_ppap`. Le RPC garantit que les 18 éléments et le snapshot appartiennent à la version du dossier. Garder `version_document` comme source de vérité.
- Index sur `projet(responsable_id)`, `projet(site_id,echeance)`, `phase(projet_id,echeance)`, `livrable(projet_id,echeance)` et `jalon(projet_id,echeance)`.

## Contrat modèle APQP à décider

La table `modele.contenu` est un JSON générique sans schéma. Avant l’instanciation des livrables, valider un format versionné, par exemple `contenu.apqp.schema_version = 1`, cinq phases ordonnées, des livrables par phase, libellés, offsets de dates et jalons. Les responsables ne doivent pas être copiés depuis le modèle. Le RPC refusera les modèles mal formés et copiera le contenu dans des lignes projet, afin que les évolutions du modèle ne changent pas les projets existants.

## Écritures PPAP à prévoir maintenant

### Contrats proposés (aucune signature RPC PPAP n’existe actuellement)

Créer des RPC avec `ppap:C/U/V` (donc réservé à Qualité selon la matrice actuelle), en s’appuyant sur les mêmes gardes et le workflow documentaire :

1. Création transactionnelle : créer le `document` PPAP, sa `version_document` brouillon, le `dossier_ppap` et exactement 18 éléments numérotés. Initialiser l’applicabilité depuis une configuration client/niveau publiée et versionnée, sans intégrer une matrice normative non approuvée.
2. Configuration des éléments : autoriser seulement le brouillon courant ; enregistrer applicabilité, état, commentaire et justification obligatoire de non-applicabilité. Bloquer le changement de numéro et les mutations après soumission.
3. Association de preuve : accepter une référence de document/version, jamais une URL ou clé Storage fournie par le client ; vérifier statut approuvé/publié, même projet, type et permission de lecture. Une preuve externe nécessite un flux de dépôt sécurisé côté serveur et une provenance externe tracée.
4. Complétude : calculer côté serveur les catégories applicables, preuves requises/manquantes, justifications, niveau et profil client. Renvoyer un résultat explicatif sans marquer le dossier soumis si une règle échoue.
5. Soumission : verrouiller le snapshot/éléments et passer la version en vérification via le workflow existant, dans une transaction auditée.
6. Vérification et approbation : utiliser les lignes `approbation` append-only et le garde existant pour imposer deux acteurs distincts autorisés. La décision de workflow interne ne vaut pas décision du client.
7. PSW : préparer les données et produire une version de document PPAP selon un gabarit approuvé ; ne considérer le PSW signé qu’après les validations autorisées. Le format, le signataire et la portée juridique restent à arbitrer.
8. Décision client : contrat séparé, conservant décision, date, acteur, commentaire et preuve/version source, sans confondre décision externe et approbation interne.
9. Audit : imposer un motif aux commandes mutantes, conserver auteur/contexte/avant-après par les triggers existants et empêcher toute modification des approbations ou versions figées.

Ajouter `version_id` au dossier et une FK composite vers la version de son document. Ajouter une configuration versionnée des exigences par client/niveau (18 numéros, applicabilité, caractère requis, preuves attendues et référence de source). Ajouter au dossier les données de décision client avec l’acteur et la preuve de décision, sans les confondre avec l’approbation interne. Le contenu PSW et la signature externe ne sont pas définis dans le MLD actuel.

## Décisions à faire valider avant migration exécutable

1. Schéma versionné du JSON des modèles APQP et règles de dates relatives.
2. Rôles habilités à attribuer les responsables : la matrice permet l’écriture APQP au Chef uniquement, alors que la définition métier associe aussi les responsables au niveau des livrables.
3. Sens exact des dates réelles de projet/phase/livrable/jalon et cohérence entre dates réelles et statuts.
4. Signature électronique : le MLD stocke un JSON et relie l’acteur par `approbation`, mais ne définit ni protocole cryptographique, ni preuve de consentement. La proposition réutilise la signature du workflow et ne prétend pas fournir une signature qualifiée.
5. Exigences applicables des 18 catégories PPAP selon client/niveau, règles de preuve et signataire PSW.
6. Maintien du droit `apqp:U` de Chef pour les caractéristiques, ou délégation explicitement approuvée à Qualité. Ne pas élargir la matrice implicitement.

## Recette avant intégration

Sur Supabase local uniquement : lecture/anonyme refusée, compte suspendu refusé, utilisateur inter-entreprise/inter-site/inter-projet refusé, Chef autorisé dans son périmètre, Qualité lecture APQP et création PPAP seulement, rôle Atelier en lecture APQP seulement, responsable non affecté refusé, modèle autre entreprise refusé, conflit de dates refusé, révision approuvée immuable, jalon incomplet/non signé non publiable, deux approbateurs distincts exigés, rejeu/erreur transactionnel sans écriture partielle, audit acteur/motif/avant/après vérifié, 18 éléments PPAP requis, preuve d’un autre projet refusée, et décision client séparée de l’approbation interne.

Les fichiers de tests doivent utiliser exclusivement la base locale jetable et des utilisateurs fictifs de test. Ne pas exécuter le seed ni cette proposition sur le projet Supabase distant.
