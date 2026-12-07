# CoreFlow 360

CoreFlow 360 est une application web et mobile de digitalisation des six Core Tools développée par une équipe de cinq étudiants en Génie Industriel à l’ENSA Kénitra. Le socle web affiche la page d’accueil et fournit les premiers composants partagés.

## Démarrer sur chaque poste

Installer Git et Node.js 26. Les vérifications de la Mission 002 utilisent Node 26.14.0 et npm 11.21.3. Ouvrir un terminal à la racine du projet partagé par l’équipe, où se trouve `package.json`, puis exécuter les commandes suivantes.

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

Exécuter `npm run supabase:check` pour vérifier la réponse de l’API Auth avec ces paramètres. Cette requête ne nécessite ni compte ni table. Le client dans `src/lib/supabase.ts` vaut `null` tant qu’une des deux valeurs manque. L’accueil reste utilisable dans les deux cas.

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
