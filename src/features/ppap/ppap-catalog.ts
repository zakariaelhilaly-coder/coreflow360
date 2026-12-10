import type { TFunction } from 'i18next'

export type PpapLanguage = 'fr' | 'en'

export type PpapElementDefinition = {
  number: number
  fr: string
  en: string
  source: string
}

export const ppapElements: readonly PpapElementDefinition[] = [
  { number: 1, fr: 'Dossier de conception', en: 'Design records', source: 'apqpDocuments' },
  { number: 2, fr: 'Modifications techniques approuvées', en: 'Authorized engineering change documents', source: 'customerDocuments' },
  { number: 3, fr: 'Approbation d’ingénierie client', en: 'Customer engineering approval', source: 'customerDocuments' },
  { number: 4, fr: 'AMDEC produit — DFMEA', en: 'Design FMEA — DFMEA', source: 'amdec' },
  { number: 5, fr: 'Diagramme de flux du processus', en: 'Process flow diagram', source: 'process' },
  { number: 6, fr: 'AMDEC processus — PFMEA', en: 'Process FMEA — PFMEA', source: 'amdec' },
  { number: 7, fr: 'Plan de surveillance', en: 'Control plan', source: 'controlPlan' },
  { number: 8, fr: 'Études des systèmes de mesure (MSA)', en: 'Measurement system analysis studies (MSA)', source: 'msa' },
  { number: 9, fr: 'Résultats dimensionnels', en: 'Dimensional results', source: 'qualityDocuments' },
  { number: 10, fr: 'Résultats d’essais matière et performance', en: 'Material and performance test results', source: 'laboratory' },
  { number: 11, fr: 'Études initiales de processus', en: 'Initial process studies', source: 'spc' },
  { number: 12, fr: 'Documentation de laboratoire qualifié', en: 'Qualified laboratory documentation', source: 'laboratory' },
  { number: 13, fr: 'Rapport d’approbation d’aspect', en: 'Appearance approval report', source: 'customerDocuments' },
  { number: 14, fr: 'Échantillons de production', en: 'Production samples', source: 'manufacturing' },
  { number: 15, fr: 'Échantillon maître', en: 'Master sample', source: 'qualityManufacturing' },
  { number: 16, fr: 'Moyens de contrôle', en: 'Checking aids', source: 'controlPlanMsa' },
  { number: 17, fr: 'Exigences spécifiques client', en: 'Customer-specific requirements', source: 'customerRequirements' },
  { number: 18, fr: 'PSW', en: 'PSW', source: 'ppapWorkflow' },
] as const

export const ppapElementByNumber = new Map(ppapElements.map(element => [element.number, element]))

export const proofStateLabels = {
  valide: 'ppapProofLinked',
  invalide: 'ppapInvalidProof',
  invisible: 'ppapProofHidden',
  obsolete: 'ppapProofObsolete',
  plan_en_attente: 'ppapProofPlanPending',
  psw_en_attente: 'ppapPswProofPending',
} as const

export const ppapStatusLabels: Readonly<Record<string, string>> = {
  brouillon: 'ppapInPreparation', verification: 'ppapInReview', approuve: 'ppapStatusApproved', publie: 'ppapPublished',
  preuve_liee: 'ppapProofLinked', a_fournir: 'ppapToProvide', non_applicable: 'ppapNotApplicableShort',
  preuve_invalide: 'ppapInvalidProof', invalide: 'ppapInvalidProof', preuve_a_verifier: 'ppapProofToVerify',
  unknown: 'ppapElementUnavailable', refuse: 'ppapRefused',
  applicabilite_a_definir: 'ppapApplicabilityPending',
  preuve_invisible: 'ppapProofHidden',
  preuve_obsolete: 'ppapProofObsolete',
  plan_en_attente: 'ppapProofPlanPending',
}

export function displayPpapStatus(value: string, t: TFunction) {
  const label = Object.hasOwn(ppapStatusLabels, value) ? ppapStatusLabels[value] : undefined
  return label ? t(label) : t('ppapUnknownStatus', { status: value })
}

/** General orientation only; actual submission rules depend on the validated customer profile. */
export const ppapLevelGuidance = {
  fr: [
    'PSW soumis au client, accompagné du rapport d’approbation d’aspect si celui-ci est requis.',
    'PSW, échantillons de production et données justificatives limitées soumis au client.',
    'PSW, échantillons de production et ensemble complet des données justificatives soumis au client.',
    'PSW et données justificatives définies par le client soumis au client.',
    'PSW, échantillons et ensemble complet des données justificatives examinés sur le site de fabrication.',
  ],
  en: [
    'The customer receives the PSW and the appearance approval report when required.',
    'The customer receives the PSW, production samples and limited supporting data.',
    'The customer receives the PSW, production samples and complete supporting data.',
    'The customer receives the PSW and the supporting data they specify.',
    'The PSW, production samples and complete supporting data are reviewed at the manufacturing site.',
  ],
} as const
