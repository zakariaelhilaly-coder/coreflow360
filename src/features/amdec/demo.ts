import { emptyContent, type Grid, type Library, type References, type StudyDetails } from './model'

const uuid = (n: number) => '38000000-0000-4000-8000-' + n.toString(16).padStart(12, '0')
export const demoActors = ['Nadia Benali', 'Yassine Idrissi', 'Salma Mansouri']
export const demoReferences: References = {
  operations: [
    { id: uuid(1), label: '10 · Réception des ébauches', kind: 'stockage' },
    { id: uuid(2), label: '20 · Tournage du corps', kind: 'operation' },
    { id: uuid(3), label: '30 · Contrôle du diamètre', kind: 'controle' },
  ],
  edges: [
    { id: uuid(10), source: uuid(1), target: uuid(2) },
    { id: uuid(11), source: uuid(2), target: uuid(3) },
  ],
  characteristics: [{ id: uuid(4), label: 'CC-01 · Ø 24 ± 0,03 mm' }],
}

const content = {
  ...emptyContent('Du lot d’ébauches à la libération du corps de vanne hydraulique.'),
  objective: 'Prévenir une perte d’étanchéité en maîtrisant le diamètre du siège.',
  team: 'Nadia Benali · Méthodes / Yassine Idrissi · Qualité / Salma Mansouri · Qualité',
  structure: [
    { id: uuid(20), title: 'Tournage du corps', parent: null, operation: uuid(2), category: '' as const },
    { id: uuid(21), title: 'Outil de finition', parent: uuid(20), operation: uuid(2), category: 'Machine' as const },
  ],
  functions: [{ id: uuid(30), title: 'Usiner le siège', structure: uuid(21), requirement: 'Tenir Ø 24 ± 0,03 mm', characteristic: uuid(4) }],
  risks: [{ id: uuid(40), fn: uuid(30), mode: 'Diamètre hors tolérance', effect: 'Fuite hydraulique',
    cause: 'Usure de la plaquette', prevention: 'Remplacement systématique à 300 pièces',
    detection: 'Contrôle au tampon après réglage', ratings: { s: 8, o: 4, d: 5 }, grid: null, source: null }],
  actions: [{ id: uuid(50), risk: uuid(40), description: 'Vérifier la dérive après 200 pièces', kind: 'detection' as const,
    owner: demoActors[0], due: '2027-01-15', evidence: '', state: 'open' as const, residual: null }],
}

export const demoStudies: StudyDetails[] = [
  { id: uuid(60), title: 'Corps de vanne hydraulique', type: 'PFMEA',
    versions: [{ id: uuid(61), number: 1, status: 'brouillon', content, author: demoActors[0], history: [] }] },
  { id: uuid(62), title: 'Étanchéité du siège de vanne', type: 'DFMEA',
    versions: [{ id: uuid(63), number: 1, status: 'brouillon', content: {
      ...emptyContent('Siège de la vanne et interface avec le joint.'), objective: 'Prévenir les fuites.',
    }, author: demoActors[0], history: [] }] },
]
export const demoLibrary: Library[] = [{
  id: uuid(70), title: 'Usure d’outil de tournage', revision: 1, content: content.risks[0], kind: 'risk',
}]
export const demoGrids: Grid[] = []
