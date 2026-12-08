import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import { enAdmin, frAdmin } from './administration'
import { enControlPlan, frControlPlan } from './control-plan'
import { enApqp, frApqp } from './apqp'
import { enPpap, frPpap } from './ppap'
import { enPpapSubmission, frPpapSubmission } from './ppap-submission'
import { enPpapDelivery, frPpapDelivery } from './ppap-delivery'

const slogan = 'Six Core Tools. One Connected Platform.'

const fr = {
  amdecStudies: 'Études AMDEC', amdecSelectProject: 'Sélectionnez un projet.',
  headline: slogan,
  description: 'Retrouvez les six Core Tools et les données qualité de votre organisation.',
  accessNotice: 'Les accès sont attribués par votre organisation.',
  login: 'Connexion', loginIntro: 'Accédez à votre espace Q-NEXUS.',
  email: 'Adresse e-mail', password: 'Mot de passe', emailPlaceholder: 'nom@entreprise.fr',
  passwordPlaceholder: 'Saisissez votre mot de passe', show: 'Afficher le mot de passe', hide: 'Masquer le mot de passe',
  forgot: 'Mot de passe oublié ?', signIn: 'Se connecter', signingIn: 'Connexion en cours…',
  forgotTitle: 'Réinitialiser le mot de passe', forgotIntro: 'Saisissez votre adresse professionnelle pour recevoir un lien de réinitialisation.',
  send: 'Envoyer le lien', sending: 'Envoi en cours…', back: 'Retour à la connexion',
  sent: 'Si un compte correspond à cette adresse, un lien de réinitialisation vous sera envoyé.',
  resetTitle: 'Choisir un nouveau mot de passe', resetIntro: 'Utilisez au moins huit caractères.',
  newPassword: 'Nouveau mot de passe', confirmPassword: 'Confirmer le mot de passe',
  mismatch: 'Les mots de passe ne correspondent pas.', save: 'Mettre à jour', saving: 'Mise à jour en cours…',
  updated: 'Mot de passe mis à jour. Connectez-vous avec votre nouveau mot de passe.',
  invalidLink: 'Ce lien est invalide, expiré ou a été ouvert dans un autre navigateur. Demandez un nouveau lien.',
  invalidCredentials: 'Adresse e-mail ou mot de passe incorrect. Vérifiez vos identifiants.',
  suspended: 'Ce compte est suspendu. Contactez votre administrateur.',
  noAccess: 'Aucun profil ou accès actif ne permet d’ouvrir cet espace. Contactez votre administrateur.',
  unavailable: 'La connexion au service a échoué. Réessayez dans un instant.',
  unconfigured: 'La connexion est indisponible tant que Supabase n’est pas configuré.',
  rateLimit: 'Trop de tentatives. Attendez un instant avant de réessayer.',
  weakPassword: 'Le mot de passe ne respecte pas les exigences de sécurité.',
  samePassword: 'Choisissez un mot de passe différent du précédent.',
  loading: 'Vérification de votre accès…', denied: 'Accès indisponible', retry: 'Réessayer',
  workspace: 'Espace privé', welcome: 'Bienvenue, {{name}}', connected: 'Votre session est active.',
  signOut: 'Se déconnecter', signingOut: 'Déconnexion en cours…', language: 'Langue',
}

const en: typeof fr = {
  amdecStudies: 'FMEA studies', amdecSelectProject: 'Select a project.',
  headline: slogan,
  description: 'Access your organization’s six Core Tools and quality data.',
  accessNotice: 'Access is granted by your organization.',
  login: 'Sign in', loginIntro: 'Access your Q-NEXUS workspace.',
  email: 'Email address', password: 'Password', emailPlaceholder: 'name@company.com',
  passwordPlaceholder: 'Enter your password', show: 'Show password', hide: 'Hide password',
  forgot: 'Forgot password?', signIn: 'Sign in', signingIn: 'Signing in…',
  forgotTitle: 'Reset your password', forgotIntro: 'Enter your work email address to receive a reset link.',
  send: 'Send reset link', sending: 'Sending…', back: 'Back to sign in',
  sent: 'If an account matches this email address, you will receive a reset link.',
  resetTitle: 'Choose a new password', resetIntro: 'Use at least eight characters.',
  newPassword: 'New password', confirmPassword: 'Confirm password',
  mismatch: 'The passwords do not match.', save: 'Update password', saving: 'Updating…',
  updated: 'Password updated. Sign in with your new password.',
  invalidLink: 'This link is invalid, has expired, or was opened in another browser. Request a new link.',
  invalidCredentials: 'Incorrect email address or password. Check your credentials.',
  suspended: 'This account is suspended. Contact your administrator.',
  noAccess: 'An active profile and membership are required. Contact your administrator.',
  unavailable: 'Could not reach the service. Please try again shortly.',
  unconfigured: 'Sign-in is unavailable until Supabase is configured.',
  rateLimit: 'Too many attempts. Wait a moment before trying again.',
  weakPassword: 'The password does not meet the security requirements.',
  samePassword: 'Choose a password different from the previous one.',
  loading: 'Checking your access…', denied: 'Access unavailable', retry: 'Try again',
  workspace: 'Private workspace', welcome: 'Welcome, {{name}}', connected: 'Your session is active.',
  signOut: 'Sign out', signingOut: 'Signing out…', language: 'Language',
}

export type TranslationKey = keyof typeof fr

const stored = localStorage.getItem('coreflow-language')
i18n.on('languageChanged', (language) => {
  document.documentElement.lang = language
  localStorage.setItem('coreflow-language', language)
})
void i18n.use(initReactI18next).init({
  resources: { fr: { translation: { ...fr, ...frAdmin, ...frApqp, ...frPpap, ...frPpapSubmission, ...frPpapDelivery, ...frControlPlan } }, en: { translation: { ...en, ...enAdmin, ...enApqp, ...enPpap, ...enPpapSubmission, ...enPpapDelivery, ...enControlPlan } } },
  lng: stored === 'en' ? 'en' : 'fr',
  fallbackLng: 'fr',
  initAsync: false,
  interpolation: { escapeValue: false },
})

export default i18n
