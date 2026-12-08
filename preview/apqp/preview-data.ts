import type { AccessContext } from '@/services/permissions/access'
import type { APQPData } from '@/features/apqp/apqp-service'

const projectId = '11111111-1111-4111-8111-111111111111'
const secondProjectId = '11111111-1111-4111-8111-222222222222'
const siteId = '22222222-2222-4222-8222-111111111111'
const companyId = '33333333-3333-4333-8333-111111111111'
const productId = '44444444-4444-4444-8444-111111111111'
const secondProductId = '44444444-4444-4444-8444-222222222222'
const ownerIds = {
  claire: '55555555-5555-4555-8555-111111111111',
  nabil: '55555555-5555-4555-8555-222222222222',
  yasmine: '55555555-5555-4555-8555-333333333333',
  mehdi: '55555555-5555-4555-8555-444444444444',
}

export const demoContext: AccessContext = {
  entreprise_id: companyId,
  entreprise: 'Atlas Mobility · Environnement fictif',
  site_id: siteId,
  site: 'Kénitra · Site prototype',
  projet_id: null,
  projet: null,
  droits: ['apqp:R', 'apqp:C', 'apqp:U', 'apqp:V', 'modeles:R'],
}

const phases = [
  { id: '21000000-0000-4000-8000-000000000001', numero: 1, libelle: 'Planification et définition du programme', debut: '2026-10-05', echeance: '2026-11-30', statut: 'termine', responsable_id: ownerIds.claire },
  { id: '21000000-0000-4000-8000-000000000002', numero: 2, libelle: 'Conception et développement du produit', debut: '2026-11-16', echeance: '2027-03-12', statut: 'en_cours', responsable_id: ownerIds.nabil },
  { id: '21000000-0000-4000-8000-000000000003', numero: 3, libelle: 'Conception et développement du processus', debut: '2027-01-11', echeance: '2027-05-21', statut: 'planifie', responsable_id: ownerIds.yasmine },
  { id: '21000000-0000-4000-8000-000000000004', numero: 4, libelle: 'Validation du produit et du processus', debut: '2027-04-12', echeance: '2027-08-20', statut: 'planifie', responsable_id: ownerIds.mehdi },
  { id: '21000000-0000-4000-8000-000000000005', numero: 5, libelle: 'Retour d’expérience et amélioration continue', debut: '2027-08-02', echeance: '2027-11-26', statut: 'planifie', responsable_id: ownerIds.claire },
].map(phase => ({ ...phase, projet_id: projectId }))

const projectDeliverables = [
  ['31000000-0000-4000-8000-000000000001', phases[0]!.id, 'Charte projet et équipe pluridisciplinaire', ownerIds.claire, '2026-10-16', 'termine'],
  ['31000000-0000-4000-8000-000000000002', phases[0]!.id, 'Voix du client et exigences produit', ownerIds.nabil, '2026-11-06', 'termine'],
  ['31000000-0000-4000-8000-000000000003', phases[0]!.id, 'Étude de faisabilité industrielle', ownerIds.yasmine, '2026-11-27', 'termine'],
  ['31000000-0000-4000-8000-000000000004', phases[1]!.id, 'Cahier des charges technique', ownerIds.nabil, '2026-12-05', 'en_cours'],
  ['31000000-0000-4000-8000-000000000005', phases[1]!.id, 'Registre CC / SC / KC et tolérancement', ownerIds.nabil, '2027-01-08', 'en_cours'],
  ['31000000-0000-4000-8000-000000000006', phases[1]!.id, 'Revue de conception et dossier CAO', ownerIds.mehdi, '2027-02-05', 'planifie'],
  ['31000000-0000-4000-8000-000000000007', phases[2]!.id, 'Logigramme de fabrication et implantation', ownerIds.yasmine, '2027-02-19', 'planifie'],
  ['31000000-0000-4000-8000-000000000008', phases[2]!.id, 'AMDEC processus et plan de surveillance', ownerIds.nabil, '2027-04-02', 'en_cours'],
  ['31000000-0000-4000-8000-000000000009', phases[2]!.id, 'Instructions opératoires et plan de contrôle', ownerIds.yasmine, '2027-05-07', 'planifie'],
  ['31000000-0000-4000-8000-000000000010', phases[3]!.id, 'Rapport dimensionnel et essais fonctionnels', ownerIds.mehdi, '2027-06-25', 'planifie'],
  ['31000000-0000-4000-8000-000000000011', phases[3]!.id, 'Études MSA et capabilité initiale', ownerIds.nabil, '2027-07-30', 'planifie'],
  ['31000000-0000-4000-8000-000000000012', phases[4]!.id, 'Dossier PPAP niveau 3 et PSW', ownerIds.claire, '2027-09-10', 'brouillon'],
].map(([id, phase_id, libelle, responsable_id, echeance, statut]) => ({
  id: String(id), projet_id: projectId, phase_id: String(phase_id), libelle: String(libelle),
  responsable_id: String(responsable_id), echeance: String(echeance), statut: String(statut),
}))

const secondPhaseId = '22000000-0000-4000-8000-000000000001'
const secondDeliverables = [
  { id: '32000000-0000-4000-8000-000000000001', projet_id: secondProjectId, phase_id: secondPhaseId, libelle: 'Exigences système et interfaces', responsable_id: ownerIds.nabil, echeance: '2027-01-22', statut: 'en_cours' },
  { id: '32000000-0000-4000-8000-000000000002', projet_id: secondProjectId, phase_id: secondPhaseId, libelle: 'Revue préliminaire de conception', responsable_id: ownerIds.mehdi, echeance: '2027-02-12', statut: 'planifie' },
]

const milestones = [
  { id: '41000000-0000-4000-8000-000000000001', phase_id: phases[0]!.id, libelle: 'M1 · Faisabilité et lancement', echeance: '2026-11-30', statut: 'termine', decision: 'go', responsable_id: ownerIds.claire,
    checklist: [{ label: 'Exigences client revues', completed: true }, { label: 'Risques de faisabilité évalués', completed: true }, { label: 'Ressources projet confirmées', completed: true }], signature: { signataire: 'Claire Benali', date_signature: '2026-11-30', decision: 'go' } },
  { id: '41000000-0000-4000-8000-000000000002', phase_id: phases[1]!.id, libelle: 'M2 · Revue de conception produit', echeance: '2027-03-05', statut: 'planifie', decision: null, responsable_id: ownerIds.nabil,
    checklist: [{ label: 'Caractéristiques spéciales confirmées', completed: true }, { label: 'Tolérances et matériaux validés', completed: false }, { label: 'Revue DFMEA terminée', completed: false }, { label: 'Plan de vérification approuvé', completed: false }], signature: null },
  { id: '41000000-0000-4000-8000-000000000003', phase_id: phases[3]!.id, libelle: 'M4 · Validation produit / processus', echeance: '2027-08-13', statut: 'planifie', decision: null, responsable_id: ownerIds.mehdi,
    checklist: [{ label: 'Essais de validation conformes', completed: false }, { label: 'MSA et capabilité acceptées', completed: false }, { label: 'Éléments PPAP complets', completed: false }], signature: null },
].map(milestone => ({ ...milestone, projet_id: projectId }))

const characteristics = [
  { id: '51000000-0000-4000-8000-000000000001', projet_id: projectId, reference: 'CC-001' },
  { id: '51000000-0000-4000-8000-000000000002', projet_id: projectId, reference: 'SC-014' },
  { id: '51000000-0000-4000-8000-000000000003', projet_id: projectId, reference: 'KC-021' },
]
const revisions = [
  { id: '61000000-0000-4000-8000-000000000001', caracteristique_id: characteristics[0]!.id, projet_id: projectId, numero: 2, designation: 'Alésage de centrage du roulement', categorie: 'CC', symbole_client: '◆', nominal: 35.012, lsl: 35, usl: 35.025, unite: 'mm', type: 'variable', critere_attribut: null, statut: 'approuve' },
  { id: '61000000-0000-4000-8000-000000000002', caracteristique_id: characteristics[1]!.id, projet_id: projectId, numero: 1, designation: 'Rugosité portée de joint', categorie: 'SC', symbole_client: 'S', nominal: 1.2, lsl: null, usl: 1.6, unite: 'µm Ra', type: 'variable', critere_attribut: null, statut: 'brouillon' },
  { id: '61000000-0000-4000-8000-000000000003', caracteristique_id: characteristics[2]!.id, projet_id: projectId, numero: 3, designation: 'Planéité du plan de fixation', categorie: 'KC', symbole_client: 'K', nominal: 0, lsl: null, usl: 0.05, unite: 'mm', type: 'variable', critere_attribut: null, statut: 'publie' },
]

export const demoAPQP: APQPData = {
  projects: [
    { id: projectId, entreprise_id: companyId, site_id: siteId, produit_id: productId, client: 'Atlas Motors', statut: 'actif', modele_id: null },
    { id: secondProjectId, entreprise_id: companyId, site_id: siteId, produit_id: secondProductId, client: 'Atlas Motors', statut: 'actif', modele_id: null },
  ],
  phases: [...phases, { id: secondPhaseId, projet_id: secondProjectId, numero: 1, libelle: 'Planification et définition du programme', responsable_id: ownerIds.claire, debut: '2026-11-02', echeance: '2027-02-19', statut: 'en_cours' }],
  deliverables: [...projectDeliverables, ...secondDeliverables],
  milestones,
  characteristics,
  revisions,
  products: [
    { id: productId, reference: 'EDR-42', designation: 'Réducteur électrique e-Drive' },
    { id: secondProductId, reference: 'HAP-08', designation: 'Pompe à huile haute pression' },
  ],
  models: [
    { id: '71000000-0000-4000-8000-000000000001', client: 'AIAG', type: 'APQP automobile', version: 1 },
    { id: '71000000-0000-4000-8000-000000000002', client: 'Atlas Motors', type: 'Modèle client', version: 3 },
  ],
  owners: {
    [ownerIds.claire]: 'Claire Benali · Chef de projet',
    [ownerIds.nabil]: 'Nabil El Amrani · Ingénieur qualité',
    [ownerIds.yasmine]: 'Yasmine Alaoui · Méthodes',
    [ownerIds.mehdi]: 'Mehdi Tazi · Validation produit',
  },
}
