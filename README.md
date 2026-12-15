# Q-NEXUS

**Six Core Tools. One Connected Platform.**

Q-NEXUS est une application web et mobile de digitalisation des six Core Tools développée par une équipe de cinq étudiants en Génie Industriel à l’ENSA Kénitra. Les identifiants techniques du dépôt, du projet Supabase et de Capacitor conservent leur nom d’origine.


## Livraison universitaire V1.1

[Ouvrir Q-NEXUS](https://q-nexus-recette-git-feat-3cd3fc-zakariaelhilaly-coders-projects.vercel.app/connexion) · [Consulter les sources du rapport](docs/LIVRAISON_QNEXUS/00_INDEX.md)

Avec le profil **Responsable qualité**, sélectionner **Atlas Precision Industries**, **Usine de Kénitra**, puis **AX-01 — Axe de guidage**. Suivre les caractéristiques du projet APQP jusqu’aux risques AMDEC, au plan de surveillance, à la qualification MSA et aux cartes SPC. Le dossier PPAP réunit les preuves disponibles aux éléments 6, 7 et 8. La décision client reste ouverte.

Les données industrielles sont fictives. Cette version universitaire Web et Android utilise Supabase et Capacitor. Les accès sont transmis séparément. Les rapports antérieurs conservent les appellations historiques.

## Démarrer sur chaque poste

Installer Git et Node.js 26. Le dépôt est privé. Chaque membre doit accepter l’accès GitHub avec son propre compte. Pour la première installation, cloner la branche commune.

```sh
git clone --branch develop https://github.com/zakariaelhilaly-coder/coreflow360.git
cd coreflow360
```

Pour une copie existante, enregistrer ou mettre de côté le travail local sur sa branche avant de synchroniser la branche commune.

```sh
git fetch origin
git switch develop
git pull --ff-only origin develop
```

Depuis la racine du dépôt, installer les versions du verrou et lancer Vite.

```sh
npm ci
npm run dev
```

Ouvrir l’adresse locale indiquée par Vite. `npm ci` installe les versions du fichier `package-lock.json`. Si PowerShell bloque les scripts npm, employer `npm.cmd` et `npx.cmd` à la place de `npm` et `npx`. Cette étape fonctionne sans configuration Supabase.

## Configurer Supabase en local

Dans le tableau de bord Supabase, ouvrir le projet `coreflow360-dev` puis **Connect**. Copier **Project URL** et **Publishable key** dans `.env.local` à la racine du dépôt. Si le fichier est absent, le créer à partir de `.env.example`.

```dotenv
VITE_SUPABASE_URL=https://<reference-projet>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Le fichier `.env.local` est ignoré par Git. Les variables `VITE_` sont intégrées au code livré au navigateur. Utiliser exclusivement la clé publiable. Redémarrer Vite après toute modification de ce fichier.

Exécuter `npm run supabase:check` pour vérifier la réponse de l’API Auth avec ces paramètres. Cette requête ne nécessite ni compte ni table. Sans configuration, l’écran de connexion reste visible et indique que le service est indisponible.

La migration du schéma partagé est déjà appliquée sur `coreflow360-dev`. Chaque personne utilise son propre compte applicatif et doit obtenir un profil et une appartenance actifs. L’accès au dépôt GitHub et l’accès à l’espace Q-NEXUS sont attribués séparément.

## Connexion et récupération du mot de passe

`/connexion` ouvre l’interface FR/EN. L’accès à `/espace` exige une session Supabase, un profil actif et une appartenance active. Les comptes et affectations sont provisionnés par l’administration. Les politiques RLS restent responsables des accès aux données.

Pour recevoir un lien de récupération utilisable, autoriser l’URL exacte de retour `<origine-de-l-application>/reinitialiser` dans **Authentication → URL Configuration → Redirect URLs** sur Supabase. En local, utiliser par exemple `http://localhost:5173/reinitialiser` si Vite est ouvert à cette adresse. Démarrer la demande et ouvrir le lien dans le même navigateur et sur la même origine pour que Supabase puisse terminer l’échange PKCE. La réception du courriel nécessite un compte avec une boîte de recette et un service d’envoi autorisé pour cette adresse.

## Administration des utilisateurs

`/administration/utilisateurs` nécessite le droit de gestion des comptes à l’échelle du site choisi. La migration `20261207000500_administration_nexqual.sql` définit les RPC d’administration et le contexte autorisé. Elle est appliquée à `coreflow360-dev`. Les protections navigateur facilitent la navigation. Les RPC vérifient la session, les droits et les périmètres PostgreSQL à chaque écriture.

L’administrateur peut activer une appartenance après confirmation du compte, suspendre cette appartenance et attribuer ou retirer un des huit rôles existants sur son site. La suspension d’une appartenance requiert le droit de gestion de tous les sites où le membre a des affectations dans cette entreprise. Elle préserve ses autres entreprises. Pour un membre sans affectation, la modification revient à l’invitant ou à un administrateur de tous les sites de l’entreprise. L’administrateur ne peut pas modifier ses propres affectations.

La version commune laisse l’invitation par courriel désactivée dans l’interface et sur le serveur en attendant la validation de la réception et de l’acceptation du lien. L’activation après recette nécessite `VITE_QNEXUS_EMAIL_INVITES=true` au build et `QNEXUS_EMAIL_INVITES=true` côté Edge. Ces indicateurs ne confèrent aucun droit d’administration.

Pour finaliser l’e-mail d’invitation, configurer `NEXQUAL_APP_URL` côté serveur avec l’origine de l’application accessible à l’invité. La fonction déployée sur `coreflow360-dev` utilise actuellement l’origine locale de recette `http://127.0.0.1:4186`. Autoriser l’URL de retour `/invitation` dans les redirections Auth et configurer le modèle **Invite user** pour diriger vers `{{ .RedirectTo }}?token_hash={{ .TokenHash }}`. Le navigateur échange le jeton d’invitation et ouvre la création du mot de passe. Un compte Auth existant reçoit une appartenance en attente et conserve son identifiant. Ce cas a été vérifié sur le Cloud et ne déclenche pas un second courriel Auth. La réception et l’acceptation du courriel par un nouveau compte restent à valider. Si la création Auth réussit et que le droit d’administration est retiré avant l’enregistrement, PostgreSQL refuse l’appartenance.

Exécuter `supabase/tests/database/mission_004_2.sql` après les migrations et le seed sur une base jetable. Le test couvre l’isolation société/site/projet, l’activation, la suspension avec une session déjà ouverte, les refus d’auto-attribution et l’enregistrement idempotent.

## Vérifier une modification

| Commande | Usage |
| --- | --- |
| `npm run lint` | Vérifier le code avec Oxlint. |
| `npm test` | Lancer les tests Vitest une fois. |
| `npm run test:watch` | Relancer les tests pendant le développement. |
| `npm run build` | Vérifier les types puis compiler dans `dist/`. |
| `npm run preview` | Prévisualiser localement le résultat après compilation. |
| `npm audit` | Consulter les avis de sécurité des dépendances avec accès au registre npm. |

Tailwind CSS 4 passe par le plugin Vite. Les couleurs partagées sont définies dans `src/index.css`. La configuration shadcn/ui se trouve dans `components.json` et les composants réutilisables dans `src/components/ui/`. L’alias `@/` cible `src/` dans TypeScript, Vite et Vitest.

## Synchroniser Android

```sh
npm run build
npx --no-install cap sync android
```

La synchronisation copie les ressources web et actualise les plugins du projet Android. Pour compiler et tester un APK, configurer le JDK 21 et le SDK Android API 36, puis ouvrir `android/` dans Android Studio ou exécuter `./gradlew assembleDebug` depuis ce dossier (`.\gradlew.bat assembleDebug` sous Windows). Conserver l’override npm de `tar` en attendant la validation d’une éventuelle alternative.

## Travailler en équipe

Créer les branches `feature/*` depuis `develop`, relire les changements et exécuter les vérifications avant intégration. `main` sert aux versions stables. Le tag local `mission-002-base` marque le point de restauration avant cette mission. Respecter les règles d’accès, d’architecture et de validation de l’équipe. [AGENTS.md](AGENTS.md) · [Audit initial](docs/AUDIT_INITIAL_V05.md)
