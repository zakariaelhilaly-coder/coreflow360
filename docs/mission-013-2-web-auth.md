# Mission 013.2 — Web de recette et confirmation Auth Atlas

Le projet Supabase reste `q-nexus-test` (`vhctztszenvqumicitxm`). Aya a vérifié que l’identité Auth du compte administrateur Atlas existe, correspond au profil applicatif et reste active et non bannie. L’adresse n’est pas confirmée. Conserver l’identité et les affectations existantes.

## Adresse HTTPS stable

Configuration de déploiement prête avec `vercel.json`. Utiliser un projet web dédié à la recette et, sous réserve de l’accès hébergeur, importer le dépôt avec `test/mission-013-1` comme branche de déploiement du projet **de recette**. Sélectionner Vite, `npm ci`, `npm run build` et `dist`. Utiliser l’adresse HTTPS stable attribuée au projet, ou un domaine d’équipe approuvé. Les réécritures SPA permettent d’ouvrir `/connexion`, `/invitation` et `/reinitialiser` directement. [Vite sur Vercel](https://vercel.com/docs/frameworks/frontend/vite)

| Variable de build | Valeur |
| --- | --- |
| `VITE_SUPABASE_URL` | `https://vhctztszenvqumicitxm.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clé publique de ce projet, saisie dans l’hébergeur |
| `VITE_QNEXUS_EMAIL_INVITES` | `true` |

Vérifier la provenance du déploiement, la cible Supabase et le chargement direct des trois routes avant de configurer Auth. Garder les clés privilégiées, mots de passe et jetons côté serveur.

## Confirmation et invitations

1. Dans Auth → URL Configuration sur `q-nexus-test`, enregistrer les routes HTTPS exactes `/connexion`, `/invitation` et `/reinitialiser` du domaine de recette. Conserver les autres redirections autorisées du projet. [Redirections Supabase Auth](https://supabase.com/docs/guides/auth/redirect-urls)
2. Pour l’identité Atlas existante, renvoyer la confirmation d’inscription via `supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: origine + '/connexion' } })` depuis un client configuré pour `q-nexus-test`. Ce renvoi suppose une demande de confirmation initiale. Le titulaire ouvre le lien dans la boîte existante. Vérifier dans Auth que l’UUID est identique et que l’adresse est confirmée, puis ouvrir une session Q-NEXUS et vérifier `comptes:G` au niveau du site Atlas. Si le renvoi est indisponible, l’administrateur Auth vérifie l’état du compte et le parcours officiel de confirmation avant toute autre action. [Renvoi de confirmation](https://supabase.com/docs/reference/javascript/auth-resend)
3. Après validation de l’origine et du retour Auth, configurer uniquement `NEXQUAL_APP_URL=<origine HTTPS exacte>` et `QNEXUS_EMAIL_INVITES=true` sur `q-nexus-test`. Vérifier une invitation à une boîte fictive contrôlée, puis utiliser les modes `Inspect`, `Invite` et `Assign` du script existant.

## Second poste Atlas

Le candidat déployé accorde la lecture de `public.poste` aux comptes autorisés. Le script `supabase/seed.sql` crée un poste de démonstration dans un jeu local, sans fournir de parcours d’écriture Cloud soumis à RLS. La procédure compatible consiste à faire provisionner un poste fictif actif avec un code et un QR uniques par le parcours de gestion des référentiels approuvé pour Atlas, puis à vérifier sa visibilité depuis l’opérateur. Aucun tel parcours d’écriture n’a été identifié dans le candidat déployé. En attendant un parcours autorisé ou un second poste existant confirmé, la bascule entre postes de R06 reste bloquée.

Le build de production a réussi depuis une copie Git hors OneDrive, avec une clé fictive et les invitations activées au build. Vite a émis des avertissements de taille de bundles et de directive React. Aucun espace d’hébergement d’équipe n’est actuellement disponible. L’adresse HTTPS, la confirmation de la boîte existante, la configuration Edge et l’ajout du poste restent en attente.
